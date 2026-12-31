import { systemClock } from "../../lib/clock.ts";
import type { AppRoot } from "../../lib/server/root.ts";
import { placeOf, type RateLimitResult, type RateLimitRule } from "../../lib/server/rate-limit.ts";
import { mailFailureCode } from "../../lib/server/mail.ts";
import { speak } from "../../lib/words/every.ts";
import { pickContactWords } from "../../lib/words/contact/index.ts";
import { inboxOf, tellOwner } from "../accounts/accounts.ts";
import { safetyRows } from "../childsafety/childsafety.ts";
import {
  forgetLetters,
  keepLetter,
  limiter,
  markEmailed,
  markReminded,
  markTold,
  running,
  untold,
} from "./repository.ts";
import type { NewLetter } from "./kinds.ts";
import { numberOf } from "./number.ts";

const HOUR = 3_600_000;
/** From one place on the internet. A household or an office shares one, so it leaves room for more than one person. */
const PLACE: readonly { name: string; rule: RateLimitRule }[] = [
  { name: "hour", rule: { max: 10, windowMs: HOUR } },
  { name: "day", rule: { max: 30, windowMs: 24 * HOUR } },
];
/** Emails that say a message arrived. One address gets a few and Ruken sends so many a day, so nobody can use the form to fill a mailbox. */
const TO_ONE: RateLimitRule = { max: 3, windowMs: 24 * HOUR },
  TO_ALL: RateLimitRule = { max: 40, windowMs: 24 * HOUR };
/** Emails to the Owner as messages arrive. After these, the hourly job tells them of all that came since. */
const TO_OWNER: RateLimitRule = { max: 6, windowMs: HOUR };

type Root = Pick<AppRoot, "auth" | "mailer" | "runInBackground" | "language">;
const hashed = async (text: string) =>
  Buffer.from(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)))
    .toString("hex")
    .slice(0, 32);

/** Keeps a message from anyone and answers its number, or how long to wait. Null when the receipt was another message's. */
export async function takeLetter(
  root: Root,
  letter: NewLetter,
  sentAs: string,
  address: string,
): Promise<{ number: string } | { limited: number } | null> {
  for (const { name, rule } of PLACE) {
    const room: RateLimitResult = await limiter().hit(`api:letter:${name}:${await hashed(placeOf(address))}`, rule);
    if (!room.allowed) return { limited: room.retryAfterSeconds };
  }
  const kept = await keepLetter(letter, sentAs, root.language);
  if (!kept) return null;
  const { id, fresh } = kept,
    number = numberOf(id);
  if (fresh)
    root.runInBackground(async () => {
      await sayItCame(root, letter, number);
      if ((await limiter().hit("api:letter:owner", TO_OWNER)).allowed) await tellOfLetters(root);
    });
  return { number };
}

/** Tells the writer that it arrived. It holds nothing they typed, as the address may be somebody else's. */
async function sayItCame({ mailer, language }: Root, { kind, typed }: NewLetter, number: string) {
  const to = typed.email!;
  if (!(await limiter().hit("api:letter:to:" + (await hashed(inboxOf(to.toLowerCase()))), TO_ONE)).allowed) return;
  if (!(await limiter().hit("api:letter:mails", TO_ALL)).allowed) return;
  await speak(language);
  const { mail, locale } = pickContactWords(language),
    lines = [mail.came(number), kind === "private-picture" ? mail.picture : mail.soon];
  await mailer
    .send({ to, subject: mail.subject, text: lines.join("\n\n"), look: { lines, language: locale } })
    .catch((error: unknown) => console.warn("Letter email failed", mailFailureCode(error)));
}

/** The answer, or a question to the writer, as a person at Ruken wrote it. False when it didn't go. */
export async function sendAnswer(
  { mailer }: Pick<AppRoot, "mailer">,
  { to, language, id, answer, asks }: { to: string; language: string; id: string; answer: string; asks: boolean },
): Promise<boolean> {
  await speak(language);
  const { mail, locale } = pickContactWords(language),
    lines = [mail.about(numberOf(id)), ...answer.split(/\n{2,}/), ...(asks ? [mail.back(numberOf(id))] : [])];
  try {
    const went = await mailer.send({
      to,
      subject: asks ? mail.asks : mail.answer,
      text: lines.join("\n\n"),
      look: { lines, language: locale },
    });
    if (went) await markEmailed(id);
    return went;
  } catch (error) {
    console.warn("Letter answer failed", mailFailureCode(error));
    return false;
  }
}

/** Emails the Owner once about everything they haven't heard of. */
async function tellOfLetters(root: Pick<AppRoot, "auth" | "mailer">) {
  const waiting = await untold();
  if (!waiting.length) return;
  const picture = waiting.some(({ kind }) => kind === "private-picture");
  const told = await tellOwner(root, {
    subject: picture ? "Someone reported a private picture" : "Someone wrote to Ruken",
    line: picture
      ? "The law gives Ruken 48 hours to take it down. It's in Letters, in the staff rooms:"
      : `${waiting.length === 1 ? "A message waits" : `${String(waiting.length)} messages wait`} in Letters, in the staff rooms:`,
    path: "/staff/letters",
  });
  if (told)
    await markTold(
      waiting.map(({ id }) => id),
      new Date(systemClock.epochMs()),
    );
}

async function remindOfDue(root: Pick<AppRoot, "auth" | "mailer">, now: Date) {
  const due = await running(now),
    pictures = due.filter(({ kind }) => kind === "private-picture"),
    over = (pictures.length ? pictures : due).some(({ dueAt }) => dueAt! < now);
  if (
    due.length &&
    (await tellOwner(root, {
      subject: pictures.length ? "A private picture still waits" : "Something still has to go back up",
      line: `${pictures.length ? "The 48 hours the law gives Ruken are" : "The time the law gives Ruken to put it back is"} ${over ? "over" : "nearly over"}. It's in Letters, in the staff rooms:`,
      path: "/staff/letters",
    }))
  )
    await markReminded(
      due.map(({ id }) => id),
      now,
    );
}

async function tellOfLocks(root: Pick<AppRoot, "auth" | "mailer">, now: Date) {
  const rows = safetyRows(),
    ids = await rows.untold();
  if (
    ids.length &&
    (await tellOwner(root, {
      subject: "Something was locked for child safety",
      line: "It may have to be reported to the CyberTipline, and the law asks for that as soon as you can. It's in Child safety, in the staff rooms:",
      path: "/staff/child-safety",
    }))
  )
    await rows.markTold(ids, now);
}

/** Every hour: what the Owner should hear of, and what is old enough to be deleted. One that fails stops none of the others. */
export async function letterHour(root: Pick<AppRoot, "auth" | "mailer">) {
  const now = new Date(systemClock.epochMs());
  for (const run of [
    () => tellOfLetters(root),
    () => remindOfDue(root, now),
    () => tellOfLocks(root, now),
    () => forgetLetters(now),
  ])
    await run().catch((error: unknown) =>
      console.error("letters:hour", error instanceof Error ? error.name : typeof error),
    );
}
