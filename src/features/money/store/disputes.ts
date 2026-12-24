import { prisma } from "../../../lib/server/db.ts";
import type { MoneyDispute, MoneyDisputeState, MoneyIn } from "../../../lib/server/generated/prisma/client.ts";
import { endLostDays } from "../../membership/membership.ts";
import { monthOf, toMonth, type Month } from "../calendar.ts";
import type { Down, ProviderDispute } from "../ports.ts";
import { notSettled } from "./fixes.ts";
import { countEach, giveBack, isGone, partsBack, takenFrom, type Counted, type MoneyDay } from "./incoming.ts";
import { inLedger, monthFor, openMonth, postEntry, type LedgerLine, type LedgerTx } from "./ledger.ts";
import type { OddMoney } from "./odd.ts";

// Payments someone asked their card company to take back. Only the provider's word that one is won or lost moves the money again,
// and it can turn as often as the card companies like. What Ruken answers is written here, and moves nothing.

/** Where a dispute goes from what we wrote, by what the provider says now. Anything that isn't here changes nothing. */
const NEXT: Record<MoneyDisputeState, Partial<Record<ProviderDispute["state"], MoneyDisputeState>>> = {
  open: { answered: "answered", won: "won", lost: "lost" },
  answered: { won: "won", lost: "lost" },
  won: { lost: "lost" },
  lost: { won: "won" },
};

/** Holds one dispute until the transaction ends, so an answer and the daily job take turns. After the ledger's lock, never before it. */
async function holdDispute(tx: LedgerTx, id: string) {
  await tx.$queryRaw`SELECT "id" FROM "MoneyDispute" WHERE "id" = ${id} FOR UPDATE`;
  return tx.moneyDispute.findUnique({ where: { id } });
}

/** Two people agreed to give the money back. */
export const isGivenBack = ({ state, answer }: Pick<MoneyDispute, "state" | "answer">) => state === "answered" && answer === "give_back";

const LOOK_BACK_MS = 90 * 864e5;
/** From when to ask: 90 days, and further back while an older one isn't decided. */
export async function disputesSince(now: Date) {
  const first = await prisma().moneyDispute.findFirst({ where: { state: { in: ["open", "answered"] } }, orderBy: { openedAt: "asc" }, select: { openedAt: true } });
  return new Date(Math.min(now.getTime() - LOOK_BACK_MS, first?.openedAt.getTime() ?? Infinity));
}

/** The provider couldn't say which disputes there are. Each has a date to answer by, so the run shows as failed, as it does for one that can't be read. */
export class NoDisputes extends Error {
  override readonly name = "NoDisputes";
}

/** Posts every dispute that is new or was decided, ends the memberships that were paid for with a lost one, and asks again about one to give back. */
export async function postDisputes(day: MoneyDay): Promise<Counted> {
  const listed = await day.takings.disputes(await disputesSince(day.now)).catch((): Down => ({ down: true }));
  const known = Array.isArray(listed), rows = known ? listed : [];
  const readable = rows.flatMap(row => "unread" in row ? [] : [row]), unread = rows.length - readable.length;
  const posted = await countEach(day, readable, dispute => postDispute(dispute, day.now));
  // Also what an earlier run stopped before.
  const ended = await countEach(day, await lostDays(day.now), async ({ id, charges }) => {
    await endLostDays(id, charges, day.now);
    return "already";
  });
  // The yes to these is kept, and the provider still waits: the call never got there, or its answer was lost. It comes after all that is
  // posted, so a provider that doesn't answer holds up nothing else, and what it says now changes nothing.
  const told = await countEach(day, await stillToGive(readable), async ({ id }) => {
    await day.takings.answer(id, { giveBack: true });
    return "waits";
  });
  if (!known) throw new NoDisputes();
  const all = (of: "waiting" | "failed" | "left") => posted[of] + ended[of] + told[of];
  return { ...posted, waiting: all("waiting"), failed: all("failed") + unread, left: all("left") };
}

/** Those the provider shows as open though two people agreed to give the money back. */
const stillToGive = async (listed: readonly ProviderDispute[]) => (await prisma().moneyDispute.findMany({
  where: { providerDisputeId: { in: listed.filter(({ state }) => state === "open").map(({ id }) => id) }, state: "answered", answer: "give_back" },
  orderBy: { respondBy: "asc" }, select: { providerDisputeId: true },
})).map(({ providerDisputeId: id }) => ({ id }));

