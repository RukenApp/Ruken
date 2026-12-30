import { randomBytes } from "node:crypto";
import { systemClock } from "../../../lib/clock.ts";
import { prisma } from "../../../lib/server/db.ts";
import type { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import { createRateLimiter, type RateLimitResult, type RateLimitRule } from "../../../lib/server/rate-limit.ts";
import { FINAL_ASK, inLedger, keepBack, reserveNow, RUKEN, stopPayday } from "../../money/money.ts";
import { appendRecord, blot, type Detail, type NewLine, type Press } from "../../record/record.ts";
import { freshCode, isRight, stillOnStaff, type Presser, type TypedCode } from "../repository.ts";

/** Strikes, suspensions, lifts, asks and answers together. */
const STANDING: RateLimitRule = { max: 60, windowMs: 3_600_000 };
/** Checking a month and asking for it to go final. Each asks the provider for a whole month, so nobody needs many. */
const MONTHS: RateLimitRule = { max: 30, windowMs: 3_600_000 };
/** Counts one against this person's hour. */
export const takeStanding = (userId: string): Promise<RateLimitResult> =>
  createRateLimiter(prisma(), systemClock).hit("api:staff:standing:" + userId, STANDING);

export const takeMonth = (userId: string): Promise<RateLimitResult> =>
  createRateLimiter(prisma(), systemClock).hit("api:staff:month:" + userId, MONTHS);

// The second yes (staff spec, section 7.5): a press that needs two people is asked here, then answered or taken back.

export type AskTx = Prisma.TransactionClient;
/** What an ask is about, or null when its kind says it all, like the one AI limit. */
type Subject = { kind: string; id: string } | null;
/**
 * An ask. `answer` is null while it waits. `about` is its subject's id, or empty. `payload` is what its kind needs to do what was asked. It holds codes and ids, and nothing personal, but for a new
 * place for Ruken's money: that one has the wallet's address or the bank's token until it is answered, and then only its last four. */
export type Ask = {
  id: string;
  kind: string;
  subject: Subject;
  about: string;
  why: string;
  payload: Record<string, unknown>;
  askedById: string;
  askedAt: Date;
  answer: string | null;
};
const COLUMNS = {
  id: true,
  kind: true,
  subjectKind: true,
  subjectId: true,
  why: true,
  payload: true,
  askedById: true,
  askedAt: true,
  answer: true,
} as const;
const askOf = ({
  subjectKind,
  subjectId,
  payload,
  ...row
}: Prisma.StaffAskGetPayload<{ select: typeof COLUMNS }>): Ask => ({
  ...row,
  subject: subjectKind && subjectId ? { kind: subjectKind, id: subjectId } : null,
  about: subjectId ?? "",
  payload: payload && typeof payload === "object" && !Array.isArray(payload) ? payload : {},
});
/** Only an account is locked with the person who presses. */
const accountOf = (subject: Subject) => (subject?.kind === "account" ? subject.id : undefined);

/** The asks nobody has answered, the longest wait first: all of them, or those about one thing. */
export const openAsks = async (kinds: readonly string[], about?: string) =>
  (
    await prisma().staffAsk.findMany({
      where: { answer: null, kind: { in: [...kinds] }, subjectId: about },
      orderBy: [{ askedAt: "asc" }, { id: "asc" }],
      take: 100,
      select: COLUMNS,
    })
  ).map(askOf);
/** One ask, answered or not. What it is about never changes. */
export async function askWith(id: string): Promise<Ask | null> {
  const row = await prisma().staffAsk.findUnique({ where: { id }, select: COLUMNS });
  return row && askOf(row);
}

/** The newest ask of a kind, answered or not, or null when there never was one. */
export const newestAsk = async (kind: string, db: AskTx = prisma()) =>
  (
    await db.staffAsk.findFirst({
      where: { kind },
      orderBy: [{ askedAt: "desc" }, { id: "desc" }],
      select: { id: true },
    })
  )?.id ?? null;

/** Each yes that closed one of these accounts for good, the newest first: what was asked, who said yes, and whether they were alone. */
export const closedWith = (accounts: string[]) =>
  prisma().staffAsk.findMany({
    where: { kind: "ban", answer: "yes", subjectKind: "account", subjectId: { in: accounts } },
    orderBy: [{ answeredAt: "desc" }, { id: "desc" }],
    select: { subjectId: true, why: true, answeredById: true, doneAlone: true },
  });

/** Who asked for each of these months to go final, and who said yes. */
export const finalWith = (months: string[]) =>
  prisma().staffAsk.findMany({
    where: { kind: FINAL_ASK, answer: "yes", subjectKind: "month", subjectId: { in: months } },
    select: { subjectId: true, askedById: true, answeredById: true, doneAlone: true },
  });
/** Who answered an ask, and how. */
export const yesOn = (id: string) =>
  prisma().staffAsk.findUnique({
    where: { id },
    select: { answer: true, answeredById: true, answeredAt: true, doneAlone: true },
  });
/** The same of each of these asks. */
export const answersTo = (ids: readonly string[]) =>
  prisma().staffAsk.findMany({
    where: { id: { in: [...ids] } },
    select: { id: true, answer: true, answeredById: true, doneAlone: true },
  });
/** What the check said that two people agreed to when they made a month final, with each payout it took as gone or back. */
export async function agreedCheck(month: string): Promise<({ id: string } & object) | null> {
  const ask = await prisma().staffAsk.findFirst({
      where: { kind: FINAL_ASK, answer: "yes", subjectKind: "month", subjectId: month },
      select: COLUMNS,
    }),
    payload = ask && askOf(ask).payload;
  return payload && typeof payload.id === "string" ? { ...payload, id: payload.id } : null;
}
/** Keeps the line that says someone checked a month. Answers false for someone who left staff meanwhile. */
export const keepMonthCheck = (
  { staff, press }: By,
  month: string,
  check: { id: string; agrees: boolean; differences: number },
) =>
  prisma().$transaction(async tx => {
    if (!(await stillOnStaff(tx, staff))) return false;
    const { id, agrees, differences } = check;
    await appendRecord(
      tx,
      lineOf(
        { staff, press },
        new Date(systemClock.epochMs()),
        { kind: "month", id: month },
        { action: "month.check", room: "money", detail: { check: id, agrees, differences } },
      ),
    );
    return true;
  });

const lineOf = (
  { staff, press }: By,
  at: Date,
  about: Subject,
  rest: { action: string; room: string; detail?: Detail },
): NewLine => {
  const said = { actor: "person" as const, ...press, actorId: staff.userId, at, ...rest };
  return about ? { ...said, subjectKind: about.kind, subjectId: about.id } : said;
};
/** Stops a payday, by one person, with its line. Answers false for someone who left staff meanwhile, and throws when that list has ended. */
export const keepStop = ({ staff, press }: By, { id, day, why }: { id: string; day: string; why: string }) =>
  inLedger(async tx => {
    if (!(await stillOnStaff(tx, staff))) return false;
    const at = new Date(systemClock.epochMs()),
      said = blot(why, at),
      { leftOut, sending } = await stopPayday(tx, { id }, said, staff.userId);
    await appendRecord(
      tx,
      lineOf(
        { staff, press: { ...press, why: said } },
        at,
        { kind: "payday", id: day },
        { action: "payday.stop", room: "money", detail: { leftOut, sending } },
      ),
    );
    return true;
  });
/** Stops a cash-out by Ruken that wasn't sent yet, by one person, with its line. It answers and throws as `keepStop()` does. */
export const keepCashOutStop = ({ staff, press }: By, { id, cents, why }: { id: string; cents: number; why: string }) =>
  inLedger(async tx => {
    if (!(await stillOnStaff(tx, staff))) return false;
    const at = new Date(systemClock.epochMs()),
      said = blot(why, at);
    await stopPayday(tx, { id }, said, staff.userId);
    await appendRecord(
      tx,
      lineOf(
        { staff, press: { ...press, why: said } },
        at,
        { kind: "cash_out", id: RUKEN },
        { action: "cash_out.stop", room: "money", detail: { cents } },
      ),
    );
    return true;
  });
/** Changes what Ruken keeps back, by one person, with its line. The same amounts again change nothing. Answers false for someone who left staff meanwhile. */
export const keepReserve = (
  { staff, press }: By,
  { costsCents, backCents }: { costsCents: number; backCents: number },
) =>
  inLedger(async tx => {
    if (!(await stillOnStaff(tx, staff))) return false;
    const at = new Date(systemClock.epochMs()),
      was = await reserveNow(tx),
      now = { costsCents: BigInt(costsCents), backCents: BigInt(backCents) };
    if (was.costsCents === now.costsCents && was.backCents === now.backCents) return true;
    await keepBack(tx, now, staff.userId, at);
    await appendRecord(
      tx,
      lineOf(
        { staff, press },
        at,
        { kind: "ruken_reserve", id: RUKEN },
        { action: "cash_out.keep", room: "money", detail: { costs: costsCents, back: backCents } },
      ),
    );
    return true;
  });
type By = { staff: Presser; press: Press };
/** `detail` is what its line keeps, and can come from what the ask itself remembers. */
type NewAsk = {
  kind: string;
  subject: Subject;
  why: string;
  room: string;
  detail?: Detail | ((payload: Prisma.InputJsonObject) => Detail);
};
/** Locks what the ask is about, says what it has to remember, and throws when it can't be asked. `id` is the ask's own. */
type Check = (tx: AskTx, at: Date, id: string) => Promise<Prisma.InputJsonObject>;
/** What an ask about money remembers. `first` is everyone whose money it is, so that nobody says yes to their own while someone else can. It is empty for a whole month, a payday's list and Ruken's own. */
type MoneyCheck = (tx: AskTx, at: Date, id: string) => Promise<Prisma.InputJsonObject & { first: string[] }>;
/** An id as the database makes them, for an ask that something else has to name before it is kept. */
const askId = () => "a" + randomBytes(12).toString("hex").slice(1);

/** `numbers` checks the six numbers a press needs, once it is sure that nobody asked this already. */
async function askIn<No extends string = never>(
  tx: AskTx,
  by: By,
  ask: NewAsk,
  check: Check,
  numbers?: (tx: AskTx) => Promise<No | null>,
) {
  const { kind, subject, why, room, detail } = ask,
    about = { kind, subjectKind: subject?.kind ?? null, subjectId: subject?.id ?? null };
  const waits = async () => (await tx.staffAsk.count({ where: { ...about, answer: null } })) > 0;
  if (!(await stillOnStaff(tx, by.staff, accountOf(subject)))) return "missing" as const;
  if (numbers) {
    if (await waits()) return "waiting" as const;
    const no = await numbers(tx);
    if (no) return no;
  }
  const at = new Date(systemClock.epochMs()),
    id = askId();
  const payload = await check(tx, at, id);
  if (await waits()) return "waiting" as const;
  const made = askOf(
    await tx.staffAsk.create({
      data: { id, ...about, why: blot(why, at), payload, askedById: by.staff.userId, askedAt: at },
      select: COLUMNS,
    }),
  );
  await appendRecord(
    tx,
    lineOf(by, at, subject, {
      action: "ask.make",
      room,
      detail: typeof detail === "function" ? detail(payload) : detail,
    }),
  );
  return made;
}
/** Asks for a second yes. One thing has one open ask of a kind, so the same press sent twice is one ask. */
export const makeAsk = (by: By, ask: NewAsk, check: Check) =>
  prisma().$transaction(async tx => {
    const made = await askIn(tx, by, ask, check);
    return typeof made === "string" ? made : null;
  });

/**
 * Runs a press about money in the ledger's turn. The six numbers are looked at before it waits for that: wrong ones are counted and refused right away, and the steps
 * then run without the turn, only as far as the numbers. Right ones are used up in the turn, by `numbers`, when `work` gets to them.
 */
async function inTurn<T>(
  { staff }: By,
  code: TypedCode | undefined,
  work: (tx: AskTx, numbers?: (tx: AskTx) => ReturnType<typeof freshCode>) => Promise<T>,
): Promise<T> {
  if (!code) return inLedger(tx => work(tx));
  const right = await isRight(staff.userId, code);
  const numbers = async (tx: AskTx) => {
    const no = await freshCode(tx, staff, code);
    // They set up their code app again in between. Nothing may move out of turn, so all of it is taken back.
    if (!no && !right) throw new Error("Numbers that were wrong before the ledger's turn are right now");
    return no;
  };
  return right ? inLedger(tx => work(tx, numbers)) : prisma().$transaction(tx => work(tx, numbers));
}

/**
 * Asks for a second yes about money. It takes the ledger's turn before any row, so it is never about an account: a purge holds the
 * account while it waits for the ledger. `code` is for what can let money leave.
 *
 * `alone` is for someone whose page said that nobody else can say yes, and answers what their own yes then does. The six numbers
 * and the `Sure?` they gave count for both halves, and all of it is kept or none. When somebody else can say yes by now, the ask waits for them.
 */
export const askAboutMoney = (
  by: By,
  ask: NewAsk,
  check: MoneyCheck,
  { code, alone }: { code?: TypedCode; alone?: (made: Ask) => Omit<Settle, "code" | "money"> } = {},
) => {
  if (accountOf(ask.subject)) throw new Error("An ask about money is never about an account");
  return inTurn(by, code, async (tx, numbers) => {
    const made = await askIn(tx, by, ask, check, numbers);
    if (typeof made === "string") return { no: made };
    return { no: null, id: made.id, done: !!alone && !(await settleIn(tx, made, by, alone(made))) };
  });
};

/** One answer, and what goes with it. */
export type Settle = {
  answer: "yes" | "no" | "taken_back";
  action: string;
  room: string;
  detail?: Detail;
  /** It is about money: the ledger's turn comes before any row. */
  money?: boolean;
  /** What has to be locked before any account is. */
  lock?: (tx: AskTx, about: string) => Promise<void>;
  /** Whether this person may give it, and if so whether they are alone. Null is no. */
  seat: (tx: AskTx) => Promise<{ doneAlone: boolean } | null>;
  /** Throws when what was asked for can't be done any more. It comes before the numbers, so none are used up. */
  still?: (tx: AskTx) => Promise<void>;
  /** The six numbers a yes needs that can let money leave. They are used up with it. */
  code?: TypedCode;
  /** Does what was asked for. It runs last, and nothing is kept when it throws. */
  run?: (tx: AskTx, at: Date, line: NewLine) => Promise<void>;
  /** `run` keeps the line itself, for what is only done once somebody outside has answered. */
  lineLater?: boolean;
};
async function settleIn(
  tx: AskTx,
  ask: Ask,
  by: By,
  { answer, action, room, detail, lock, seat, still, run, lineLater }: Settle,
  numbers?: (tx: AskTx) => ReturnType<typeof freshCode>,
) {
  await lock?.(tx, ask.about);
  if (!(await stillOnStaff(tx, by.staff, accountOf(ask.subject)))) return "missing" as const;
  const may = await seat(tx);
  if (!may) return "missing" as const;
  if (numbers) {
    // One that somebody answered meanwhile uses up no numbers.
    const open = await tx.$queryRaw<
      { id: string }[]
    >`SELECT id FROM "StaffAsk" WHERE id = ${ask.id} AND answer IS NULL FOR UPDATE`;
    if (!open.length) return "answered" as const;
  }
  await still?.(tx);
  const no = await numbers?.(tx);
  if (no) return no;
  const at = new Date(systemClock.epochMs());
  // Nobody has to read where Ruken's money would go any more. `run` still has it from `ask`.
  const { bank, usdc, ...left } = ask.payload,
    payload = bank === undefined && usdc === undefined ? undefined : (left as Prisma.InputJsonObject);
  const { count } = await tx.staffAsk.updateMany({
    where: { id: ask.id, answer: null },
    data: { answer, answeredById: by.staff.userId, answeredAt: at, payload, ...may },
  });
  if (!count) return "answered" as const;
  const line = lineOf({ ...by, press: { ...by.press, ...may } }, at, ask.subject, { action, room, detail });
  if (!lineLater) await appendRecord(tx, line);
  await run?.(tx, at, line);
  return null;
}
/**
 * Answers an ask, once. Of two answers at the same moment the second waits for the first, and finds the ask answered. When the numbers were
 * wrong, that they were is all that is kept.
 */
export const settleAsk = (ask: Ask, by: By, how: Settle) =>
  how.money
    ? inTurn(by, how.code, (tx, numbers) => settleIn(tx, ask, by, how, numbers))
    : prisma().$transaction(tx => settleIn(tx, ask, by, how));
