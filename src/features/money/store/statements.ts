import { createHash } from "node:crypto";
import { chicagoDayOf, systemClock, type Clock } from "../../../lib/clock.ts";
import { prisma } from "../../../lib/server/db.ts";
import type { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import { heldAt, isAdultOn } from "../../accounts/accounts.ts";
import { addMonths, finalFrom, monthOf, paidNext, paydayOf, toMonth, type Day, type Month } from "../calendar.ts";
import {
  sharePool, statementOf, studioTotals, type MoneyPage, type MonthFacts, type OwnPay, type PaidPerson, type StatementDocument, type StatementPage, type StudioMoney, type StudioMonth, type WayEnd,
} from "../month.ts";
import { payState, wayFor, type Payee, type PayState, type SavedWay } from "../pay-state.ts";
import { rulesFor } from "../rules.ts";
import { bySize } from "../shares.ts";
import { CUSTODIAN } from "./incoming.ts";
import { postEntries, postEntry, type LedgerEntry, type LedgerLine, type LedgerTx } from "./ledger.ts";
import { fansSoFar, poolOf } from "./months.ts";
import { namesOf, sharedWith, splitsOf } from "./shares.ts";

// A month goes final: its pool is shared, each studio gets its statement, and each person is owed their part. All of it is kept, or none.
// Then what someone reads about it on Money: what they are owed and see of each studio, and never more than a word about anyone else.

/**
 * `open`: it hasn't closed. `earlier`: a month before it isn't final. `early`: its 10th hasn't come. `unchecked`: it wasn't checked in
 * the last 24 hours. `differs`: the newest check found something. `moved`: an entry went into it after that check.
 */
export type FinalProblem = "open" | "earlier" | "early" | "unchecked" | "differs" | "moved";
export class FinalRefused extends Error {
  override readonly name = "FinalRefused";
  // Written out, as in FixRefused, for the preview's seed.
  readonly problem: FinalProblem;
  constructor(problem: FinalProblem) { super(problem); this.problem = problem; }
}
/** A month's statements aren't what was shared out, or something is left of it. Nothing of it is kept, and a person has to look. */
export class MonthDoesNotAddUp extends Error {
  override readonly name = "MonthDoesNotAddUp";
}
/** A statement isn't the one that was written. */
export class StatementChanged extends Error {
  override readonly name = "StatementChanged";
}

const DAY_MS = 864e5;
const isFinal = async (tx: LedgerTx, month: Month) => await tx.ledgerPeriod.count({ where: { period: month, state: "final" } }) > 0;

/** Why a month can't go final now, or null, also when it is final already. For the one who asks, and again with the yes. Only under the ledger's lock. */
export async function finalProblem(tx: LedgerTx, month: Month, now: Date): Promise<FinalProblem | null> {
  if (await isFinal(tx, month)) return null;
  if (!await tx.ledgerPeriod.count({ where: { period: month, state: "closed" } })) return "open";
  if (await tx.ledgerPeriod.count({ where: { period: { lt: month }, state: { not: "final" } } })) return "earlier";
  if (chicagoDayOf(now.getTime()) < finalFrom(month)) return "early";
  const check = await tx.monthCheck.findFirst({ where: { period: month }, orderBy: { at: "desc" }, select: { agrees: true, entries: true, at: true } });
  if (!check || now.getTime() - check.at.getTime() >= DAY_MS) return "unchecked";
  if (!check.agrees) return "differs";
  return await tx.journalEntry.count({ where: { period: month } }) === check.entries ? null : "moved";
}

/** The same facts give the same hash, whatever order their keys come in: the database keeps those of a document in an order of its own. */
const hashOf = (facts: unknown) => createHash("sha256").update(JSON.stringify(facts, (_, part: unknown) => typeof part === "bigint" ? part.toString()
  : part instanceof Set ? [...part].sort()
  : part && typeof part === "object" && !Array.isArray(part) ? Object.fromEntries(Object.entries(part).sort(([a], [b]) => a < b ? -1 : 1))
  : part)).digest("hex");

/** A statement as it was written. It throws `StatementChanged` when it isn't that any more. */
export function readStatement({ document, totalsHash }: { document: Prisma.JsonValue; totalsHash: string }): StatementDocument {
  if (hashOf(document) !== totalsHash) throw new StatementChanged();
  return document as unknown as StatementDocument;
}

/** What a final month came to: how many studios have a statement, and what all of them add up to. */
async function sharedOut(tx: LedgerTx, month: Month) {
  const statements = (await tx.statement.findMany({ where: { period: month }, select: { document: true, totalsHash: true } })).map(readStatement);
  return { studios: statements.length, cents: statements.reduce((all, { cents }) => all + cents, 0) };
}

/**
 * Makes a month final. It belongs in the transaction of the second yes, under the ledger's lock, which is taken before the ask's row,
 * and that ask writes the record's line. It throws `FinalRefused` when it can't be done any more, and then no yes is kept either. A
 * month that is final already answers the same again.
 */
export async function makeFinal(tx: LedgerTx, month: Month, now: Date): Promise<{ studios: number; cents: number }> {
  if (await isFinal(tx, month)) return sharedOut(tx, month);
  const problem = await finalProblem(tx, month, now);
  if (problem) throw new FinalRefused(problem);

  await shareOutStudios(tx, month, studioTotals(await factsOf(tx, month, await shareMonth(tx, month, now))));

  const accounts = [`studios:${month}`, `pool:premium:${month}`];
  const left = await tx.journalLine.groupBy({ by: ["account"], where: { account: { in: accounts } }, _sum: { amount: true } });
  const out = await tx.journalLine.aggregate({ where: { account: accounts[0]!, entry: { idempotencyKey: { startsWith: `release:${month}:` } } }, _sum: { amount: true } });
  const all = await sharedOut(tx, month);
  if (left.some(({ _sum }) => _sum.amount) || Number(out._sum.amount ?? 0n) !== all.cents) throw new MonthDoesNotAddUp(month);
  // The last thing, because the database takes no more entries for it from here on.
  await tx.ledgerPeriod.update({ where: { period: month }, data: { state: "final", finalAt: now } });
  return all;
}

/** Shares the pool, and writes down who got what: the fans' parts, each game with its maker as they are now, and what the next month's pool gets. */
async function shareMonth(tx: LedgerTx, month: Month, now: Date): Promise<Pick<MonthFacts, "pool" | "fans">> {
  const pool = await poolOf(tx, month), { fans, games, carryCents } = sharePool(pool);
  const rows = await tx.game.findMany({ where: { id: { in: games.map(({ gameId }) => gameId) } }, select: { id: true, makerUserId: true } });
  const makerOf = new Map(rows.map(({ id, makerUserId }) => [id, makerUserId])), made = games.map(game => ({ ...game, makerUserId: makerOf.get(game.gameId)! }));
  await tx.studioLine.createMany({ data: fans.map(({ paymentId, makerUserId, cents }) => ({ makerUserId, period: month, kind: "fan" as const, refId: paymentId, cents: Number(cents), at: now })) });
  await tx.poolRun.create({ data: {
    period: month, poolCents: pool.poolCents, carryCents, members: new Set(pool.payments.map(({ userId }) => userId)).size, inputsHash: hashOf(pool), sharedAt: now,
  } });
  await tx.poolShare.createMany({ data: made.map(({ gameId, makerUserId, weight, cents, seconds }) => ({ period: month, kind: "play" as const, makerUserId, gameId, weight, amountCents: cents, seconds })) });

  const account = `pool:premium:${month}` as const, shared = pool.poolCents - carryCents;
  await postEntry(tx, { key: `pool:${month}`, period: month, kind: "pool_share", lines: [[account, shared], [`studios:${month}`, -shared]] });
  await postEntry(tx, { key: `carry:${month}`, period: month, kind: "pool_carry", lines: [[account, carryCents], [`pool:premium:${addMonths(month, 1)}`, -carryCents]] });
  return { pool: made, fans };
}

/** A month's sales and its other lines, by the month they were posted in. */
async function factsOf(tx: LedgerTx, month: Month, shared: Pick<MonthFacts, "pool" | "fans">): Promise<MonthFacts> {
  const sales = await tx.moneyIn.findMany({ where: { kind: "extra", period: month } });
  const lines = await tx.studioLine.findMany({ where: { period: month } });
  return {
    ...shared,
    sales: sales.map(({ makerUserId, gameId, cents, taxCents, feeCents, rukenCents, rules }) => ({
      makerUserId: makerUserId!, gameId: gameId!, cents: BigInt(cents), taxCents: BigInt(taxCents), feeCents: BigInt(feeCents), rukenCents: BigInt(rukenCents), rules,
    })),
    others: lines.flatMap(({ makerUserId, kind, refId, cents, gameId, says, aboutPeriod }) => {
      if (kind === "fan") return [];
      const line = { makerUserId, refId, cents: BigInt(cents), ...(gameId && { gameId }), ...(says && { says }) };
      return [kind === "fix" ? { ...line, kind, aboutPeriod: toMonth(aboutPeriod!) } : { ...line, kind }];
    }),
  };
}

/** Writes each studio's statement, and owes each person their part of it. A maker who is gone and is owed nothing has none: what they sold since is Ruken's. */
async function shareOutStudios(tx: LedgerTx, month: Month, studios: readonly StudioMonth[]) {
  const makers = studios.map(({ makerUserId }) => makerUserId), splits = await splitsOf(makers, tx);
  const gone = new Set((await tx.user.findMany({ where: { id: { in: makers }, status: "deleted" }, select: { id: true } })).map(({ id }) => id)).add(CUSTODIAN);
  const statements = studios.map(studio => statementOf(studio, month, splits(studio.makerUserId, month))).filter(({ makerUserId, cents }) => cents || !gone.has(makerUserId));
  await tx.statement.createMany({ data: statements.map(document => ({
    makerUserId: document.makerUserId, period: month, document: document as unknown as Prisma.InputJsonObject, totalsHash: hashOf(document),
  })) });
  await postEntries(tx, statements.map(({ makerUserId, cents, people }): LedgerEntry => ({ key: `release:${month}:${makerUserId}`, period: month, kind: "release", lines: [
    [`studios:${month}`, BigInt(cents)], ...people.map((person): LedgerLine => [`maker:${person.userId}:payable`, -BigInt(person.cents)]),
  ] })));
}

type Paid = Payee & { ways: (SavedWay & WayEnd)[] };
/** What `payState()` asks about each of these people, as our own rows have it. */
async function payeesOf(ids: readonly string[], clock: Clock): Promise<Map<string, Paid>> {
  const db = prisma(), payable = (id: string) => `maker:${id}:payable`;
  const sums = await db.journalLine.groupBy({ by: ["account"], where: { account: { in: ids.map(payable) } }, _sum: { amount: true } });
  const owed = new Map(sums.map(({ account, _sum }) => [account, -(_sum.amount ?? 0n)]));
  const people = await db.user.findMany({ where: { id: { in: [...ids] } }, select: {
    id: true, status: true, adultOn: true, moneyLeaving: { select: { userId: true } }, payoutPerson: { select: { check: true, tax: true } },
    holds: { where: heldAt(new Date(clock.epochMs())), take: 1, select: { id: true } }, payouts: { where: { state: "sending" }, take: 1, select: { id: true } },
    payoutWays: { orderBy: { addedAt: "desc" }, select: { kind: true, last4: true, addedAt: true, refusedAt: true, confirmAskedAt: true, confirmedAt: true } },
  } });
  return new Map(people.map(({ id, status, adultOn, moneyLeaving, payoutPerson, holds, payouts, payoutWays }) => [id, {
    off: false, onHold: holds.length > 0, inFlight: payouts.length > 0, owedCents: owed.get(payable(id)) ?? 0n,
    // A deleted account has no birthday any more. What stops its pay is that it has no way.
    under18: status !== "deleted" && !isAdultOn(adultOn, clock),
    ways: payoutWays, check: payoutPerson?.check ?? "none", tax: payoutPerson?.tax ?? "none", leaving: !!moneyLeaving,
  }]));
}

/** Whether staff stopped every payday. */
const isPaused = async () => (await prisma().staffSwitch.findUnique({ where: { name: "payouts" }, select: { off: true } }))?.off ?? false;

/** What a day can be promised by: the month that is paid next, its list when there is one, whether payday is paused, and the oldest month whose statement is late. */
interface Payday { month: Month; listId: string | null; paused: boolean; late: Month | null }
async function paydayNow(clock: Clock): Promise<Payday> {
  const db = prisma(), now = clock.epochMs(), month = paidNext(now), before = addMonths(monthOf(now), -1);
  const due = chicagoDayOf(now) > finalFrom(before) ? before : addMonths(before, -1);
  const late = await db.ledgerPeriod.findFirst({ where: { period: { lte: due }, state: { not: "final" } }, orderBy: { period: "asc" }, select: { period: true } });
  const list = await db.payRun.findFirst({ where: { kind: "makers", period: month, state: { not: "stopped" } }, select: { id: true } });
  return { month, listId: list?.id ?? null, paused: await isPaused(), late: late && toMonth(late.period) };
}

/**
 * The month whose payday pays someone, or null when no day can be promised: something is in the way of their pay, payday is paused, or a
 * statement is late, and no later month can go final before that one. Once a payday has its list, whoever isn't on it is paid on the next one.
 */
async function paidWith(userId: string, one: Paid, { month, listId, paused, late }: Payday): Promise<Month | null> {
  if (paused || late || payState(one, month) !== "ready") return null;
  return !listId || await prisma().payout.count({ where: { runId: listId, userId, state: "ready" } }) ? month : addMonths(month, 1);
}

/** Someone's next pay, in cents, and its day, as things are now. Null when no day can be promised. */
export async function nextPay(userId: string, clock: Clock = systemClock): Promise<{ cents: number; on: Day } | null> {
  const one = (await payeesOf([userId], clock)).get(userId), month = one && await paidWith(userId, one, await paydayNow(clock));
  return one && month ? { cents: Number(one.owedCents), on: paydayOf(month) } : null;
}

/** The states someone has to wait in until something is put right. Money that only isn't due yet doesn't wait for anything. */
const STUCK: readonly PayState[] = ["suspended", "in-flight", "under-18", "no-way", "bank-no", "confirm", "checking", "check-no", "tax"];
/** All that anyone else is told of what is in the way of someone's pay: one of two words, and only while they are owed something. */
function waitsOf(one: Paid | undefined, month: Month): PaidPerson["waits"] {
  const state = one && one.owedCents > 0n ? payState(one, month) : "nothing";
  return state === "no-way" ? "no-way" : STUCK.includes(state) ? "waits" : null;
}

/** The statements someone may read: their own studio's, and any that shared something out to them. */
const readableBy = (userId: string) => ({ OR: [{ makerUserId: userId }, { document: { path: ["people"], array_contains: [{ userId }] } }] }) satisfies Prisma.StatementWhereInput;

/** Whose money someone may see, their own studio first, and the open asks that name them. */
async function studiosFor(userId: string, clock: Clock) {
  const db = prisma();
  const [{ studios, asks }, games, written] = await Promise.all([
    sharedWith(userId, clock), db.game.count({ where: { makerUserId: userId, state: { not: "thrown_away" } } }),
    db.statement.findMany({ where: readableBy(userId), distinct: ["makerUserId"], select: { makerUserId: true } }),
  ]);
  const makers = new Set([...games ? [userId] : [], ...studios, ...written.map(({ makerUserId }) => makerUserId)]);
  return { asks, makers: [...makers].sort((a, b) => Number(b === userId) - Number(a === userId)), hasStatement: written.length > 0 };
}

/**
 * What each studio's extras and fans made in every month that isn't final, the newest first, for someone who shares that month. This
 * month is in it at 0 too. The pool isn't: before the month is shared it would be a guess.
 */
async function soFarOf(makers: readonly string[], viewerId: string, splits: Awaited<ReturnType<typeof splitsOf>>, clock: Clock) {
  const db = prisma(), today = chicagoDayOf(clock.epochMs()), month = monthOf(clock.epochMs()), sums = new Map<string, bigint>();
  const add = (maker: string, of: string, cents: bigint) => sums.set(`${maker} ${of}`, (sums.get(`${maker} ${of}`) ?? 0n) + cents);
  const periods = await db.ledgerPeriod.findMany({ where: { state: { not: "final" }, period: { lt: month } }, orderBy: { period: "desc" }, select: { period: true } });
  const months = [month, ...periods.map(({ period }) => toMonth(period))], those = { makerUserId: { in: [...makers] }, period: { in: months } };
  for (const { makerUserId, period, _sum } of await db.moneyIn.groupBy({ by: ["makerUserId", "period"], where: { ...those, kind: "extra" }, _sum: { makersCents: true } }))
    add(makerUserId!, period, BigInt(_sum.makersCents ?? 0));
  for (const { makerUserId, period, _sum } of await db.studioLine.groupBy({ by: ["makerUserId", "period"], where: those, _sum: { cents: true } })) add(makerUserId, period, BigInt(_sum.cents ?? 0));
  for (const of of months) for (const [maker, cents] of await fansSoFar(db, of, makers)) add(maker, of, cents);
  return (maker: string): StudioMoney["open"] => months.filter(of => (of === month || sums.has(`${maker} ${of}`)) && (maker === viewerId || splits(maker, of).some(({ userId }) => userId === viewerId)))
    .map(of => ({ month: of, cents: Number(sums.get(`${maker} ${of}`) ?? 0n), final: finalFrom(of) >= today ? finalFrom(of) : null }));
}

/** The line about Money on the Studio's home, or null for someone Money doesn't open for. */
export async function moneyRow(userId: string, clock: Clock = systemClock): Promise<{ asked: boolean; soFar: { month: Month; cents: number } | null } | null> {
  const { asks, makers: [first], hasStatement } = await studiosFor(userId, clock), asked = asks.some(({ answer }) => answer === null);
  if (!first) return asks.length ? { asked, soFar: null } : null;
  const now = (await soFarOf([first], userId, await splitsOf([first]), clock))(first).find(({ month }) => month === monthOf(clock.epochMs()));
  return { asked, soFar: now && (now.cents || hasStatement) ? { month: now.month, cents: now.cents } : null };
}

/** Every payout someone was sent, the newest first. */
const payoutsOf = (userId: string) => prisma().payout.findMany({ where: { userId, run: { kind: "makers" }, state: { in: ["sending", "sent", "paid", "failed", "returned"] } },
  orderBy: [{ run: { period: "desc" } }, { createdAt: "desc" }], select: { state: true, reason: true, cents: true, sentCents: true, wayId: true, paidAt: true, createdAt: true, run: { select: { period: true } } } });
/** Their parts of what a person looks at, or looked at and found to be fine, the oldest first. */
const heldFor = (userId: string) => prisma().moneyHoldPart.findMany({ where: { userId, cents: { gt: 0 }, hold: { state: { in: ["held", "paid"] } } }, orderBy: { hold: { at: "asc" } },
  select: { cents: true, hold: { select: { id: true, says: true, state: true, studioUserId: true, period: true, endedAt: true } } } });
/** Whether part of what a studio's month gave someone hasn't gone out: it is held, or it was let go after their last pay was listed. */
const partWaits = (parts: Awaited<ReturnType<typeof heldFor>>, paid: readonly { createdAt: Date }[], maker: string, month: Month) =>
  parts.some(({ hold }) => hold.studioUserId === maker && hold.period === month && (hold.state === "held" || !paid.some(({ createdAt }) => hold.endedAt && createdAt >= hold.endedAt)));
const wayEnd = (id: string) => prisma().payoutWay.findUnique({ where: { id }, select: { kind: true, last4: true } });

async function ownPay(userId: string, one: Paid, payouts: Awaited<ReturnType<typeof payoutsOf>>, held: Awaited<ReturnType<typeof heldFor>>, payday: Payday, clock: Clock): Promise<OwnPay> {
  const { month } = payday, pays = await paidWith(userId, one, payday), today = chicagoDayOf(clock.epochMs());
  const state = payState(one, month), { ways, owedCents, under18 } = one, end = (way?: WayEnd | null) => way ? { kind: way.kind, last4: way.last4 } : null;
  const last = owedCents === 0n ? payouts.find(({ state }) => state === "sending" || state === "sent" || state === "paid") : undefined;
  // Nobody knows yet whether one that is `sending` went, so it has no day.
  const sentFor = last?.state === "sent" ? paydayOf(toMonth(last.run.period)) : null, refusedAt = ways[0]?.refusedAt;
  const no = payouts.find(({ state, reason }) => (state === "failed" || state === "returned") && (reason === "bank" || reason === "wallet"));
  return {
    state, cents: Number(owedCents), way: end(state === "ready" ? wayFor(ways, pays ?? month) : ways[0]),
    coming: pays ? paydayOf(pays) : null, days: under18 ? null : { next: paydayOf(month), after: payday.paused || payday.late ? null : paydayOf(addMonths(month, 1)) },
    last: last ? {
      cents: last.sentCents ?? last.cents, arrived: !!last.paidAt, on: last.paidAt ? chicagoDayOf(last.paidAt.getTime()) : sentFor && sentFor >= today ? sentFor : null,
      way: await wayEnd(last.wayId),
    } : null,
    refusedOn: refusedAt ? no ? paydayOf(toMonth(no.run.period)) : chicagoDayOf(refusedAt.getTime()) : null,
    onlyWay: ways.length === 1, unchecked: one.check === "none", fixTax: one.tax === "fix",
    held: held.filter(({ hold }) => hold.state === "held").map(({ cents, hold: { id, says } }) => ({ id, says, cents })),
  };
}

/** Everything Money shows someone, or null when it doesn't open for them. Someone only an ask names gets that ask and no amount. */
export async function moneyPage(userId: string, clock: Clock = systemClock): Promise<MoneyPage | null> {
  const db = prisma(), now = clock.epochMs(), month = monthOf(now), next = addMonths(month, 1), pays = paidNext(now), year = month.slice(0, 5);
  const { asks: named, makers } = await studiosFor(userId, clock), asks = named.map(({ id, asker, answer }) => ({ id, name: asker, answered: answer !== null }));
  const page = { asks, studios: [], pay: null, under18: false, leastCents: Number(rulesFor(month).leastCents), paused: false, late: null };
  if (!makers.length) return asks.length ? page : null;

  const splits = await splitsOf(makers), open = await soFarOf(makers, userId, splits, clock), payouts = await payoutsOf(userId);
  const rows = await db.statement.findMany({ where: readableBy(userId), orderBy: { period: "desc" }, select: { id: true, document: true, totalsHash: true } });
  const written = Map.groupBy(rows.map(row => ({ id: row.id, ...readStatement(row) })), ({ makerUserId }) => makerUserId);
  const inYear = await db.statement.groupBy({ by: ["makerUserId"], where: { makerUserId: { in: makers }, period: { startsWith: year } }, _count: { _all: true } });
  const waiting = await db.shareAsk.findMany({ where: { studioUserId: { in: makers }, state: "open", OR: [{ studioUserId: userId }, { parts: { some: { userId } } }] },
    select: { studioUserId: true, parts: { where: { userId: { not: userId }, OR: [{ answer: null }, { answer: "no" }] }, orderBy: { userId: "asc" }, select: { userId: true } } } });
  const people = [...new Set([userId, ...makers.flatMap(maker => [month, next].flatMap(of => splits(maker, of).map(share => share.userId)))])];
  const payees = await payeesOf(people, clock), names = await namesOf([...people, ...makers, ...waiting.flatMap(({ parts }) => parts.map(part => part.userId))]);
  const me = payees.get(userId)!, stuck = waitsOf(me, pays) !== null, paid = payouts.filter(({ state }) => state === "paid").reverse(), held = await heldFor(userId), payday = await paydayNow(clock);

  function sharersOf(maker: string) {
    const old = new Map(splits(maker, month).map(share => [share.userId, share.percent])), coming = new Map(splits(maker, next).map(share => [share.userId, share.percent]));
    const ids = [...new Set([...old.keys(), ...coming.keys()])], changes = ids.some(id => old.get(id) !== coming.get(id));
    if (maker !== userId && !ids.includes(userId)) return null;
    const ask = waiting.find(({ studioUserId }) => studioUserId === maker);
    return {
      people: ids.map(id => ({ userId: id, percent: (changes ? coming : old).get(id) ?? 0 })).sort(bySize).map(({ userId: id }): PaidPerson =>
        ({ name: names.get(id) ?? null, you: id === userId, percent: old.get(id) ?? 0, next: coming.get(id) ?? 0, waits: id === userId || !names.get(id) ? null : waitsOf(payees.get(id), pays) })),
      from: changes ? next : null, asked: ask ? ask.parts.map(part => names.get(part.userId) ?? null) : null,
    };
  }
  const studios = makers.map((id): StudioMoney => {
    const statements = written.get(id) ?? [], these = statements.filter(one => one.month.startsWith(year));
    return {
      id, name: names.get(id) ?? null, yours: id === userId, open: open(id), shares: sharersOf(id),
      // Someone who came later in the year doesn't see what the studio made before that, and so not the sum either.
      year: these[0] && these.length === inYear.find(({ makerUserId }) => makerUserId === id)?._count._all ? { cents: these.reduce((all, { cents }) => all + cents, 0), upTo: these[0].month } : null,
      statements: statements.map(one => {
        const mine = one.people.find(person => person.userId === userId)?.cents ?? 0, part = partWaits(held, paid, id, one.month);
        const sent = mine > 0 && !part ? paid.find(({ run }) => run.period >= one.month) : undefined;
        return { id: one.id, month: one.month, cents: one.cents, mine: sent ? "paid" : mine > 0 && stuck ? "waits" : part ? "part" : "final", paidOn: sent?.paidAt ? chicagoDayOf(sent.paidAt.getTime()) : null };
      }),
    };
  });
  const pay = await ownPay(userId, me, payouts, held, payday, clock), theirs = studios.flatMap(studio => studio.open).filter(one => one.final === null).map(one => one.month).sort()[0];
  // A month they made nothing in is why their pay waits too.
  const late = theirs ?? (pay.state === "ready" || pay.state === "next-time" ? payday.late : null);
  return { ...page, studios, pay, under18: me.under18, paused: payday.paused, late };
}

/** One statement, for its maker and everyone it shared something out to. Null for anyone else, as if there were none. */
export async function statementPage(id: string, userId: string, clock: Clock = systemClock): Promise<StatementPage | null> {
  const db = prisma(), pays = paidNext(clock.epochMs());
  const row = await db.statement.findFirst({ where: { id, ...readableBy(userId) }, select: { document: true, totalsHash: true, ledgerPeriod: { select: { finalAt: true } } } });
  if (!row) return null;
  const { month, makerUserId, lines, cents, people, rates } = readStatement(row), finalAt = row.ledgerPeriod.finalAt, ids = people.map(person => person.userId), now = monthOf(clock.epochMs());
  // Someone who shares it no more reads what was written then, and nothing about the others today.
  const splits = await splitsOf([makerUserId]), shares = makerUserId === userId || [now, addMonths(now, 1)].some(of => splits(makerUserId, of).some(share => share.userId === userId));
  const used = await db.moneyIn.findMany({ where: { kind: "extra", makerUserId, period: month }, distinct: ["gameId", "rules"], orderBy: { rules: "asc" }, select: { gameId: true, rules: true } });
  const percentsOf = (game?: string) => [...new Set(used.filter(({ gameId }) => gameId === game).flatMap(({ rules }) => rates.filter(({ number }) => number === rules).map(({ extraPercent }) => 100 - extraPercent)))];
  const payees = await payeesOf([...new Set([userId, ...ids])], clock), names = await namesOf([...ids, makerUserId]);
  const games = new Map((await db.game.findMany({ where: { id: { in: lines.flatMap(({ gameId }) => gameId ?? []) } }, select: { id: true, name: true } })).map(game => [game.id, game.name]));
  // The first pay after a month has everything they were still owed of it.
  const sent = await db.payout.findMany({ where: { userId: { in: ids }, state: "paid", run: { kind: "makers", period: { gte: month } } }, orderBy: { run: { period: "asc" } }, select: { userId: true, wayId: true, paidAt: true, createdAt: true } });
  const held = await heldFor(userId), me = payees.get(userId)!, own = await ownPay(userId, me, [], held, await paydayNow(clock), clock), mine = people.find(person => person.userId === userId)?.cents ?? 0;
  const paid = mine > 0 ? sent.find(payout => payout.userId === userId) : undefined, coming = mine > 0 && !paid ? own.coming : null;
  const part = partWaits(held, sent.filter(payout => payout.userId === userId), makerUserId, month);
  return {
    id, month, studio: names.get(makerUserId) ?? null, finalOn: finalAt && chicagoDayOf(finalAt.getTime()), paid: paid?.paidAt ? chicagoDayOf(paid.paidAt.getTime()) : null, coming,
    lines: lines.map(line => ({ ...line, ...(line.gameId && games.has(line.gameId) && { game: games.get(line.gameId)! }), ...(line.key.startsWith("ruken:") && { percents: percentsOf(line.gameId) }) })), cents,
    people: await Promise.all(people.toSorted(bySize).map(async ({ userId: one, percent, cents }) => {
      const you = one === userId, open = cents > 0 && !sent.some(payout => payout.userId === one), waits = open && (you || shares && names.get(one)) ? waitsOf(payees.get(one), pays) : null;
      return { name: names.get(one) ?? null, you, percent, cents, way: !you ? null : paid ? await wayEnd(paid.wayId) : coming ? own.way : null, mine: !you ? null : waits ? "waits" : part ? "part" : null, waits: you ? null : waits };
    })),
  };
}