/**
 * Everyone with a lost dispute on days that aren't over, and all of their payments that were lost. Someone who paid again since their last
 * loss, and still has that payment, isn't one of them: they joined again, and a renewal that fails leaves them its 7 days as it does anyone.
 */
const lostDays = (now: Date) => prisma().$queryRaw<{ id: string; charges: string[] }[]>`
  SELECT c."userId" AS "id", array_agg(DISTINCT c."id") AS "charges"
  FROM "MoneyDispute" d JOIN "MoneyIn" m ON m."id" = d."moneyInId" JOIN "MembershipCharge" c ON c."id" = m."sourceId"
  WHERE d."state" = 'lost' AND m."kind" = 'membership' AND c."periodEnd" > ${now} GROUP BY c."userId"
  HAVING bool_or(NOT EXISTS (SELECT 1 FROM "MembershipCharge" l WHERE l."userId" = c."userId" AND l."paidAt" > d."endedAt"
    AND NOT EXISTS (SELECT 1 FROM "MembershipRefund" r WHERE r."chargeId" = l."id"))) ORDER BY c."userId"`;

/** Whether a payment that isn't in the books will be. Not one that no sale and no charge has, and not one that a fix settled, which is never posted. */
async function isComing(providerPaymentId: string) {
  const one = { where: { providerPaymentId }, select: { id: true } } as const, db = prisma();
  const source = await db.extraPurchase.findUnique(one) ?? await db.membershipCharge.findUnique(one);
  return !!source && (await notSettled([source])).length > 0;
}

/** Those of the provider's whose payment isn't in the books yet, and will be. They have no row until then, so nobody can answer them here. */
export async function notInBooks(listed: readonly ProviderDispute[]): Promise<ProviderDispute[]> {
  if (!listed.length) return [];
  const paid = await prisma().moneyIn.findMany({ where: { paymentId: { in: listed.map(({ paymentId }) => paymentId) } }, select: { paymentId: true } }), known = new Set(paid.map(({ paymentId }) => paymentId));
  const coming = await Promise.all(listed.map(async ({ paymentId }) => !known.has(paymentId) && await isComing(paymentId)));
  return listed.filter((_, at) => coming[at]);
}

/** Those of the provider's that `postDispute()` leaves alone, with those a fix settled. It writes nothing. */
export async function oddDisputes(listed: readonly ProviderDispute[]): Promise<OddMoney[]> {
  if (!listed.length) return [];
  const db = prisma(), coming = new Set((await notInBooks(listed)).map(({ id }) => id));
  const paid = new Map((await db.moneyIn.findMany({ where: { paymentId: { in: listed.map(({ paymentId }) => paymentId) } }, select: { id: true, paymentId: true, cents: true } })).map(one => [one.paymentId, one]));
  const ours = new Map((await db.moneyDispute.findMany({ where: { providerDisputeId: { in: listed.map(({ id }) => id) } }, select: { providerDisputeId: true, moneyInId: true } })).map(one => [one.providerDisputeId, one.moneyInId]));
  return listed.flatMap(({ id, paymentId, cents }) => {
    const payment = paid.get(paymentId);
    const why: OddMoney["why"] | null = !payment ? coming.has(id) ? null : "payment" : payment.cents !== cents ? "amount" : (ours.get(id) ?? payment.id) !== payment.id ? "clash" : null;
    return why ? [{ id, what: "dispute", why, cents, number: id }] : [];
  });
}

async function postDispute(theirs: ProviderDispute, now: Date) {
  const paid = await prisma().moneyIn.findUnique({ where: { paymentId: theirs.paymentId } });
  if (!paid) return await isComing(theirs.paymentId) ? "waits" : "payment";
  if (paid.cents !== theirs.cents) return "amount";
  return inLedger(tx => moveDispute(tx, theirs, paid, now));
}

