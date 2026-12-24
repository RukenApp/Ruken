import { createHash } from "node:crypto";
import { chicagoDayOf, systemClock, type Clock } from "../../../lib/clock.ts";
import { prisma } from "../../../lib/server/db.ts";
import type { Payout, PayRun } from "../../../lib/server/generated/prisma/client.ts";
import { heldAt, isAdultOn } from "../../accounts/accounts.ts";
import { monthOf, paydayOf, toMonth, type Day, type Month } from "../calendar.ts";
import { notFound, type Asked } from "../looks.ts";
import { payState, wayFor, type Payee, type PayState, type SavedWay } from "../pay-state.ts";
import type { Payouts, Way } from "../ports.ts";
import { shareOut } from "../sums.ts";
import { inLedger, openMonth, postEntry, type LedgerLine, type LedgerTx } from "./ledger.ts";
import { splitsOf } from "./shares.ts";
import { markWay } from "./ways.ts";

// The payday list: who is paid, how much, and on which bank or wallet. One person asks and another says yes. Each of those changes runs
// inside the transaction of the ask or of its answer, under the ledger's lock, which is taken before the ask's row. Then what goes before
// and after each payout is sent. Nothing here sends money: `payday.ts` does, between two transactions.

/**
 * `off`: there is no provider. `down`: it can't say what it holds. `no-month`: no month is final. `already`: this payday has a list.
 * `nobody`: nobody can be paid. `old`: what the provider holds was heard too long ago. `short`: the list is more than it holds ready. `over`: the list isn't waiting for this any more.
 * `own`: whoever asked can't say yes too. `changed`: the yes was for another list than the one that is kept.
 */
export type PaydayProblem = "off" | "down" | "no-month" | "already" | "nobody" | "old" | "short" | "over" | "own" | "changed";
/** Nothing of the press is kept. `missingCents` comes with `short`. */
export class PaydayRefused extends Error {
  override readonly name = "PaydayRefused";
  constructor(readonly problem: PaydayProblem, readonly missingCents = 0n) { super(problem); }
}

const PAYABLE = { startsWith: "maker:", endsWith: ":payable" } as const;

/**
 * What months that aren't final yet already take from people who are leaving: their part of each studio's month that is below zero. The
 * pool's part of such a month isn't known, and a month above zero doesn't make up for another, so this can keep back too much. What is
 * kept back too much is paid once that month is final.
 */
async function lossesOf(tx: LedgerTx, people: readonly string[]): Promise<Map<string, bigint>> {
  const losses = new Map<string, bigint>();
  if (!people.length) return losses;
  const shared = await tx.splitVersion.findMany({ where: { shares: { some: { userId: { in: [...people] } } } }, distinct: ["studioUserId"], select: { studioUserId: true } });
  const studios = [...new Set([...people, ...shared.map(({ studioUserId }) => studioUserId)])];
  const months = await tx.$queryRaw<{ studio: string; month: string; cents: bigint }[]>`
    SELECT made."studio", made."month", sum(made."cents")::bigint AS "cents" FROM (
      SELECT "makerUserId" AS "studio", "period" AS "month", "makersCents" AS "cents" FROM "MoneyIn" WHERE "makerUserId" = ANY(${studios})
      UNION ALL SELECT "makerUserId", "period", "cents" FROM "StudioLine" WHERE "makerUserId" = ANY(${studios})
    ) made WHERE NOT EXISTS (SELECT 1 FROM "LedgerPeriod" p WHERE p."period" = made."month" AND p."state" = 'final')
    GROUP BY made."studio", made."month" HAVING sum(made."cents") < 0`;
  const sharesOf = await splitsOf(studios, tx);
  for (const { studio, month, cents } of months) {
    const parts = shareOut(cents, new Map(sharesOf(studio, toMonth(month)).map(({ userId, percent }) => [userId, BigInt(percent)])));
    for (const userId of people) losses.set(userId, (losses.get(userId) ?? 0n) - (parts.get(userId) ?? 0n));
  }
  return losses;
}

/**
 * What each person can be paid from final months, below zero when they owe it. Money that is held and money that is on its way have
 * left this account already. Someone who is leaving isn't paid what open months take from them. Nobody at 0 is in it, but for them.
 */
