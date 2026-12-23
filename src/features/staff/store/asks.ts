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
/** What an ask is about, or null when its kind says it all, like the one AI limit. */
type Subject = { kind: string; id: string } | null;
/** An ask. `about` is its subject's id, or empty. `payload` is what its kind needs to do what was asked. It holds codes and ids, and nothing personal. */
export type Ask = { id: string; kind: string; subject: Subject; about: string; why: string; payload: Record<string, unknown>; askedById: string; askedAt: Date };
const COLUMNS = { id: true, kind: true, subjectKind: true, subjectId: true, why: true, payload: true, askedById: true, askedAt: true } as const;
const askOf = ({ subjectKind, subjectId, payload, ...row }: Prisma.StaffAskGetPayload<{ select: typeof COLUMNS }>): Ask =>
  ({ ...row, subject: subjectKind && subjectId ? { kind: subjectKind, id: subjectId } : null, about: subjectId ?? "", payload: payload && typeof payload === "object" && !Array.isArray(payload) ? payload : {} });
/** Only an account is locked with the person who presses. */
const accountOf = (subject: Subject) => subject?.kind === "account" ? subject.id : undefined;

/** The asks nobody has answered, the longest wait first: all of them, or those about one thing. */
export const openAsks = async (kinds: readonly string[], about?: string) => (await prisma().staffAsk.findMany({
  where: { answer: null, kind: { in: [...kinds] }, subjectId: about }, orderBy: [{ askedAt: "asc" }, { id: "asc" }], take: 100, select: COLUMNS,
})).map(askOf);
/** One ask, answered or not. What it is about never changes. */
export async function askWith(id: string): Promise<Ask | null> {
  const row = await prisma().staffAsk.findUnique({ where: { id }, select: COLUMNS });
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

const line = (tx: AskTx, { staff, press }: By, at: Date, about: Subject, rest: { action: string; room: string; detail?: Detail }) => {
  const said = { actor: "person" as const, ...press, actorId: staff.userId, at, ...rest };
  return appendRecord(tx, about ? { ...said, subjectKind: about.kind, subjectId: about.id } : said);
};
type By = { staff: Presser; press: Press };

/**
 * Asks for a second yes. `check` locks what it is about, says what the ask has to remember, and throws when it can't be asked. One
 * thing has one open ask of a kind, so the same press sent twice is one ask.
 */
export const makeAsk = (by: By, ask: { kind: string; subject: Subject; why: string; room: string; detail?: Detail },
  check: (tx: AskTx, at: Date) => Promise<Prisma.InputJsonObject>) => prisma().$transaction(async tx => {
  const { kind, subject, why, room, detail } = ask, about = { kind, subjectKind: subject?.kind ?? null, subjectId: subject?.id ?? null };
  if (!await stillOnStaff(tx, by.staff, accountOf(subject))) return "missing" as const;
  const at = new Date(systemClock.epochMs());
  const payload = await check(tx, at);
  if (await tx.staffAsk.count({ where: { ...about, answer: null } })) return "waiting" as const;
  await tx.staffAsk.create({ data: { ...about, why: blot(why, at), payload, askedById: by.staff.userId, askedAt: at } });
  await line(tx, by, at, subject, { action: "ask.make", room, detail });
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
  if (!await stillOnStaff(tx, by.staff, accountOf(ask.subject))) return "missing" as const;
  const may = await seat(tx);
  if (!may) return "missing" as const;
  const at = new Date(systemClock.epochMs());
  const { count } = await tx.staffAsk.updateMany({ where: { id: ask.id, answer: null }, data: { answer, answeredById: by.staff.userId, answeredAt: at, ...may } });
  if (!count) return "answered" as const;
  await line(tx, { ...by, press: { ...by.press, ...may } }, at, ask.subject, { action, room, detail });
  await run?.(tx, at);
  return null;
});