async function moveDispute(tx: LedgerTx, theirs: ProviderDispute, paid: MoneyIn, now: Date) {
  const known = await tx.moneyDispute.findUnique({ where: { providerDisputeId: theirs.id }, select: { id: true } });
  const ours = known && await holdDispute(tx, known.id) || await openDispute(tx, theirs, paid, now);
  if (ours.moneyInId !== paid.id) return "clash";
  const state = NEXT[ours.state][theirs.state], key = `dispute:${ours.id}` as const;
  // The first fee the provider names is the one that is posted, also when it names it after the last move. The row can't change then, so
  // the books say which it was. Another one later is for two people to put right.
  const posted = await tx.journalLine.findFirst({ where: { entry: { idempotencyKey: `${key}:fee` }, account: "platform:costs" }, select: { amount: true } });
  const feeCents = posted ? Number(posted.amount) : theirs.feeCents, names = !posted && feeCents > 0;
  if (!state && !names) return known ? "already" : "posted";

  const entry = { period: await openMonth(tx, monthOf(now.getTime())), kind: "chargeback", gameId: paid.gameId } as const;
  if (names) await postFee(tx, { ...entry, key, feeCents });
  if (!state) return "posted";
  const cents = BigInt(paid.cents), at = { period: entry.period, now };
  // Each move that changes who bears the money is a turn. The first win changes nobody's part.
  const turn = ours.turn + (state === "lost" || ours.state === "lost" ? 1 : 0);
  if (state === "lost") {
    const from = await takeParts(tx, paid, ours, at);
    await postEntry(tx, { ...entry, key: `${key}:lost:${turn}`, lines: [...from, [ours.state === "won" ? "coinflow:held" : "bank:disputed", -cents]] });
  } else if (ours.state === "lost") {
    const back = await returnParts(tx, paid, ours, at);
    await postEntry(tx, { ...entry, key: `${key}:reversed:${turn}`, lines: [["coinflow:held", cents], ...back] });
  } else if (state === "won") {
    await postEntry(tx, { ...entry, key: `${key}:won`, lines: [["coinflow:held", cents], ["bank:disputed", -cents]] });
  }
  await tx.moneyDispute.update({ where: { id: ours.id }, data: { state, turn, feeCents, ...(state !== "answered" && { endedAt: now }) } });
  return "posted";
}

/** Writes a new one down. Its money is gone from the day it was opened, whatever becomes of it. */
async function openDispute(tx: LedgerTx, { id, cents, feeCents, reason, openedAt: said, respondBy }: ProviderDispute, paid: MoneyIn, now: Date) {
  // Never later than now, whatever the provider's clock says: it would open a month that hasn't begun.
  const openedAt = said > now ? now : said;
  const ours = await tx.moneyDispute.create({ data: { providerDisputeId: id, moneyInId: paid.id, cents, feeCents, reason, openedAt, respondBy } });
  // Never before its payment, whatever the provider says: a month older than the first payment would stop the daily job.
  const entry = { period: await openMonth(tx, monthOf(Math.max(openedAt.getTime(), paid.at.getTime()))), kind: "chargeback", gameId: paid.gameId } as const, key = `dispute:${ours.id}` as const;
  await postEntry(tx, { ...entry, key: `${key}:opened`, lines: [["bank:disputed", BigInt(cents)], ["coinflow:held", -BigInt(cents)]] });
  await postFee(tx, { ...entry, key, feeCents });
  return ours;
}

const postFee = (tx: LedgerTx, { key, feeCents, ...entry }: Omit<Parameters<typeof postEntry>[1], "lines"> & { feeCents: number }) =>
  postEntry(tx, { ...entry, key: `${key}:fee`, lines: [["platform:costs", BigInt(feeCents)], ["coinflow:held", -BigInt(feeCents)]] });

type When = { period: Month; now: Date };
const lastBack = (tx: LedgerTx, paid: Pick<MoneyIn, "id">) => tx.moneyBack.findFirst({ where: { moneyInId: paid.id }, orderBy: { turn: "desc" } });

const rukenAlone = (paid: Pick<MoneyIn, "cents">): LedgerLine[] => [["platform:costs", BigInt(paid.cents)]];
/** Where the price of a lost payment comes from. Everyone gives their part back once, so a payment that was given back already is Ruken's alone. */
async function takeParts(tx: LedgerTx, paid: MoneyIn, { id }: MoneyDispute, { period, now }: When): Promise<LedgerLine[]> {
  const last = await lastBack(tx, paid);
  if (last && last.kind !== "reversed") return rukenAlone(paid);
  const loss = { kind: "dispute", id, at: now, period, turn: (last?.turn ?? 0) + 1, now } as const;
  return paid.kind === "extra" ? takeSale(tx, paid, loss) : giveBack(tx, paid, loss);
}