async function owedNow(tx: LedgerTx, only?: string): Promise<Map<string, bigint>> {
  const sums = await tx.journalLine.groupBy({ by: ["account"], where: { account: only === undefined ? PAYABLE : `maker:${only}:payable` }, _sum: { amount: true } });
  const owed = new Map(sums.map(({ account, _sum }) => [account.slice(PAYABLE.startsWith.length, -PAYABLE.endsWith.length), -(_sum.amount ?? 0n)] as const).filter(([, cents]) => cents));
  const leaving = await tx.moneyLeaving.findMany({ where: { userId: { in: [...owed].filter(([, cents]) => cents > 0n).map(([userId]) => userId) } }, select: { userId: true } });
  for (const [userId, lost] of await lossesOf(tx, leaving.map(({ userId }) => userId))) {
    const left = owed.get(userId)! - lost;
    owed.set(userId, left > 0n ? left : 0n);
  }
  return owed;
}

/** Someone who is owed money or owes it, with everything `payState()` asks about them. */
export interface PersonOwed extends Payee {
  userId: string;
  ways: (SavedWay & { id: string })[];
}

/**
 * Everyone who is owed money or owes it, by their id, or `only` one person. The list and the send both read this, so both leave out the
 * same money. The send asks again about the one way it was listed with, so it puts that in place of `ways`.
 */
export async function peopleOwed(tx: LedgerTx, clock: Clock = systemClock, only?: string): Promise<PersonOwed[]> {
  const owed = await owedNow(tx, only);
  const people = await tx.user.findMany({ where: { id: { in: [...owed.keys()] } }, orderBy: { id: "asc" }, select: {
    id: true, status: true, adultOn: true, moneyLeaving: { select: { userId: true } }, payoutPerson: { select: { check: true, tax: true } },
    holds: { where: heldAt(new Date(clock.epochMs())), take: 1, select: { id: true } }, payouts: { where: { state: "sending" }, take: 1, select: { id: true } },
    payoutWays: { select: { id: true, addedAt: true, refusedAt: true, confirmAskedAt: true, confirmedAt: true } },
  } });
  return people.map(({ id, status, adultOn, moneyLeaving, payoutPerson, holds, payouts, payoutWays }) => ({
    userId: id, off: false, onHold: holds.length > 0, inFlight: payouts.length > 0, owedCents: owed.get(id)!,
    // A deleted account has no birthday any more. What stops its pay is that it has no way.
    under18: status !== "deleted" && !isAdultOn(adultOn, clock),
    ways: payoutWays, check: payoutPerson?.check ?? "none", tax: payoutPerson?.tax ?? "none", leaving: !!moneyLeaving,
  }));
}

/** The newest final month, which is the one that is paid next. */
async function newestFinal(tx: LedgerTx): Promise<Month | null> {
  const last = await tx.ledgerPeriod.findFirst({ where: { state: "final" }, orderBy: { period: "desc" }, select: { period: true } });
  return last && toMonth(last.period);
}

/** Someone to ask about before a list: their ID check, their tax form, or both. */
export interface ToAsk { userId: string; check: boolean; tax: boolean }
/** After this long a good answer is asked for again. */
const GOOD_MS = 30 * 86_400_000;
/**
 * Everyone the next list would pay if their ID check and tax form are good, and for whom either isn't, or was last said to be over 30 days
 * ago. Those with one that isn't good are first, because the old ones are paid also when there is no time to ask. Each press has an order
 * of its own, so nobody is behind the same silent people twice.
 */
export async function notChecked(clock: Clock = systemClock): Promise<ToAsk[]> {
  const db = prisma(), month = await newestFinal(db), now = clock.epochMs();
  if (!month) return [];
  const due = (await peopleOwed(db, clock)).filter(person => payState({ ...person, check: "passed", tax: "done" }, month) === "ready");
  const said = new Map((await db.payoutPerson.findMany({ where: { userId: { in: due.map(({ userId }) => userId) } }, select: { userId: true, checkAt: true, taxAt: true } })).map(row => [row.userId, row]));
  const isOld = (at?: Date | null) => !at || now - at.getTime() > GOOD_MS;
  return due.map(({ userId, check, tax }) => ({
    userId, check: check !== "passed" || isOld(said.get(userId)?.checkAt), tax: tax !== "done" || isOld(said.get(userId)?.taxAt),
    turn: (check === "passed" && tax === "done" ? "1" : "0") + createHash("sha256").update(userId + " " + now).digest("hex"),
  })).filter(({ check, tax }) => check || tax).sort((a, b) => a.turn < b.turn ? -1 : 1).map(({ userId, check, tax }) => ({ userId, check, tax }));
}

