import { createHash } from "node:crypto";
import { chicagoDayOf } from "../../../lib/clock.ts";
import type { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import { addMonths, finalFrom, toMonth, type Month } from "../calendar.ts";
import { sharePool, statementOf, studioTotals, type MonthFacts, type StatementDocument, type StudioMonth } from "../month.ts";
import { CUSTODIAN } from "./incoming.ts";
import { postEntries, postEntry, type LedgerEntry, type LedgerLine, type LedgerTx } from "./ledger.ts";
import { poolOf } from "./months.ts";
import { splitsOf } from "./shares.ts";

// A month goes final: its pool is shared, each studio gets its statement, and each person is owed their part. All of it is kept, or none.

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