/** The same as `partsBack()` for an extra. Only a dispute gives one back, so there is no refund like it. */
async function saleParts(tx: LedgerTx, paid: MoneyIn, period: string, now: Date) {
  const { taxCents, rukenCents, makerUserId } = paid, makersCents = makerUserId ? await takenFrom(tx, makerUserId, paid.makersCents, now) : 0;
  const lostCents = paid.cents - taxCents - rukenCents - makersCents;
  const lines: LedgerLine[] = [["tax:owed", BigInt(taxCents)], [`studios:${period}`, BigInt(makersCents)], ["platform:revenue:extras", BigInt(rukenCents)], ["platform:costs", BigInt(lostCents)]];
  return { makerUserId, parts: { taxCents, makersCents, fanCents: 0, rukenCents, lostCents }, lines };
}
/** The same as `giveBack()` for an extra. */
async function takeSale(tx: LedgerTx, paid: MoneyIn, { kind, id, at, period, turn, now }: Parameters<typeof giveBack>[2] & { kind: "dispute" }): Promise<LedgerLine[]> {
  const { makerUserId, parts, lines } = await saleParts(tx, paid, period, now);
  const back = await tx.moneyBack.create({ data: { moneyInId: paid.id, turn, kind, refId: id, period, cents: paid.cents, ...parts, at }, select: { id: true } });
  if (makerUserId && parts.makersCents) await tx.studioLine.create({ data: { makerUserId, period, kind, refId: back.id, cents: -parts.makersCents, gameId: paid.gameId, at } });
  return lines;
}

/** Where the price of a dispute comes from: each place it is taken from, the month that is written in, and whose studio's line it is on. `again`: the payment was given back before, so Ruken alone pays. */
export interface Loss { month: Month; lines: LedgerLine[]; makerUserId: string | null; again: boolean }
/** What losing it now would take, by the same sums as a loss. It writes nothing, so a page can say it before anybody agrees. The month can be another one by the day the bank decides. */
export async function lossNow(id: string, now: Date, db: LedgerTx = prisma()): Promise<Loss | null> {
  const paid = (await db.moneyDispute.findUnique({ where: { id }, select: { moneyIn: true } }))?.moneyIn;
  if (!paid) return null;
  const month = await monthFor(db, monthOf(now.getTime())), last = await lastBack(db, paid);
  if (last && last.kind !== "reversed") return { month, lines: rukenAlone(paid), makerUserId: null, again: true };
  const { lines, makerUserId } = await (paid.kind === "extra" ? saleParts : partsBack)(db, paid, month, now);
  return { month, lines, makerUserId, again: false };
}
/** What losing it did take, read back from its own entry, or null for one that isn't lost. */
export async function lossOf(id: string, db: LedgerTx = prisma()): Promise<Loss | null> {
  const dispute = await db.moneyDispute.findUnique({ where: { id }, select: { state: true, turn: true, moneyInId: true } });
  if (dispute?.state !== "lost") return null;
  const entry = await db.journalEntry.findUnique({ where: { idempotencyKey: `dispute:${id}:lost:${dispute.turn}` }, select: { period: true, lines: { where: { account: { notIn: ["bank:disputed", "coinflow:held"] } }, select: { account: true, amount: true } } } });
  // The payment's own list goes on after a loss, so this loss is the last of its own there.
  const back = await db.moneyBack.findFirst({ where: { moneyInId: dispute.moneyInId, kind: "dispute", refId: id }, orderBy: { turn: "desc" }, select: { id: true, turn: true } });
  const taken = !!back && !await db.moneyBack.count({ where: { moneyInId: dispute.moneyInId, kind: "reversed", refId: id, turn: { gt: back.turn } } });
  const line = taken ? await db.studioLine.findFirst({ where: { kind: { in: ["dispute", "fan_back"] }, refId: back.id }, select: { makerUserId: true } }) : null;
  return entry && { month: toMonth(entry.period), lines: entry.lines.map(({ account, amount }) => [account as LedgerLine[0], amount]), makerUserId: line?.makerUserId ?? null, again: !taken };
}