/** One person on a payday's page: what they are owed, whether they are paid, and if not the reason. */
export interface PaydayPerson { userId: string; owedCents: bigint; state: PayState; wayId: string | null }
/** Everyone a month's payday looks at. A page that shows it before there is a list, or again later, reads it as things are then. */
export const whoIsPaid = async (tx: LedgerTx, month: Month, clock: Clock = systemClock): Promise<PaydayPerson[]> => (await peopleOwed(tx, clock)).map(person => {
  const state = payState(person, month);
  return { userId: person.userId, owedCents: person.owedCents, state, wayId: state === "ready" ? wayFor(person.ways, month)!.id : null };
});

/** What the second person says yes to. */
export interface AgreedList { count: number; totalCents: bigint; hash: string }

/** The hash covers the month, and for each person who they are, how much they get and which way it goes. A way is never edited: another bank is another row. */
function sumUp(month: string, payouts: readonly { userId: string | null; cents: number; wayId: string }[]): AgreedList {
  const lines = payouts.map(({ userId, cents, wayId }) => JSON.stringify([userId, cents, wayId])).sort();
  return {
    count: payouts.length, totalCents: payouts.reduce((all, { cents }) => all + BigInt(cents), 0n),
    hash: createHash("sha256").update([month, ...lines].join("\n")).digest("hex"),
  };
}
const same = (a: AgreedList, b: AgreedList) => a.count === b.count && a.totalCents === b.totalCents && a.hash === b.hash;

export interface PaydayList extends AgreedList {
  runId: string;
  month: Month;
  /** The first day any of it is sent. */
  startsOn: Day;
  people: PaydayPerson[];
  /** Earlier months whose list this one took the place of. */
  closed: string[];
}

/** What the provider holds can change, so a list is made with what it said this long ago at most. */
const HEARD_MS = 2 * 60_000;
/**
 * Makes the list for the newest final month, for `askId`, the ask it goes with. `cash` is what `askForPayday()` heard just before. It throws
 * `PaydayRefused` when there can't be a list, and then no ask is kept either. An older month's list that wasn't sent yet ends here, as
 * all of that is still owed and so is in this one.
 */
export async function buildPayday(tx: LedgerTx, askId: string, byId: string, cash: { readyCents: number; heardAt: Date }, clock: Clock = systemClock): Promise<PaydayList> {
  const month = await newestFinal(tx);
  if (!month) throw new PaydayRefused("no-month");
  const startsOn = paydayOf(month), now = new Date(clock.epochMs());
  if (await tx.payRun.count({ where: { kind: "makers", period: month, state: { not: "stopped" } } })) throw new PaydayRefused("already");
  if (now.getTime() - cash.heardAt.getTime() > HEARD_MS) throw new PaydayRefused("old");

  // One that was only asked for ends also when nobody is left on it, so its ask doesn't wait for good.
  const older = await tx.payRun.findMany({ where: { kind: "makers", OR: [{ state: "asked" }, { state: "approved", payouts: { some: { state: "ready" } } }] }, orderBy: { period: "asc" } });
  for (const run of older) await endRun(tx, run, `The list for ${month} took its place`, byId, now);

  const people = await whoIsPaid(tx, month, clock);
  const payouts = people.flatMap(({ userId, owedCents, wayId }) => wayId ? [{ userId, wayId, cents: Number(owedCents), createdAt: now }] : []);
  if (!payouts.length) throw new PaydayRefused("nobody");
  const { hash, ...sums } = sumUp(month, payouts), missing = sums.totalCents - BigInt(cash.readyCents);
  if (missing > 0n) throw new PaydayRefused("short", missing);
  const { id } = await tx.payRun.create({ select: { id: true }, data: {
    kind: "makers", period: month, askId, ...sums, listHash: hash, startsOn: new Date(startsOn), createdById: byId, createdAt: now, payouts: { createMany: { data: payouts } },
  } });
  return { runId: id, month, startsOn, ...sums, hash, people, closed: older.map(({ period }) => period) };
}

