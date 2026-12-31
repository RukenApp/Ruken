import { isDeepStrictEqual } from "node:util";
import { systemClock } from "../../lib/clock.ts";
import { prisma } from "../../lib/server/db.ts";
import type { Prisma } from "../../lib/server/generated/prisma/client.ts";
import { createRateLimiter } from "../../lib/server/rate-limit.ts";
import { dueOf, LONG_KEPT, YEARS_KEPT, type Kind, type NewLetter, type Outcome } from "./kinds.ts";

type Tx = Prisma.TransactionClient;
const HOUR = 3_600_000,
  YEAR = 365 * 24 * HOUR;

export const limiter = () => createRateLimiter(prisma(), systemClock);

// 24 of these letters and digits is an id as every other address on Ruken takes one. No two of them look alike.
const LETTERS = "abcdefghjkmnpqrstuvwxyz",
  SIGNS = LETTERS + "23456789";
const signsOf = (from: string, size: number) =>
  Array.from(crypto.getRandomValues(new Uint32Array(size)), n => from[n % from.length]).join("");
const newId = () => signsOf(LETTERS, 1) + signsOf(SIGNS, 23);

/** Keeps one. The same one sent again is the one there is. Null when its receipt was another message's. */
export async function keepLetter({ kind, typed, sworn }: NewLetter, sentAs: string, language: string) {
  const at = new Date(systemClock.epochMs()),
    { name, email, where, words, ...more } = typed;
  const row = {
    id: newId(),
    sentAs,
    kind,
    name,
    email: email!,
    language,
    where,
    words,
    details: { ...more, sworn },
    at,
    dueAt: dueOf(kind, at),
  };
  const { count } = await prisma().letter.createMany({ data: [row], skipDuplicates: true });
  const kept = await prisma().letter.findUniqueOrThrow({ where: { sentAs } });
  const said = (one: Omit<typeof kept, "id" | "at">) =>
    [one.kind, one.name ?? null, one.email, one.where ?? null, one.words ?? null, one.details] as const;
  if (
    !count &&
    !isDeepStrictEqual(
      said(kept),
      said({ ...kept, ...row, name: name ?? null, where: where ?? null, words: words ?? null }),
    )
  )
    return null;
  return { id: kept.id, fresh: count > 0 };
}

/** What waits: first those with a time to keep, the nearest first, then the oldest. */
export const openLetters = () =>
  prisma().letter.findMany({
    where: { answeredAt: null },
    orderBy: [{ dueAt: { sort: "asc", nulls: "last" } }, { at: "asc" }],
    take: 200,
    select: { id: true, kind: true, at: true, dueAt: true },
  });
export const lettersWaiting = () => prisma().letter.count({ where: { answeredAt: null } });
export const answeredLetters = () =>
  prisma().letter.findMany({
    where: { answeredAt: { not: null } },
    orderBy: { answeredAt: "desc" },
    take: 50,
    select: { id: true, kind: true, at: true, dueAt: true, answeredAt: true, outcome: true },
  });
export const letterWith = (id: string) => prisma().letter.findUnique({ where: { id } });

/** Answers one, once. Null when it was answered already. */
export async function answerLetter(tx: Tx, at: Date, byId: string, id: string, outcome: Outcome, answer: string) {
  const { count } = await tx.letter.updateMany({
    where: { id, answeredAt: null },
    data: { answeredAt: at, answeredById: byId, outcome, answer, emailedAt: null },
  });
  return count ? tx.letter.findUniqueOrThrow({ where: { id }, select: { kind: true } }) : null;
}

/** Keeps what staff asked its writer. It still waits. Null when it was answered already. */
export async function askWriter(tx: Tx, at: Date, id: string, asked: string) {
  const { count } = await tx.letter.updateMany({
    where: { id, answeredAt: null },
    data: { asked, askedAt: at, emailedAt: null },
  });
  return count ? tx.letter.findUniqueOrThrow({ where: { id }, select: { kind: true } }) : null;
}
export const markEmailed = (id: string) =>
  prisma().letter.updateMany({ where: { id }, data: { emailedAt: new Date(systemClock.epochMs()) } });

/** Those the Owner hasn't been emailed about, and the ones with a time to keep that is a day away or over, twice a day until they are answered. */
export const untold = () =>
  prisma().letter.findMany({ where: { answeredAt: null, toldAt: null }, select: { id: true, kind: true } });
export const running = (now: Date) =>
  prisma().letter.findMany({
    where: {
      answeredAt: null,
      dueAt: { lt: new Date(now.getTime() + 24 * HOUR) },
      // An hourly job starts a little early or late.
      OR: [{ remindedAt: null }, { remindedAt: { lt: new Date(now.getTime() - 11.5 * HOUR) } }],
    },
    select: { id: true, kind: true, dueAt: true },
  });
export const markTold = (ids: string[], at: Date) =>
  prisma().letter.updateMany({ where: { id: { in: ids } }, data: { toldAt: at } });
export const markReminded = (ids: string[], at: Date) =>
  prisma().letter.updateMany({ where: { id: { in: ids } }, data: { remindedAt: at } });

/** Deletes those that were answered long enough ago. One that waits is never deleted. */
export async function forgetLetters(now: Date) {
  const before = (years: number) => ({ lt: new Date(now.getTime() - years * YEAR) }),
    long = LONG_KEPT as Kind[];
  const { count } = await prisma().letter.deleteMany({
    where: {
      OR: [{ answeredAt: before(YEARS_KEPT.long) }, { kind: { notIn: long }, answeredAt: before(YEARS_KEPT.short) }],
    },
  });
  return count;
}
