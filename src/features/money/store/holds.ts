import { prisma } from "../../../lib/server/db.ts";
import { heldAt } from "../../accounts/accounts.ts";
import { addMonths, monthOf, paidNext, paydayOf, type Day, type Month } from "../calendar.ts";
import { broughtCents, broughtTo, holdParts, stillOwed, type OwedLine } from "../holds.ts";
import { monthFor, openMonth, postEntry, type LedgerLine, type LedgerTx } from "./ledger.ts";
import { poolOf } from "./months.ts";
import { readStatement } from "./statements.ts";

// Money that isn't paid while a person looks. Holding takes it out of what each maker is owed into an account of its own. It goes back to
// them, or to the pool of the month that is open, and only once. A payout reads nothing of this: what is held isn't owed.

/** The asks to end a hold: to pay it after all, or to give it to the makers' pool. Both are about the hold, and one hold has only one of them at a time. */
export const HOLD_ASKS = { pay: "money_hold_paid", fake: "money_hold_fake" } as const;
export type HoldEnd = keyof typeof HOLD_ASKS;

const ofMonth = (month: string, studio: string) => `${month}:${studio}`;

/** What each of these people is still owed of each studio's month. */
async function owedBy(tx: LedgerTx, people: readonly string[]) {
  const accounts = new Map(people.map(userId => [`maker:${userId}:payable`, userId]));
  const rows = await tx.journalLine.findMany({ where: { account: { in: [...accounts.keys()] } }, orderBy: [{ entry: { createdAt: "asc" } }, { entryId: "asc" }], select: { account: true, amount: true, entry: { select: { idempotencyKey: true } } } });
  const holds = new Map((await tx.moneyHold.findMany({ where: { parts: { some: { userId: { in: [...people] } } } }, select: { id: true, period: true, studioUserId: true } })).map(({ id, period, studioUserId }) => [id, ofMonth(period, studioUserId)]));
  /** A hold comes off the month it is of, and goes back to it. What is of no month is only in the sum. */
  function lineOf(key: string, amount: bigint): OwedLine {
    const [kind, id = "", studio = ""] = key.split(":"), cents = -amount;
    return kind === "payout" ? { payout: id, cents } : { of: kind === "release" ? ofMonth(id, studio) : holds.get(id) ?? "", cents };
  }
  const lines = Map.groupBy(rows, ({ account }) => accounts.get(account)!);
  return new Map(people.map(userId => [userId, stillOwed((lines.get(userId) ?? []).map(({ amount, entry }) => lineOf(entry.idempotencyKey, amount)))]));
}

/** A studio's final month as a hold sees it, with everyone its statement names in the order of their ids. Null when it isn't final or has no statement. */
export async function studioMonth(tx: LedgerTx, studio: string, month: Month) {
  const row = await tx.statement.findUnique({ where: { makerUserId_period: { makerUserId: studio, period: month } }, select: { document: true, totalsHash: true, ledgerPeriod: { select: { state: true } } } });
  if (row?.ledgerPeriod.state !== "final") return null;
  const { cents, people } = readStatement(row), of = ofMonth(month, studio), owed = await owedBy(tx, people.map(({ userId }) => userId));
  const sharers = people.map(({ userId, percent }) => ({ userId, percent, owed: Number(owed.get(userId)!.owed(of)) })).sort((a, b) => a.userId < b.userId ? -1 : 1);
  return { cents, sharers, owed: sharers.reduce((all, one) => all + one.owed, 0), paidBy: people.flatMap(({ userId }) => owed.get(userId)!.paidBy(of)) };
}

/**
 * One game's share of a month, and what of it no other hold has. `accounts` finds all who played it, the ones who brought the most first, or null when
 * the shares don't come out the same any more. Null when that studio had no share for it that month.
 */
export async function gameMonth(tx: LedgerTx, studio: string, month: Month, gameId: string) {
  const rows = await tx.poolShare.findMany({ where: { period: month, kind: "play" }, select: { gameId: true, makerUserId: true, seconds: true, weight: true, amountCents: true } });
  const kept = rows.map(row => ({ gameId: row.gameId!, seconds: row.seconds ?? 0, weight: row.weight, cents: row.amountCents }));
  const at = rows.findIndex(row => row.gameId === gameId && row.makerUserId === studio), game = kept[at];
  if (!game) return null;
  const { _sum: { cents } } = await tx.moneyHold.aggregate({ where: { studioUserId: studio, period: month, gameId, state: { in: ["held", "fake"] } }, _sum: { cents: true } });
  const left = game.cents - BigInt(cents ?? 0);
  return { ...game, left: left > 0n ? left : 0n, accounts: async () => broughtTo(await poolOf(tx, month), gameId, kept) };
}

/** A whole studio's month, one game's share of it, or the part of that share some accounts brought. */
export interface ToHold {
  studio: string; month: Month; game: string | null; people: readonly string[] | null;
  /** What its maker and everyone who shares it read. */
  says: string;
  /** What the page said is still owed of that month. The same press twice finds less, so it holds nothing twice. */
  owed: number;
}
/**
 * `not-final`: its month isn't final, or that studio or game had nothing in it. `differs`: nobody can say any more what each account brought. `moved`: something was held, paid
 * or let go since the page was read. `on-way` and `sent`: the money left already. `nothing`: these accounts brought nothing, or all of it is held.
 */
export type HoldProblem = "not-final" | "differs" | "moved" | "on-way" | "sent" | "nothing";