/**
 * The second yes. It sends nothing: the hourly job does, from the list's first day on. `alone` is whether nobody else at work could say
 * it, which only staff knows. Then whoever asked may, also with their own pay on the list. In the transaction that answers the ask.
 */
export async function approvePayday(tx: LedgerTx, askId: string, agreed: AgreedList, by: { userId: string; alone: boolean }, clock: Clock = systemClock): Promise<void> {
  const run = await tx.payRun.findFirst({ where: { kind: "makers", askId } });
  if (run?.state !== "asked") throw new PaydayRefused("over");
  if (run.createdById === by.userId && !by.alone) throw new PaydayRefused("own");
  // The payouts themselves are what is sent, so they are added up again.
  const kept = sumUp(run.period, await tx.payout.findMany({ where: { runId: run.id, state: "ready" }, select: { userId: true, cents: true, wayId: true } }));
  if (!same(kept, agreed) || !same(kept, { count: run.count, totalCents: run.totalCents, hash: run.listHash })) throw new PaydayRefused("changed");
  await tx.payRun.update({ where: { id: run.id }, data: { state: "approved", approvedAt: new Date(clock.epochMs()) } });
}

/**
 * Ends a list that is asked or approved, so a new one can be made at once: Stop, by the list's id, or a No or a take-back, by its ask's.
 * What wasn't sent never is. `sending` is how many were on their way already and can't be called back.
 */
export async function stopPayday(tx: LedgerTx, which: { id: string } | { askId: string }, why: string, byId: string, clock: Clock = systemClock): Promise<{ leftOut: number; sending: number }> {
  const run = await tx.payRun.findFirst({ where: { kind: "makers", ...which } });
  if (run?.state !== "asked" && run?.state !== "approved") throw new PaydayRefused("over");
  return endRun(tx, run, why, byId, new Date(clock.epochMs()));
}

async function endRun(tx: LedgerTx, { id, askId }: PayRun, why: string, byId: string, now: Date) {
  // An ask that still waits is taken back. After a No it has its answer already.
  await tx.staffAsk.updateMany({ where: { id: askId, answer: null }, data: { answer: "taken_back", answeredById: byId, answeredAt: now } });
  await tx.payRun.update({ where: { id }, data: { state: "stopped", why, endedAt: now } });
  const { count } = await tx.payout.updateMany({ where: { runId: id, state: "ready" }, data: { state: "left_out", reason: "stopped", endedAt: now } });
  return { leftOut: count, sending: await tx.payout.count({ where: { runId: id, state: "sending" } }) };
}

/** Whether staff paused payday. No row means that nobody ever did. */
const isPaused = async (db: LedgerTx) => !!(await db.staffSwitch.findUnique({ where: { name: "payouts" }, select: { off: true } }))?.off;
/** Today in Chicago, as a column that holds a day reads back. */
const today = (clock: Clock) => new Date(chicagoDayOf(clock.epochMs()));

/** Every payout that may be sent now: two people agreed to its list, the list's day has come, and payday isn't paused. A cash-out by Ruken isn't one. */
export async function payoutsDue(clock: Clock = systemClock): Promise<string[]> {
  const db = prisma();
  if (await isPaused(db)) return [];
  const due = await db.payout.findMany({ where: { state: "ready", run: { kind: "makers", state: "approved", startsOn: { lte: today(clock) } } }, orderBy: [{ createdAt: "asc" }, { id: "asc" }], select: { id: true } });
  return due.map(({ id }) => id);
}

/** Holds a payout and its list until the transaction ends, the list first. Only under the ledger's lock. */
export async function holdPayout(tx: LedgerTx, id: string) {
  await tx.$queryRaw`SELECT r."id" FROM "PayRun" r WHERE r."id" = (SELECT p."runId" FROM "Payout" p WHERE p."id" = ${id}) FOR UPDATE`;
  await tx.$queryRaw`SELECT "id" FROM "Payout" WHERE "id" = ${id} FOR UPDATE`;
  return tx.payout.findUniqueOrThrow({ where: { id }, include: { run: true } });
}

/** A list is done once nothing on it waits to be sent or to be known. One that was stopped stays stopped. */
const endIfLast = (tx: LedgerTx, id: string, now: Date) =>
  tx.payRun.updateMany({ where: { id, state: "approved", payouts: { none: { state: { in: ["ready", "sending"] } } } }, data: { state: "done", endedAt: now } });

