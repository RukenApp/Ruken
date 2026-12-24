import { prisma } from "../../../lib/server/db.ts";
import type { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import { heldAt } from "../../accounts/accounts.ts";
import { monthOf, type Month } from "../calendar.ts";
import { broughtTo, holdParts, reasonHeld, stillOwed, tickedCents, type HoldReason, type OwedLine } from "../holds.ts";
import { CUSTODIAN, goneOf } from "./incoming.ts";
import { monthFor, openMonth, postEntry, type LedgerLine, type LedgerTx } from "./ledger.ts";
import { poolOf } from "./months.ts";
import { namedIn, readStatement } from "./statements.ts";

// Money that isn't paid while a person looks. Holding takes it out of what each maker is owed into an account of its own. It goes back to
// them, or to the pool of the month that is open, and only once. A payout reads nothing of this: what is held isn't owed.

/** The asks to end a hold: to pay it after all, or to give it to the makers' pool. Both are about the hold, and one hold has only one of them at a time. */
export const HOLD_ASKS = { pay: "money_hold_paid", fake: "money_hold_fake" } as const;
export type HoldEnd = keyof typeof HOLD_ASKS;

const ofMonth = (month: string, studio: string, creator = false) => `${month}:${studio}${creator ? ":creator" : ""}`;

/** What each of these people is still owed of each studio's month. */
async function owedBy(tx: LedgerTx, people: readonly string[]) {
  const accounts = new Map(people.map(userId => [`maker:${userId}:payable`, userId]));
  const rows = await tx.journalLine.findMany({ where: { account: { in: [...accounts.keys()] } }, orderBy: [{ entry: { createdAt: "asc" } }, { entryId: "asc" }], select: { account: true, amount: true, entry: { select: { idempotencyKey: true } } } });
  const held = await tx.moneyHold.findMany({ where: { parts: { some: { userId: { in: [...people] } } } },
    select: { id: true, period: true, studioUserId: true, creator: { select: { studioUserId: true } } } });
  const holds = new Map(held.map(({ id, period, studioUserId, creator }) => [id, ofMonth(period, creator?.studioUserId ?? studioUserId, !!creator)]));
  /** A hold comes off the month it is of, and goes back to it. What is of no month is only in the sum. */
  function lineOf(key: string, amount: bigint): OwedLine {
    const [kind, id = "", studio = ""] = key.split(":"), cents = -amount;
    if (kind === "payout") return { payout: id, cents };
    return { of: kind === "release" || kind === "creators" ? ofMonth(id, studio, kind === "creators") : holds.get(id) ?? "", cents };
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

/** What the game kept. A later deal has no bearing on the cents already paid to creators. */
async function keptByGame(tx: LedgerTx, month: Month, studios: string[]) {
  const rows = await tx.statement.findMany({ where: { period: month, makerUserId: { in: [...new Set(studios)] } }, select: { document: true, totalsHash: true } });
  const paid = new Map(rows.flatMap(row => readStatement(row).lines.flatMap(line => line.creators?.games.map(game => [game.gameId, BigInt(game.cents)] as const) ?? [])));
  return (game: string, gross: bigint) => {
    const left = gross - (paid.get(game) ?? 0n);
    return left > 0n ? left : 0n;
  };
}

/**
 * One game's share of a month, and what of it no other hold covers. `accounts` finds all who played it, the ones who brought the most first, with what other
 * holds cover of theirs, or null when the shares don't come out the same any more. A hold that was let go doesn't count. Null when that studio had no share for it that month.
 */
export async function gameMonth(tx: LedgerTx, studio: string, month: Month, gameId: string) {
  const rows = await tx.poolShare.findMany({ where: { period: month, kind: "play" }, select: { gameId: true, makerUserId: true, seconds: true, weight: true, amountCents: true } });
  const kept = rows.map(row => ({ gameId: row.gameId!, seconds: row.seconds ?? 0, weight: row.weight, cents: row.amountCents }));
  const at = rows.findIndex(row => row.gameId === gameId && row.makerUserId === studio), game = kept[at];
  if (!game) return null;
  const taken = { studioUserId: studio, creator: null, period: month, gameId, state: { in: ["held", "fake"] } } satisfies Prisma.MoneyHoldWhereInput;
  const { _sum: { cents } } = await tx.moneyHoldCover.aggregate({ where: { hold: taken }, _sum: { cents: true } });
  const net = (await keptByGame(tx, month, [studio]))(gameId, game.cents), left = net - BigInt(cents ?? 0);
  return { ...game, cents: net, left: left > 0n ? left : 0n, accounts: async () => {
    const all = broughtTo(await poolOf(tx, month), gameId, kept);
    const held = new Map((await tx.moneyHoldAccount.groupBy({ by: ["userId"], where: { hold: taken }, _sum: { cents: true } })).map(({ userId, _sum }) => [userId, _sum.cents]));
    return all && all.map(one => ({ ...one, held: held.get(one.userId) ?? null }));
  } };
}

/** A whole studio's month, one game's share of it, or the part of that share some accounts brought. */
export interface ToHold {
  studio: string; month: Month; game: string | null; people: readonly string[] | null;
  /** What `people` has for an account, when that isn't its id. */
  keyOf?: (userId: string) => string;
  /** What its maker and everyone who shares it read. */
  says: HoldReason;
  /** What the page said is still owed of that month. The same press twice finds less, so it holds nothing twice. */
  owed: number;
}
/**
 * `not-final`: its month isn't final, or that studio or game had nothing in it. `differs`: nobody can say any more what each account brought. `moved`: something was held, paid
 * or let go since the page was read. `on-way` and `sent`: the money left already. `held`: another hold has all of it. `empty`: the game or these accounts brought nothing.
 * `nothing`: nobody is owed any of it.
 */
export type HoldProblem = "not-final" | "differs" | "moved" | "on-way" | "sent" | "held" | "empty" | "nothing";

/**
 * Holds it, under the ledger's lock. Money that was sent is never asked back, so it can take less than what it covers. Whoever has no part in it isn't named.
 * It keeps what it covers, with the accounts that were ticked and what each brought. What a hold covers no other one takes again, also when some of it was sent already.
 */
export async function holdMoney(tx: LedgerTx, { studio, month, game, people, keyOf = id => id, says, owed }: ToHold, byId: string, now: Date): Promise<{ id: string; cents: number } | HoldProblem> {
  const found = await studioMonth(tx, studio, month);
  if (!found) return "not-final";
  if (found.owed !== owed) return "moved";
  let cents = BigInt(found.cents), ticked: ReturnType<typeof tickedCents> | undefined, hours = new Map<string, number>();
  if (game !== null) {
    const share = await gameMonth(tx, studio, month, game);
    if (!share) return "not-final";
    if (!share.cents) return "empty";
    cents = share.left;
    if (people) {
      const accounts = await share.accounts();
      if (!accounts) return "differs";
      const picked = accounts.filter(({ userId }) => people.includes(keyOf(userId)));
      if (picked.length !== new Set(people).size) return "moved";
      ticked = tickedCents(picked, share);
      hours = new Map(picked.map(({ userId, seconds }) => [userId, seconds]));
      if (!ticked.fresh) return "held";
      if (!ticked.cents) return "empty";
      if (ticked.cents < cents) cents = ticked.cents;
    }
    if (!cents) return "held";
  }
  const parts = holdParts(cents, found.sharers).map((part, at) => ({ userId: found.sharers[at]!.userId, cents: Number(part) })).filter(part => part.cents), all = parts.reduce((sum, part) => sum + part.cents, 0);
  if (!all) {
    if (found.owed) return "nothing";
    if (!found.paidBy.length) return await tx.moneyHold.count({ where: { studioUserId: studio, creator: null, period: month, state: { in: ["held", "fake"] } } }) ? "held" : "nothing";
    return await tx.payout.count({ where: { id: { in: found.paidBy }, state: { in: ["sending", "sent"] } } }) ? "on-way" : "sent";
  }
  const { id } = await tx.moneyHold.create({ data: { studioUserId: studio, period: month, gameId: game, cents: all, says, byId, at: now, parts: { create: parts }, cover: { create: { cents: Number(cents) } },
    accounts: { create: [...ticked?.partsOf(cents) ?? []].map(([userId, cents]) => ({ userId, cents: Number(cents), seconds: hours.get(userId)! })) } }, select: { id: true } });
  await postEntry(tx, { key: `hold:${id}`, period: await openMonth(tx, monthOf(now.getTime())), kind: "correction",
    lines: [...parts.map((part): LedgerLine => [`maker:${part.userId}:payable`, BigInt(part.cents)]), [`held:${id}`, -BigInt(all)]] });
  return { id, cents: all };
}

const centsOf = (parts: readonly { cents: number }[]) => parts.reduce((all, { cents }) => all + cents, 0);

type HoldOf = { studioUserId: string; period: string; parts: readonly { userId: string }[] };
/**
 * Whose money these holds are: the studio's, and everyone's on that month's statement. A hold takes only from those who are still owed, so someone who was paid already
 * has no part in it, and nor has anyone else in the rest that stays held for an account that is gone. It is their own money all the same.
 */
async function whoseHolds(tx: LedgerTx, holds: readonly HoldOf[]) {
  const months = [...new Map(holds.map(({ studioUserId: makerUserId, period }) => [ofMonth(period, makerUserId), { makerUserId, period }])).values()];
  const rows = months.length ? await tx.statement.findMany({ where: { OR: months }, select: { makerUserId: true, period: true, document: true } }) : [];
  const named = new Map(rows.map(({ makerUserId, period, document }) => [ofMonth(period, makerUserId), namedIn(document)]));
  return ({ studioUserId, period, parts }: HoldOf) => [...new Set([studioUserId, ...named.get(ofMonth(period, studioUserId)) ?? [], ...parts.map(({ userId }) => userId)])];
}

/** A hold that isn't over, with what ending it moves now. Paying it moves what is of everyone who is still there, and what is of an account that is gone `stays`. The pool takes all of it. */
async function endOf(tx: LedgerTx, id: string, end: HoldEnd) {
  const hold = await tx.moneyHold.findUnique({ where: { id }, include: { parts: { select: { userId: true, cents: true } }, cover: { select: { cents: true } }, accounts: { select: { userId: true, cents: true, seconds: true } } } });
  if (hold?.state !== "held") return null;
  const gone = end === "pay" ? await goneOf(tx, hold.parts.map(({ userId }) => userId)) : [];
  const goes = hold.parts.filter(({ userId }) => !gone.includes(userId)), stays = hold.parts.filter(({ userId }) => gone.includes(userId));
  return { hold, goes, stays, cents: centsOf(goes) };
}

/**
 * How much ending a hold would move and whose money it is, for someone who asks for it, or why nobody can ask that now: it ended, somebody asked already, or
 * everyone it would go to is gone. Under the ledger's lock, so of two who ask for different ends at once only the first does.
 */
export async function holdToEnd(tx: LedgerTx, id: string, end: HoldEnd): Promise<{ cents: number; people: string[] } | "over" | "asked" | "gone"> {
  const ends = await endOf(tx, id, end);
  if (!ends) return "over";
  if (await tx.staffAsk.count({ where: { kind: { in: Object.values(HOLD_ASKS) }, subjectKind: "hold", subjectId: id, answer: null } })) return "asked";
  return ends.goes.length ? { cents: ends.cents, people: (await whoseHolds(tx, [ends.hold]))(ends.hold) } : "gone";
}

/** It ended already, or it would move another amount than two people agreed to, because someone closed their account since. Nothing of the press is kept. */
export class HoldOver extends Error {
  override readonly name = "HoldOver";
}
/** It can't be paid, because nobody it was taken from has an account any more. Nothing of the press is kept, and the money stays held. */
export class HoldGone extends Error {
  override readonly name = "HoldGone";
}
/**
 * Ends a hold two people agreed about, in the transaction of the second yes and under the ledger's lock. `cents` is what they agreed to move. Each gets back what was
 * theirs, or the open month's pool gets all of it. The part of someone whose account is gone stays held, as a hold of its own. It covers the same plays, so nobody holds those twice.
 */
export async function endHold(tx: LedgerTx, id: string, end: HoldEnd, agreed: { askId: string; cents: number }, now: Date): Promise<void> {
  const ends = await endOf(tx, id, end);
  if (!ends) throw new HoldOver();
  const { hold: { studioUserId, period: month, gameId, says, byId, at, cents: all, cover, accounts }, goes, stays, cents } = ends;
  if (!goes.length) throw new HoldGone();
  if (cents !== agreed.cents) throw new HoldOver();
  const period = await openMonth(tx, monthOf(now.getTime())), state = end === "pay" ? "paid" : "fake", left = all - cents;
  await tx.moneyHold.update({ where: { id }, data: { state, askId: agreed.askId, endedAt: now } });
  const rest = left ? await tx.moneyHold.create({ data: { studioUserId, period: month, gameId, says, byId, at, cents: left,
    parts: { create: stays }, cover: { create: { cents: cover?.cents ?? all, restOfId: id } }, accounts: { create: accounts } }, select: { id: true } }) : null;
  await postEntry(tx, { key: `hold:${id}:${state}`, period, kind: "correction", lines: [[`held:${id}`, BigInt(all)],
    ...end === "pay" ? goes.map(({ userId, cents }): LedgerLine => [`maker:${userId}:payable`, -BigInt(cents)]) : [[`pool:premium:${period}`, -BigInt(all)] as const],
    ...rest ? [[`held:${rest.id}`, -BigInt(left)] as const] : []] });
}

/** The month whose pool money from fake plays goes to. */
export const holdsGo = (now: Date): Promise<Month> => monthFor(prisma(), monthOf(now.getTime()));

/** What the record says of these holds, ended or not: whose studio it was, how much, and how many accounts brought it. `people` is everyone whose money it was. */
export async function holdsNamed(ids: string[]) {
  const rows = ids.length ? await prisma().moneyHold.findMany({ where: { id: { in: ids } }, select: { id: true, studioUserId: true, period: true, cents: true, parts: { select: { userId: true } }, _count: { select: { accounts: true } } } }) : [];
  const whose = await whoseHolds(prisma(), rows);
  return rows.map(row => ({ id: row.id, studioUserId: row.studioUserId, cents: row.cents, accounts: row._count.accounts, people: whose(row) }));
}

/**
 * What is held now, the oldest first. `until` is when the suspension of its maker ends, while one runs that does end. `stays` is what of it is of accounts that are gone, so
 * paying it leaves that held. `people` is everyone whose money it is, also who has no part in the hold. `accounts` says when each account that was ticked was made, its hours and what it brought, the most first. It says no name or id. `heldAs` is the hold that
 * staff wrote a note for: its own id, or that of the hold it is the rest of.
 */
export async function heldMoney(now: Date) {
  const rows = await prisma().moneyHold.findMany({ where: { state: "held" }, orderBy: [{ at: "asc" }, { id: "asc" }],
    select: { id: true, studioUserId: true, period: true, gameId: true, cents: true, says: true, byId: true, at: true, game: { select: { name: true } }, parts: { select: { userId: true, cents: true, user: { select: { status: true } } } },
      accounts: { orderBy: [{ cents: "desc" }, { userId: "asc" }], select: { cents: true, seconds: true, user: { select: { createdAt: true } } } }, cover: { select: { restOfId: true } }, studio: { select: { makerPage: { select: { handle: true } }, holds: { where: heldAt(now), select: { until: true } } } } } });
  const whose = await whoseHolds(prisma(), rows);
  return rows.map(({ game, parts, accounts, cover, says, studio: { makerPage, holds }, ...row }) => {
    const ends = holds.map(({ until }) => until?.getTime() ?? Infinity), last = Math.max(...ends);
    return { ...row, says: reasonHeld(says), game: game?.name ?? null, handle: makerPage?.handle ?? null, people: whose({ ...row, parts }), stays: centsOf(parts.filter(({ userId, user }) => userId === CUSTODIAN || user.status === "deleted")),
      heldAs: cover?.restOfId ?? row.id, accounts: accounts.map(({ cents, seconds, user }) => ({ made: user.createdAt, seconds, cents })), until: ends.length && last < Infinity ? new Date(last) : null };
  });
}

/** The same for a page that only looks, so it waits for nobody's turn. The press that holds reads it again. */
export const studioNow = (studio: string, month: Month) => studioMonth(prisma(), studio, month);

/** Who has the page at this address. */
export const studioAt = async (handle: string) => (await prisma().makerPage.findUnique({ where: { handle }, select: { userId: true } }))?.userId ?? null;

/** What games got of a final month's pool, the most first: every studio's, one studio's, or one game. */
export async function gameShares(month: Month, { studio, game, most }: { studio?: string; game?: string; most: number }) {
  const rows = await prisma().poolShare.findMany({ where: { period: month, kind: "play", makerUserId: studio, gameId: game, amountCents: { gt: 0 } }, orderBy: [{ amountCents: "desc" }, { gameId: "asc" }], take: most,
    select: { gameId: true, makerUserId: true, amountCents: true, game: { select: { name: true } } } });
  const kept = await keptByGame(prisma(), month, rows.map(row => row.makerUserId));
  return rows.map(({ gameId, makerUserId, amountCents, game }) => ({ id: gameId!, name: game?.name ?? null, studio: makerUserId, cents: Number(kept(gameId!, amountCents)) }));
}

/** The accounts behind a game's share, up to `most` of them, the ones who brought the most first: when each was made, and whether it is gone. `accounts` is null when nobody can say any more what each brought. */
export async function playsBehind(studio: string, month: Month, gameId: string, most: number) {
  const db = prisma(), share = await gameMonth(db, studio, month, gameId);
  if (!share) return null;
  const { cents, weight, left } = share, all = await share.accounts(), shown = all?.slice(0, most) ?? [];
  const rows = new Map((await db.user.findMany({ where: { id: { in: shown.map(({ userId }) => userId) } }, select: { id: true, createdAt: true, status: true } })).map(({ id, createdAt, status }) => [id, { made: createdAt, gone: status === "deleted" }]));
  return { cents, weight, left, more: (all?.length ?? 0) > most, accounts: all && shown.map(one => ({ ...one, ...rows.get(one.userId)! })) };
}

/** Whose account has this key among those behind a game's share, or null when none does. */
export async function playerWith(key: string, keyOf: (userId: string) => string, studio: string, month: Month, gameId: string) {
  const accounts = await (await gameMonth(prisma(), studio, month, gameId))?.accounts();
  return accounts?.find(({ userId }) => keyOf(userId) === key)?.userId ?? null;
}
