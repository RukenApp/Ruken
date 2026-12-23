import { systemClock } from "../../../lib/clock.ts";
import { prisma } from "../../../lib/server/db.ts";
import type { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import { createRateLimiter, type RateLimitResult, type RateLimitRule } from "../../../lib/server/rate-limit.ts";
import { appendRecord, blot, type Detail, type Press } from "../../record/record.ts";
import { stillOnStaff, type Presser } from "../repository.ts";

/** Strikes, suspensions, lifts, asks and answers together. */
const STANDING: RateLimitRule = { max: 60, windowMs: 3_600_000 };
/** Counts one against this person's hour. */
export const takeStanding = (userId: string): Promise<RateLimitResult> =>
  createRateLimiter(prisma(), systemClock).hit("api:staff:standing:" + userId, STANDING);

// The second yes (staff spec, section 7.5): a press that needs two people is asked here, then answered or taken back.

export type AskTx = Prisma.TransactionClient;
/** An ask about an account. `payload` is what its kind needs to do what was asked. It holds codes and ids, and nothing personal. */
export type Ask = { id: string; kind: string; about: string; why: string; payload: Record<string, unknown>; askedById: string; askedAt: Date };
const COLUMNS = { id: true, kind: true, subjectId: true, why: true, payload: true, askedById: true, askedAt: true } as const;
const askOf = ({ subjectId, payload, ...row }: Prisma.StaffAskGetPayload<{ select: typeof COLUMNS }>): Ask =>
  ({ ...row, about: subjectId ?? "", payload: payload && typeof payload === "object" && !Array.isArray(payload) ? payload : {} });

/** The asks nobody has answered, the longest wait first: all of them, or those about one account. */
export const openAsks = async (kinds: readonly string[], about?: string) => (await prisma().staffAsk.findMany({
  where: { answer: null, kind: { in: [...kinds] }, subjectKind: "account", subjectId: about }, orderBy: [{ askedAt: "asc" }, { id: "asc" }], take: 100, select: COLUMNS,
})).map(askOf);
/** One ask, answered or not. What it is about never changes. */
export async function askWith(id: string): Promise<Ask | null> {
  const row = await prisma().staffAsk.findFirst({ where: { id, subjectKind: "account" }, select: COLUMNS });
  return row && askOf(row);
}

/** Each yes that closed one of these accounts for good, the newest first: what was asked, who said yes, and whether they were alone. */
export const closedWith = (accounts: string[]) => prisma().staffAsk.findMany({
  where: { kind: "ban", answer: "yes", subjectKind: "account", subjectId: { in: accounts } }, orderBy: [{ answeredAt: "desc" }, { id: "desc" }],
  select: { subjectId: true, why: true, answeredById: true, doneAlone: true },
});

/** The names of these accounts. One that was deleted has none. */
export async function namesOf(ids: (string | null)[]): Promise<(id: string | null) => string | null> {
  const known = [...new Set(ids.filter(id => id !== null))];
  const rows = await prisma().user.findMany({ where: { id: { in: known }, status: { not: "deleted" } }, select: { id: true, name: true } });
  return id => rows.find(row => row.id === id)?.name ?? null;
}

const line = (tx: AskTx, { staff, press }: By, at: Date, about: string, rest: { action: string; room: string; detail?: Detail }) =>
  appendRecord(tx, { actor: "person", ...press, actorId: staff.userId, at, subjectKind: "account", subjectId: about, ...rest });
type By = { staff: Presser; press: Press };

/**
 * Asks for a second yes. `check` locks the account, says what the ask has to remember, and throws when it can't be asked. One
 * account has one open ask of a kind, so the same press sent twice is one ask.
 */
export const makeAsk = (by: By, ask: { kind: string; about: string; why: string; room: string; detail: Detail },
  check: (tx: AskTx, at: Date) => Promise<Prisma.InputJsonObject>) => prisma().$transaction(async tx => {
  if (!await stillOnStaff(tx, by.staff, ask.about)) return "missing" as const;
  const at = new Date(systemClock.epochMs()), { kind, about, why, room, detail } = ask, subject = { kind, subjectKind: "account", subjectId: about };
  const payload = await check(tx, at);
  if (await tx.staffAsk.count({ where: { ...subject, answer: null } })) return "waiting" as const;
  await tx.staffAsk.create({ data: { ...subject, why: blot(why, at), payload, askedById: by.staff.userId, askedAt: at } });
  await line(tx, by, at, about, { action: "ask.make", room, detail });
  return null;
});

/** One answer, and what goes with it. */
export type Settle = {
  answer: "yes" | "no" | "taken_back"; action: string; room: string; detail?: Detail;
  /** What has to be locked before any account is. */
  lock?: (tx: AskTx, about: string) => Promise<void>;
  /** Whether this person may give it, and if so whether they are alone. Null is no. */
  seat: (tx: AskTx) => Promise<{ doneAlone: boolean } | null>;
  /** Does what was asked for. It runs last, and nothing is kept when it throws. */
  run?: (tx: AskTx, at: Date) => Promise<void>;
};
/** Answers an ask, once. Of two answers at the same moment the second waits for the first, and finds the ask answered. */
export const settleAsk = (ask: Ask, by: By, { answer, action, room, detail, lock, seat, run }: Settle) => prisma().$transaction(async tx => {
  await lock?.(tx, ask.about);
  if (!await stillOnStaff(tx, by.staff, ask.about)) return "missing" as const;
  const may = await seat(tx);
  if (!may) return "missing" as const;
  const at = new Date(systemClock.epochMs());
  const { count } = await tx.staffAsk.updateMany({ where: { id: ask.id, answer: null }, data: { answer, answeredById: by.staff.userId, answeredAt: at, ...may } });
  if (!count) return "answered" as const;
  await line(tx, { ...by, press: { ...by.press, ...may } }, at, ask.about, { action, room, detail });
  await run?.(tx, at);
  return null;
});