/** Writes down a question about a payout, or its answer. Each is later than the one before it, so the last one is the last also when two servers' clocks differ. */
export async function noteCall(tx: LedgerTx, payoutId: string, what: "send" | "find" | "written", answer: string, now: Date) {
  const last = await tx.payoutCall.findFirst({ where: { payoutId }, orderBy: { at: "desc" }, select: { at: true } });
  await tx.payoutCall.create({ data: { payoutId, what, answer, at: new Date(Math.max(now.getTime(), last ? last.at.getTime() + 1 : 0)) } });
}

/** Everything the provider was asked and answered about a payout, oldest first. */
export const callsOf = (tx: LedgerTx, payoutId: string) => tx.payoutCall.findMany({ where: { payoutId }, orderBy: { at: "asc" }, select: { what: true, answer: true, at: true } });

/**
 * Moves a payout that was set aside, one drawn move after another, each with its entry. `turn` goes up when its money comes back, or
 * turns out to have gone after all, and ends the key of that entry. So one the provider changes its mind about twice is posted twice.
 * It is for someone who is leaving or gone too. Once the answer about their last payout is known, a deleted person's bank or wallet has no use any more.
 */
export async function movePayout(
  tx: LedgerTx, { id, runId, userId, state: from, sentCents, turn: turns, providerId: number }: Payout, to: readonly Asked[],
  { providerId, reason, now }: { providerId: string | null; reason: string; now: Date },
) {
  if (!to.length || !userId || sentCents === null) return;
  const cents = BigInt(sentCents), owed = `maker:${userId}:payable` as const, period = await openMonth(tx, monthOf(now.getTime()));
  const post = (key: string, lines: readonly LedgerLine[]) => postEntry(tx, { key: `payout:${id}:${key}`, period, kind: "transfer", lines });
  let state: string = from, turn = turns;
  for (const next of to) {
    if (state === "sending") await post(next === "sent" ? "sent" : "refused", [["payouts:sending", cents], [next === "sent" ? "coinflow:held" : owed, -cents]]);
    else if (next === "sent") await post("arrived:" + ++turn, [[owed, cents], ["coinflow:held", -cents]]);
    else if (next !== "paid") await post(next + ":" + ++turn, [["coinflow:held", cents], [owed, -cents]]);
    await tx.payout.update({ where: { id }, data: {
      state: next, turn, ...(next === "sent" ? { providerId: number ?? providerId, sentAt: now, paidAt: null, endedAt: null, reason: null } : next === "paid" ? { paidAt: now } : { reason, endedAt: now }),
    } });
    state = next;
  }
  if (from !== "sending") return;
  await endIfLast(tx, runId, now);
  await tx.payoutWay.deleteMany({ where: { userId, user: { status: "deleted" } } });
}

/** What the provider is asked to send, and where to. */
export interface ToSend { person: string; to: Way; cents: number }
const placeOf = (way: { token: string | null; address: string | null; network: string | null } | null): Way | null =>
  way?.token ? { bank: way.token } : way?.address && way.network ? { usdc: way.address, network: way.network } : null;

/**
 * Sets one payout's money aside and writes down that the provider is about to be asked. What comes back is what to send, and only one
 * run ever gets it. `waits`: it may not go now, and nothing was changed. `left_out`: this person can't be paid any more, or is owed nothing, and what
 * they are owed stays theirs. They get what they are still owed and never more than the list said.
 */