/**
 * Where the price goes when a loss is turned round: back to each place this loss took it from, in the month that is open now. All of
 * it is Ruken's when Ruken alone paid for the loss, or when the payment was refunded since, because then makers gave it back rightly.
 */
async function returnParts(tx: LedgerTx, paid: MoneyIn, { id, turn }: MoneyDispute, { period, now }: When): Promise<LedgerLine[]> {
  const last = await lastBack(tx, paid);
  if (last?.kind !== "dispute" || last.refId !== id || await isRefunded(tx, paid)) return [["platform:costs", -BigInt(paid.cents)]];

  const line = await tx.studioLine.findFirst({ where: { kind: { in: ["dispute", "fan_back"] }, refId: last.id }, select: { makerUserId: true, cents: true, gameId: true } });
  // Nobody is left to pay once a maker is gone, so their part is Ruken's, as a sale's would be.
  const gone = !!line && await isGone(tx, line.makerUserId), kept = gone ? -line.cents : 0, ofFan = last.fanCents > 0;
  const back = await tx.moneyBack.create({ data: {
    moneyInId: paid.id, turn: last.turn + 1, kind: "reversed", refId: id, period, cents: last.cents, taxCents: last.taxCents, rukenCents: last.rukenCents,
    makersCents: last.makersCents - (ofFan ? 0 : kept), fanCents: last.fanCents - (ofFan ? kept : 0), lostCents: last.lostCents + kept, at: now,
  }, select: { id: true } });
  if (line && !gone) await tx.studioLine.create({ data: { makerUserId: line.makerUserId, period, kind: "dispute_back", refId: back.id, cents: -line.cents, gameId: line.gameId, at: now } });

  const taken = await tx.journalLine.findMany({ where: { entry: { idempotencyKey: `dispute:${id}:lost:${turn}` }, account: { notIn: ["bank:disputed", "coinflow:held"] } }, select: { account: true, amount: true } });
  const placeNow = (account: string): LedgerLine[0] => account.startsWith("studios:") ? gone ? "platform:costs" : `studios:${period}`
    : account.startsWith("pool:premium:") ? `pool:premium:${period}` : account as LedgerLine[0];
  return taken.map(({ account, amount }) => [placeNow(account), -amount]);
}

/** Whether a refund of this payment is in the books. */
async function isRefunded(tx: LedgerTx, { kind, sourceId }: MoneyIn) {
  const refund = kind === "membership" ? await tx.membershipRefund.findUnique({ where: { chargeId: sourceId }, select: { id: true } }) : null;
  return !!refund && await tx.journalEntry.count({ where: { idempotencyKey: `refund:${refund.id}` } }) > 0;
}

/** A dispute as an answer needs it. */
export const disputeWith = (id: string) => prisma().moneyDispute.findUnique({ where: { id }, select: { providerDisputeId: true, state: true, answer: true } });

/** Writes down that Ruken fights it, once the provider has said that it has the answer. False for one that moved on meanwhile, which stays as it is. `also` is kept with it, or neither is. */
export const keepFight = (id: string, at: Date, also?: (tx: LedgerTx) => Promise<void>) => prisma().$transaction(async tx => {
  const { count } = await tx.moneyDispute.updateMany({ where: { id, state: "open" }, data: { state: "answered", answer: "fight", answeredAt: at } });
  if (count) await also?.(tx);
  return count > 0;
});

/** It was answered, or it has ended, so nobody can agree to give it back any more. */
export class DisputeOver extends Error {
  override readonly name = "DisputeOver";
}
/** Holds a dispute that can still be given back, and throws `DisputeOver` when it can't. For the one who asks. */
export async function canGiveBack(tx: LedgerTx, id: string) {
  if ((await holdDispute(tx, id))?.state !== "open") throw new DisputeOver();
}
/**
 * Writes down that two people give it back. It belongs in the transaction of the second yes, with both codes, so all of that is
 * kept or none. It asks the provider for nothing: `giveDisputeBack()` does, after that transaction, and finds nothing if it wasn't kept.
 */
export async function agreeToGiveBack(tx: LedgerTx, id: string, at: Date) {
  await canGiveBack(tx, id);
  await tx.moneyDispute.update({ where: { id }, data: { state: "answered", answer: "give_back", answeredAt: at } });
}