/** Holds it, under the ledger's lock. Money that was sent is never asked back, so it can be less than what was asked for. Whoever has no part in it isn't named. */
export async function holdMoney(tx: LedgerTx, { studio, month, game, people, says, owed }: ToHold, byId: string, now: Date): Promise<{ id: string; cents: number } | HoldProblem> {
  const found = await studioMonth(tx, studio, month);
  if (!found) return "not-final";
  if (found.owed !== owed) return "moved";
  let cents = BigInt(found.cents);
  if (game !== null) {
    const share = await gameMonth(tx, studio, month, game);
    if (!share) return "not-final";
    cents = share.left;
    if (people) {
      const accounts = await share.accounts();
      if (!accounts) return "differs";
      const picked = accounts.filter(({ userId }) => people.includes(userId)), brought = broughtCents(picked.map(({ weight }) => weight), share);
      if (picked.length !== new Set(people).size) return "moved";
      if (brought < cents) cents = brought;
    }
  }
  const parts = holdParts(cents, found.sharers).map((part, at) => ({ userId: found.sharers[at]!.userId, cents: Number(part) })).filter(part => part.cents), all = parts.reduce((sum, part) => sum + part.cents, 0);
  if (!all) {
    if (found.owed || !found.paidBy.length) return "nothing";
    return await tx.payout.count({ where: { id: { in: found.paidBy }, state: { in: ["sending", "sent"] } } }) ? "on-way" : "sent";
  }
  const { id } = await tx.moneyHold.create({ data: { studioUserId: studio, period: month, gameId: game, cents: all, says, byId, at: now, parts: { create: parts } }, select: { id: true } });
  await postEntry(tx, { key: `hold:${id}`, period: await openMonth(tx, monthOf(now.getTime())), kind: "correction",
    lines: [...parts.map((part): LedgerLine => [`maker:${part.userId}:payable`, BigInt(part.cents)]), [`held:${id}`, -BigInt(all)]] });
  return { id, cents: all };
}

/**
 * Whose money it is, for someone who asks to end a hold, or why nobody can ask that now: it ended, or somebody asked already. Under the ledger's lock, so of
 * two who ask for different ends at once only the first does.
 */
export async function holdToEnd(tx: LedgerTx, id: string): Promise<{ cents: number; people: string[] } | "over" | "asked"> {
  const hold = await tx.moneyHold.findUnique({ where: { id }, select: { state: true, cents: true, parts: { select: { userId: true } } } });
  if (hold?.state !== "held") return "over";
  if (await tx.staffAsk.count({ where: { kind: { in: Object.values(HOLD_ASKS) }, subjectKind: "hold", subjectId: id, answer: null } })) return "asked";
  return { cents: hold.cents, people: hold.parts.map(({ userId }) => userId) };
}

/** It was paid or given to the pool already. Nothing of the press is kept. */
export class HoldOver extends Error {
  override readonly name = "HoldOver";
}
/** Ends a hold two people agreed about, in the transaction of the second yes and under the ledger's lock. Each gets back what was theirs, or the open month's pool gets all of it. */
export async function endHold(tx: LedgerTx, id: string, end: HoldEnd, askId: string, now: Date): Promise<void> {
  const hold = await tx.moneyHold.findUnique({ where: { id }, select: { state: true, cents: true, parts: { select: { userId: true, cents: true } } } });
  if (hold?.state !== "held") throw new HoldOver();
  const period = await openMonth(tx, monthOf(now.getTime())), state = end === "pay" ? "paid" : "fake";
  await tx.moneyHold.update({ where: { id }, data: { state, askId, endedAt: now } });
  await postEntry(tx, { key: `hold:${id}:${state}`, period, kind: "correction", lines: [[`held:${id}`, BigInt(hold.cents)],
    ...end === "pay" ? hold.parts.map(({ userId, cents }): LedgerLine => [`maker:${userId}:payable`, -BigInt(cents)]) : [[`pool:premium:${period}`, -BigInt(hold.cents)] as const]] });
}

/** The day that money let go now goes out, and the month whose pool money from fake plays goes to. A payday that has its list pays no more than the list says. */
export async function holdsGo(now: Date): Promise<{ payday: Day; pool: Month }> {
  const db = prisma(), next = paidNext(now.getTime()), listed = await db.payRun.count({ where: { kind: "makers", period: next, state: { not: "stopped" } } });
  return { payday: paydayOf(listed ? addMonths(next, 1) : next), pool: await monthFor(db, monthOf(now.getTime())) };
}

/** What is held now, the oldest first. `until` is when the suspension of its maker ends, while one runs that does end. */
export async function heldMoney(now: Date) {
  const rows = await prisma().moneyHold.findMany({ where: { state: "held" }, orderBy: [{ at: "asc" }, { id: "asc" }],
    select: { id: true, studioUserId: true, period: true, cents: true, says: true, byId: true, at: true, game: { select: { name: true } }, parts: { select: { userId: true } }, studio: { select: { holds: { where: heldAt(now), select: { until: true } } } } } });
  return rows.map(({ game, parts, studio: { holds }, ...row }) => {
    const ends = holds.map(({ until }) => until?.getTime() ?? Infinity), last = Math.max(...ends);
    return { ...row, game: game?.name ?? null, people: parts.map(({ userId }) => userId), until: ends.length && last < Infinity ? new Date(last) : null };
  });
}