export const setAside = (id: string, clock: Clock = systemClock): Promise<ToSend | "waits" | "left_out"> => inLedger(async tx => {
  const { userId, wayId, state, cents: listed, run } = await holdPayout(tx, id), now = new Date(clock.epochMs());
  if (!userId || state !== "ready" || run.state !== "approved" || run.startsOn > today(clock) || await isPaused(tx)) return "waits";

  const [person] = await peopleOwed(tx, clock, userId);
  // A way that is gone was deleted with its account.
  const way = await tx.payoutWay.findFirst({ where: { id: wayId, userId }, select: { addedAt: true, refusedAt: true, confirmAskedAt: true, confirmedAt: true, token: true, address: true, network: true } });
  const to = placeOf(way);
  const standing = person ? payState({ ...person, ways: way ? [way] : [] }, toMonth(run.period), "send") : "nothing";
  if (standing === "in-flight") return "waits";
  if (!person || !to || standing !== "ready") {
    await tx.payout.update({ where: { id }, data: { state: "left_out", reason: standing === "ready" ? "no-way" : standing, endedAt: now } });
    await endIfLast(tx, run.id, now);
    return "left_out";
  }

  const cents = person.owedCents < BigInt(listed) ? Number(person.owedCents) : listed;
  await postEntry(tx, { key: `payout:${id}:start`, period: await openMonth(tx, monthOf(now.getTime())), kind: "transfer", lines: [[`maker:${userId}:payable`, BigInt(cents)], ["payouts:sending", -BigInt(cents)]] });
  await tx.payout.update({ where: { id }, data: { state: "sending", sentCents: cents, sendingAt: now } });
  await noteCall(tx, id, "send", "asking", now);
  return { person: userId, to, cents };
});

/**
 * Writes down that the provider is about to be asked again to send one it didn't find a moment ago, and answers what to send: the same
 * as before. Null when it may not go again: the list was stopped, payday is paused, the person has a hold, or what was answered before says so.
 */
export const tryAgain = (id: string, clock: Clock = systemClock): Promise<ToSend | null> => inLedger(async tx => {
  const { userId, wayId, state, sentCents, run } = await holdPayout(tx, id), now = new Date(clock.epochMs());
  if (!userId || sentCents === null || state !== "sending" || run.state !== "approved" || await isPaused(tx)) return null;
  if (await tx.accountHold.count({ where: { userId, ...heldAt(now) } })) return null;
  const { mayTry } = notFound(await callsOf(tx, id), now);
  const to = mayTry && placeOf(await tx.payoutWay.findFirst({ where: { id: wayId, userId }, select: { token: true, address: true, network: true } }));
  if (!to) return null;
  await noteCall(tx, id, "send", "asking", now);
  return { person: userId, to, cents: sentCents };
});

type Said = Awaited<ReturnType<Payouts["send"]>>;
const wordOf = (said: Said) => "sent" in said ? "sent:" + said.sent : "refused" in said ? "refused:" + said.refused : "short" in said ? "short" : "seen" in said ? "seen" : "unsure";

/**
 * Writes down what the provider answered a send, and moves the payout only when that says for sure what became of the money. Otherwise it
 * stays as it is until a look finds out, and that is `kept`. Only a first call is believed when it says no: about a later one it says nothing of the calls before it.
 * A bank or wallet that was refused is marked by `markRefused()`, once it is known that the provider doesn't refuse everyone.
 */
export const settlePayout = (id: string, said: Said, clock: Clock = systemClock): Promise<"sent" | "failed" | "kept"> => inLedger(async tx => {
  const payout = await holdPayout(tx, id), { userId, state, run } = payout, now = new Date(clock.epochMs());
  const calls = await tx.payoutCall.count({ where: { payoutId: id, what: "send", answer: "asking" } });
  // Kept whatever comes of it, also the provider's own number for a payout that has one already.
  await noteCall(tx, id, "send", wordOf(said), now);
  // Where a cash-out's own money goes back to is not known here.
  if (state !== "sending" || !userId || "seen" in said || "unsure" in said) return "kept";

  if ("sent" in said) {
    if (await tx.payout.count({ where: { providerId: said.sent } })) {
      console.error(`Payout ${id} came back with the number of another one`);
      return "kept";
    }
    await movePayout(tx, payout, ["sent"], { providerId: said.sent, reason: "", now });
    return "sent";
  }
  if (calls > 1) return "kept";
  // Before the move, which would end a list with nothing left on it as done.
  if ("short" in said && run.state === "approved") await endRun(tx, run, "The provider holds too little to go on", run.createdById, now);
  await movePayout(tx, payout, ["failed"], { providerId: null, reason: "refused" in said ? said.refused : "short", now });
  return "failed";
});

/** Says on the bank or wallet that a payout failed because of it. Nothing when it failed for something else, or when the way went with its account. */
export const markRefused = (id: string): Promise<boolean> => inLedger(async tx => {
  const { state, reason, wayId, endedAt } = await holdPayout(tx, id);
  return state === "failed" && !!endedAt && (reason === "bank" || reason === "wallet") && markWay(tx, wayId, { refusedAt: endedAt });
});
