import { createHmac } from "node:crypto";
import { captureException } from "@sentry/sveltekit";
import { systemClock, type Clock } from "../../lib/clock.ts";
import { mostOf } from "../../lib/server/ai-cost.ts";
import type { Looker } from "../../lib/server/looker.ts";
import type { AppRoot } from "../../lib/server/root.ts";
import type { Answer } from "../actions/actions.ts";
import { lastCalls, looksOn, setAside } from "../record/record.ts";
import { wordOf, type Said } from "./levels.ts";
import type { Word } from "./ports.ts";
import { lookAt } from "./questions.ts";
import { claim, close, closeOld, count, finish, later, mayLookAt, putOff, read, rest, saidBefore, tidy, wereLeftUp, type Kept, type Row } from "./repository.ts";

// Looks at what people post, once they have their answer (AI moderation spec, sections 2, 7 and 8). A post waits in its own row
// until its look is over, so a run may stop anywhere and lose nothing.

type LookRoot = Pick<AppRoot, "looker" | "looks" | "files">;
type Wait = (ms: number) => Promise<void>;
type Run = { looker: Exclude<Looker, { readonly name: "off" }>; key: Uint8Array; files: AppRoot["files"]; clock: Clock; wait: Wait; until: number };
const pause: Wait = ms => new Promise(done => setTimeout(done, ms));

/** Cloudflare stops what goes on after an answer at 30 seconds, and one call can take 8. So the last one starts by then. */
const SOON_MS = 16_000;
const SWEEP_MS = 60_000;
/** A row this late was left behind, and anybody's next post takes it along. */
const LATE_MS = 5 * 60_000;
const AT_ONCE = 3;
const AGAIN_MS = 2_000, REST_MS = 10 * 60_000, IN_A_ROW = 5;
/** What a paid look and a free one are called in the AI's calls. */
const PAID = "look", FREE = "look_free";
/** The answers of a checker that is broken, or that changed. */
const FAILED: readonly (string | null)[] = ["later", "refused", "unread", "mistake"];

/** Whether looks are on and nothing makes them rest. Five calls in a row that gave us nothing do, for 10 minutes after the last. */
async function mayLook(now: Date) {
  const { looks, rests } = await looksOn();
  if (!looks || rests) return false;
  const last = await lastCalls([PAID, FREE], IN_A_ROW), [newest] = last;
  return !newest || last.length < IN_A_ROW || last.some(({ answer }) => !FAILED.includes(answer)) || now.getTime() - newest.at.getTime() >= REST_MS;
}

/** What a call came to, as one code. A refused or unread question about a child counts as the whole call: it decides everything. */
function codeOf(said: Said, word: Word) {
  const child = said.got === "answers" ? said.answers.child ?? "unread" : said.got;
  return child === "refused" || child === "unread" ? child : "reason" in word ? word.reason : word.say;
}

async function lookAtRow({ looker, key, files, clock, wait, until }: Run, row: Row): Promise<unknown> {
  const now = () => new Date(clock.epochMs()), post = await read(row, clock);
  if (!post) return close(row, "skipped", now());
  const look = lookAt(post.thing, now()), print = createHmac("sha256", key).update(JSON.stringify(look)).digest("hex");
  const act = (kept: Kept) => finish(row, files, { changedAt: post.changedAt, print, word: wordOf(row.kind, look.wrote, kept.scores), kept }, now());
  if (await wereLeftUp(print)) return close(row, "done", now());
  const before = await saidBefore(row, print, now());
  if (before) return act(before);
  if (!row.tries && !await mayLookAt(row.personId, clock)) return putOff(row, now());

  for (let again = false; ; again = true) {
    const at = now(), aside = await setAside({ lane: "words", micros: mostOf(looker, look), at });
    // Whatever stops the money, a call that cost too much included, the free checker goes on. It only lists.
    const hold = typeof aside === "string" ? null : aside;
    const { costMicros, ...got } = hold ? await looker.look(look) : { ...await looker.glance(look), costMicros: 0 };
    const call = (answer: string) => ({ at, port: "decisions" as const, adapter: looker.name, purpose: hold ? PAID : FREE,
      subjectKind: row.kind, subjectId: row.thingId, answer, costMicros });
    if (got.got === "answers" || got.got === "flags" || got.got === "refused" || got.got === "unread") {
      const word = wordOf(row.kind, look.wrote, got), code = codeOf(got, word);
      // One that couldn't be read says nothing about the same words next time. Nor does the free checker, but for harm to a child.
      const kept = { said: code === "unread" || !hold && word.say !== "owner" ? null : print, scores: got };
      return act({ ...kept, aiCallId: await count(row, hold, call(code), kept) });
    }
    await count(row, hold, call(got.got));
    if (got.got === "mistake") return close(row, "gave_up", now());
    if (got.got !== "later") return rest(row, got.got, now());
    if (again || clock.epochMs() + AGAIN_MS > until) return later(row, now());
    await wait(AGAIN_MS);
  }
}

/** Looks at rows until there are none, there were `most`, or the time is up. Answers how many it took. */
async function lookAtRows(run: Run, most: number, whose?: Parameters<typeof claim>[1]): Promise<number> {
  let taken = 0;
  for (; taken < most && run.clock.epochMs() <= run.until; taken++) {
    const now = new Date(run.clock.epochMs()), row = await mayLook(now) ? await claim(now, whose) : null;
    if (!row) break;
    try {
      await lookAtRow(run, row);
    } catch {
      // The row is free again in two minutes. What went wrong stays out of the error, which could hold somebody's words.
      captureException(new Error(`A look at a ${row.kind} isn't finished`));
    }
  }
  return taken;
}

/** Looks at what this person just posted, and at a few posts that were left behind, after the answer they get. */
export function lookSoon(root: LookRoot & Pick<AppRoot, "runInBackground">, personId: string, clock = systemClock, wait = pause): void {
  const { looker, files } = root;
  if (looker.name === "off") return;
  root.runInBackground(async () => {
    const run = { looker, files, key: root.looks.saidKey, clock, wait, until: clock.epochMs() + SOON_MS };
    await lookAtRows(run, AT_ONCE, { personId });
    await lookAtRows(run, AT_ONCE, { lateMs: LATE_MS });
  });
}

/** Hands on what saving a post answered. Once it is saved, it is looked at. */
export async function andLook(root: Parameters<typeof lookSoon>[0], personId: string, saving: Promise<Answer>): Promise<Answer> {
  const answer = await saving;
  if (typeof answer === "object" && "result" in answer) lookSoon(root, personId);
  return answer;
}

/** The hourly job: closes what waited too long, looks at what still waits for a minute, and tidies up. Answers how many it took. */
export async function sweepLooks({ looker, looks, files }: LookRoot, clock = systemClock, wait = pause): Promise<number> {
  const now = () => new Date(clock.epochMs());
  await closeOld(now());
  const taken = looker.name === "off" ? 0
    : await lookAtRows({ looker, files, key: looks.saidKey, clock, wait, until: clock.epochMs() + SWEEP_MS }, Infinity);
  await tidy(now());
  return taken;
}
