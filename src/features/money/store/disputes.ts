import { prisma } from "../../../lib/server/db.ts";
import type { MoneyDispute, MoneyDisputeState, MoneyIn } from "../../../lib/server/generated/prisma/client.ts";
import { endLostDays } from "../../membership/membership.ts";
import { monthOf, toMonth, type Month } from "../calendar.ts";
import type { Down, ProviderDispute } from "../ports.ts";
import { GIVE_BACK_ASK, notSettled, settledAs, settledOf } from "./fixes.ts";
import { countEach, giveBack, isGone, partsBack, takenFrom, type Counted, type MoneyDay } from "./incoming.ts";
import { inLedger, monthFor, openMonth, postEntry, type LedgerLine, type LedgerTx } from "./ledger.ts";
import { oddPosts, type OddMoney } from "./odd.ts";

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
export const isGivenBack = ({ state, answer }: Pick<MoneyDispute, "state" | "answer">) =>
  state === "answered" && answer === "give_back";

const LOOK_BACK_MS = 90 * 864e5;
/** From when to ask: 90 days, and further back while an older one isn't decided. */
export async function disputesSince(now: Date) {
  const first = await prisma().moneyDispute.findFirst({
    where: { state: { in: ["open", "answered"] } },
    orderBy: { openedAt: "asc" },
    select: { openedAt: true },
  });
  return new Date(Math.min(now.getTime() - LOOK_BACK_MS, first?.openedAt.getTime() ?? Infinity));
}

/** The provider couldn't say which disputes there are. Each has a date to answer by, so the run shows as failed, as it does for one that can't be read. */
export class NoDisputes extends Error {
  override readonly name = "NoDisputes";
}

/** Posts every dispute that is new or was decided, ends the memberships that were paid for with a lost one, and asks again about one to give back. */
export async function postDisputes(day: MoneyDay): Promise<Counted> {
  const listed = await day.takings.disputes(await disputesSince(day.now)).catch((): Down => ({ down: true }));
  const known = Array.isArray(listed),
    rows = known ? listed : [];
  const readable = rows.flatMap(row => ("unread" in row ? [] : [row])),
    unread = rows.length - readable.length;
  const posted = await countEach(day, readable, dispute => postDispute(dispute, day.now));
  if (posted.odd.length) {
    const settled = await settledOf(posted.odd),
      changed = new Set((await oddDisputes(readable)).map(({ id }) => id));
    posted.odd = posted.odd.filter(({ id }) => !settled.has(id) || changed.has(id));
  }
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
const stillToGive = async (listed: readonly ProviderDispute[]) =>
  (
    await prisma().moneyDispute.findMany({
      where: {
        providerDisputeId: { in: listed.filter(({ state }) => state === "open").map(({ id }) => id) },
        state: "answered",
        answer: "give_back",
      },
      orderBy: { respondBy: "asc" },
      select: { providerDisputeId: true },
    })
  ).map(({ providerDisputeId: id }) => ({ id }));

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
async function isComing(providerPaymentId: string, db: LedgerTx) {
  const one = { where: { providerPaymentId }, select: { id: true } } as const;
  const source = (await db.extraPurchase.findUnique(one)) ?? (await db.membershipCharge.findUnique(one));
  return !!source && (await notSettled([source], db)).length > 0;
}

/** Those of the provider's whose payment isn't in the books yet, and will be. They have no row until then, so nobody can answer them here. */
export async function notInBooks<Listed extends Pick<ProviderDispute, "paymentId">>(
  listed: readonly Listed[],
  db: LedgerTx = prisma(),
): Promise<Listed[]> {
  if (!listed.length) return [];
  const paid = await db.moneyIn.findMany({
      where: { paymentId: { in: listed.map(({ paymentId }) => paymentId) } },
      select: { paymentId: true },
    }),
    known = new Set(paid.map(({ paymentId }) => paymentId));
  const coming = await Promise.all(
    listed.map(async ({ paymentId }) => !known.has(paymentId) && (await isComing(paymentId, db))),
  );
  return listed.filter((_, at) => coming[at]);
}

/**
 * Those of the provider's that `postDispute()` leaves alone, and that nobody settled as they are now. A fix settles a dispute with the amount it had, as it stood and for one reason. When
 * any of those is another one later, money moved again or the fix was for something else, so a person has to look again. It writes nothing.
 */
export async function oddDisputes(
  listed: readonly Pick<ProviderDispute, "id" | "paymentId" | "cents" | "state">[],
  db: LedgerTx = prisma(),
): Promise<OddMoney[]> {
  if (!listed.length) return [];
  const coming = new Set((await notInBooks(listed, db)).map(({ id }) => id)),
    settled = await settledAs(listed, db);
  const paid = new Map(
    (
      await db.moneyIn.findMany({
        where: { paymentId: { in: listed.map(({ paymentId }) => paymentId) } },
        select: { id: true, paymentId: true, cents: true },
      })
    ).map(one => [one.paymentId, one]),
  );
  const ours = new Map(
    (
      await db.moneyDispute.findMany({
        where: { providerDisputeId: { in: listed.map(({ id }) => id) } },
        select: { providerDisputeId: true, moneyInId: true },
      })
    ).map(one => [one.providerDisputeId, one.moneyInId]),
  );
  return listed.flatMap(({ id, paymentId, cents, state: said }) => {
    const payment = paid.get(paymentId),
      last = settled.get(id),
      state = said === "won" || said === "lost" ? said : "open";
    const why: OddMoney["why"] | null = !payment
      ? coming.has(id)
        ? null
        : "payment"
      : payment.cents !== cents
        ? "amount"
        : (ours.get(id) ?? payment.id) !== payment.id
          ? "clash"
          : last
            ? "settled"
            : null;
    return !why || (last?.why === why && last.cents === cents && last.state === state)
      ? []
      : [{ id, what: "dispute", why, cents, number: id, paymentId, state }];
  });
}
/**
 * Whether something a fix is to settle still doesn't fit, for the same reason, and nobody settled it. For the ask, and again before the yes, under the ledger's lock: its payment can come into
 * the books in between. What the provider said of a dispute is as it was at the ask.
 */
export async function stillOdd(
  tx: LedgerTx,
  id: string,
  { what, why, cents, paymentId = "", state = "open" }: Omit<OddMoney, "id">,
): Promise<boolean> {
  const rows =
    what === "dispute"
      ? await oddDisputes([{ id, paymentId, cents, state }], tx)
      : await notSettled(await oddPosts(tx), tx);
  return rows.some(row => row.id === id && row.why === why);
}

async function postDispute(theirs: ProviderDispute, now: Date) {
  const paid = await prisma().moneyIn.findUnique({ where: { paymentId: theirs.paymentId } });
  if (!paid) return (await isComing(theirs.paymentId, prisma())) ? "waits" : "payment";
  if (paid.cents !== theirs.cents) return "amount";
  // Two people put its money right already, so an entry of its own could count it twice. In the ledger's turn, as the yes to a fix is.
  return inLedger(async tx => ((await settledOf([theirs], tx)).size ? "settled" : moveDispute(tx, theirs, paid, now)));
}

async function moveDispute(tx: LedgerTx, theirs: ProviderDispute, paid: MoneyIn, now: Date) {
  const known = await tx.moneyDispute.findUnique({ where: { providerDisputeId: theirs.id }, select: { id: true } });
  const ours = (known && (await holdDispute(tx, known.id))) || (await openDispute(tx, theirs, paid, now));
  if (ours.moneyInId !== paid.id) return "clash";
  const state = NEXT[ours.state][theirs.state],
    key = `dispute:${ours.id}` as const;
  // The first fee the provider names is the one that is posted, also when it names it after the last move. The row can't change then, so
  // the books say which it was. Another one later is for two people to put right.
  const posted = await tx.journalLine.findFirst({
    where: { entry: { idempotencyKey: `${key}:fee` }, account: "platform:costs" },
    select: { amount: true },
  });
  const feeCents = posted ? Number(posted.amount) : theirs.feeCents,
    names = !posted && feeCents > 0;
  if (!state && !names) return known ? "already" : "posted";

  const entry = {
    period: await openMonth(tx, monthOf(now.getTime())),
    kind: "chargeback",
    gameId: paid.gameId,
  } as const;
  if (names) await postFee(tx, { ...entry, key, feeCents });
  if (!state) return "posted";
  const cents = BigInt(paid.cents),
    at = { period: entry.period, now };
  // Each move that changes who bears the money is a turn. The first win changes nobody's part.
  const turn = ours.turn + (state === "lost" || ours.state === "lost" ? 1 : 0);
  if (state === "lost") {
    const from = await takeParts(tx, paid, ours, at);
    await postEntry(tx, {
      ...entry,
      key: `${key}:lost:${turn}`,
      lines: [...from, [ours.state === "won" ? "coinflow:held" : "bank:disputed", -cents]],
    });
  } else if (ours.state === "lost") {
    const back = await returnParts(tx, paid, ours, at);
    await postEntry(tx, { ...entry, key: `${key}:reversed:${turn}`, lines: [["coinflow:held", cents], ...back] });
  } else if (state === "won") {
    await postEntry(tx, {
      ...entry,
      key: `${key}:won`,
      lines: [
        ["coinflow:held", cents],
        ["bank:disputed", -cents],
      ],
    });
  }
  // An answer to fight was sent and nobody was sure of it. It is ours that the provider has, or the bank has decided and nobody will ever ask about it again. Either way the dispute shows what was sent.
  const fight = await unknownFight(ours.id, tx);
  if (fight) await tx.disputeFight.update({ where: { id: fight.id }, data: { state: "done" } });
  await tx.moneyDispute.update({
    where: { id: ours.id },
    data: {
      state,
      turn,
      feeCents,
      ...(state !== "answered" && { endedAt: now }),
      ...(fight && !ours.answer && { answer: "fight", answeredAt: fight.at }),
    },
  });
  return "posted";
}

/** Writes a new one down. Its money is gone from the day it was opened, whatever becomes of it. */
async function openDispute(
  tx: LedgerTx,
  { id, cents, feeCents, reason, openedAt: said, respondBy }: ProviderDispute,
  paid: MoneyIn,
  now: Date,
) {
  // Never later than now, whatever the provider's clock says: it would open a month that hasn't begun.
  const openedAt = said > now ? now : said;
  const ours = await tx.moneyDispute.create({
    data: { providerDisputeId: id, moneyInId: paid.id, cents, feeCents, reason, openedAt, respondBy },
  });
  // Never before its payment, whatever the provider says: a month older than the first payment would stop the daily job.
  const entry = {
      period: await openMonth(tx, monthOf(Math.max(openedAt.getTime(), paid.at.getTime()))),
      kind: "chargeback",
      gameId: paid.gameId,
    } as const,
    key = `dispute:${ours.id}` as const;
  await postEntry(tx, {
    ...entry,
    key: `${key}:opened`,
    lines: [
      ["bank:disputed", BigInt(cents)],
      ["coinflow:held", -BigInt(cents)],
    ],
  });
  await postFee(tx, { ...entry, key, feeCents });
  return ours;
}

const postFee = (
  tx: LedgerTx,
  { key, feeCents, ...entry }: Omit<Parameters<typeof postEntry>[1], "lines"> & { feeCents: number },
) =>
  postEntry(tx, {
    ...entry,
    key: `${key}:fee`,
    lines: [
      ["platform:costs", BigInt(feeCents)],
      ["coinflow:held", -BigInt(feeCents)],
    ],
  });

type When = { period: Month; now: Date };
const lastBack = (tx: LedgerTx, paid: Pick<MoneyIn, "id">) =>
  tx.moneyBack.findFirst({ where: { moneyInId: paid.id }, orderBy: { turn: "desc" } });

const rukenAlone = (paid: Pick<MoneyIn, "cents">): LedgerLine[] => [["platform:costs", BigInt(paid.cents)]];
/** Where the price of a lost payment comes from. Everyone gives their part back once, so a payment that was given back already is Ruken's alone. */
async function takeParts(
  tx: LedgerTx,
  paid: MoneyIn,
  { id }: MoneyDispute,
  { period, now }: When,
): Promise<LedgerLine[]> {
  const last = await lastBack(tx, paid);
  if (last && last.kind !== "reversed") return rukenAlone(paid);
  const loss = { kind: "dispute", id, at: now, period, turn: (last?.turn ?? 0) + 1, now } as const;
  return paid.kind === "extra" ? takeSale(tx, paid, loss) : giveBack(tx, paid, loss);
}

/** The same as `partsBack()` for an extra. Only a dispute gives one back, so there is no refund like it. */
async function saleParts(tx: LedgerTx, paid: MoneyIn, period: string, now: Date) {
  const { taxCents, rukenCents, makerUserId } = paid,
    makersCents = makerUserId ? await takenFrom(tx, makerUserId, paid.makersCents, now) : 0;
  const lostCents = paid.cents - taxCents - rukenCents - makersCents;
  const lines: LedgerLine[] = [
    ["tax:owed", BigInt(taxCents)],
    [`studios:${period}`, BigInt(makersCents)],
    ["platform:revenue:extras", BigInt(rukenCents)],
    ["platform:costs", BigInt(lostCents)],
  ];
  return { makerUserId, parts: { taxCents, makersCents, fanCents: 0, rukenCents, lostCents }, lines };
}
/** The same as `giveBack()` for an extra. */
async function takeSale(
  tx: LedgerTx,
  paid: MoneyIn,
  { kind, id, at, period, turn, now }: Parameters<typeof giveBack>[2] & { kind: "dispute" },
): Promise<LedgerLine[]> {
  const { makerUserId, parts, lines } = await saleParts(tx, paid, period, now);
  const back = await tx.moneyBack.create({
    data: { moneyInId: paid.id, turn, kind, refId: id, period, cents: paid.cents, ...parts, at },
    select: { id: true },
  });
  if (makerUserId && parts.makersCents)
    await tx.studioLine.create({
      data: { makerUserId, period, kind, refId: back.id, cents: -parts.makersCents, gameId: paid.gameId, at },
    });
  return lines;
}

/** Where the price of a dispute comes from: each place it is taken from, the month that is written in, and whose studio's line it is on. `again`: the payment was given back before, so Ruken alone pays. */
export interface Loss {
  month: Month;
  lines: LedgerLine[];
  makerUserId: string | null;
  again: boolean;
}
/** What losing it now would take, by the same sums as a loss. It writes nothing, so a page can say it before anybody agrees. The month can be another one by the day the bank decides. */
export async function lossNow(id: string, now: Date, db: LedgerTx = prisma()): Promise<Loss | null> {
  const paid = (await db.moneyDispute.findUnique({ where: { id }, select: { moneyIn: true } }))?.moneyIn;
  if (!paid) return null;
  const month = await monthFor(db, monthOf(now.getTime())),
    last = await lastBack(db, paid);
  if (last && last.kind !== "reversed") return { month, lines: rukenAlone(paid), makerUserId: null, again: true };
  const { lines, makerUserId } = await (paid.kind === "extra" ? saleParts : partsBack)(db, paid, month, now);
  return { month, lines, makerUserId, again: false };
}
/** What losing it did take, read back from its own entry, or null for one that isn't lost. */
export async function lossOf(id: string, db: LedgerTx = prisma()): Promise<Loss | null> {
  const dispute = await db.moneyDispute.findUnique({
    where: { id },
    select: { state: true, turn: true, moneyInId: true },
  });
  if (dispute?.state !== "lost") return null;
  const entry = await db.journalEntry.findUnique({
    where: { idempotencyKey: `dispute:${id}:lost:${dispute.turn}` },
    select: {
      period: true,
      lines: {
        where: { account: { notIn: ["bank:disputed", "coinflow:held"] } },
        select: { account: true, amount: true },
      },
    },
  });
  // The payment's own list goes on after a loss, so this loss is the last of its own there.
  const back = await db.moneyBack.findFirst({
    where: { moneyInId: dispute.moneyInId, kind: "dispute", refId: id },
    orderBy: { turn: "desc" },
    select: { id: true, turn: true },
  });
  const taken =
    !!back &&
    !(await db.moneyBack.count({
      where: { moneyInId: dispute.moneyInId, kind: "reversed", refId: id, turn: { gt: back.turn } },
    }));
  const line = taken
    ? await db.studioLine.findFirst({
        where: { kind: { in: ["dispute", "fan_back"] }, refId: back.id },
        select: { makerUserId: true },
      })
    : null;
  return (
    entry && {
      month: toMonth(entry.period),
      lines: entry.lines.map(({ account, amount }) => [account as LedgerLine[0], amount]),
      makerUserId: line?.makerUserId ?? null,
      again: !taken,
    }
  );
}

/**
 * Where the price goes when a loss is turned round: back to each place this loss took it from, in the month that is open now. All of
 * it is Ruken's when Ruken alone paid for the loss, or when the payment was refunded since, because then makers gave it back rightly.
 */
async function returnParts(
  tx: LedgerTx,
  paid: MoneyIn,
  { id, turn }: MoneyDispute,
  { period, now }: When,
): Promise<LedgerLine[]> {
  const last = await lastBack(tx, paid);
  if (last?.kind !== "dispute" || last.refId !== id || (await isRefunded(tx, paid)))
    return [["platform:costs", -BigInt(paid.cents)]];

  const line = await tx.studioLine.findFirst({
    where: { kind: { in: ["dispute", "fan_back"] }, refId: last.id },
    select: { makerUserId: true, cents: true, gameId: true },
  });
  // Nobody is left to pay once a maker is gone, so their part is Ruken's, as a sale's would be.
  const gone = !!line && (await isGone(tx, line.makerUserId)),
    kept = gone ? -line.cents : 0,
    ofFan = last.fanCents > 0;
  const back = await tx.moneyBack.create({
    data: {
      moneyInId: paid.id,
      turn: last.turn + 1,
      kind: "reversed",
      refId: id,
      period,
      cents: last.cents,
      taxCents: last.taxCents,
      rukenCents: last.rukenCents,
      makersCents: last.makersCents - (ofFan ? 0 : kept),
      fanCents: last.fanCents - (ofFan ? kept : 0),
      lostCents: last.lostCents + kept,
      at: now,
    },
    select: { id: true },
  });
  if (line && !gone)
    await tx.studioLine.create({
      data: {
        makerUserId: line.makerUserId,
        period,
        kind: "dispute_back",
        refId: back.id,
        cents: -line.cents,
        gameId: line.gameId,
        at: now,
      },
    });

  const taken = await tx.journalLine.findMany({
    where: {
      entry: { idempotencyKey: `dispute:${id}:lost:${turn}` },
      account: { notIn: ["bank:disputed", "coinflow:held"] },
    },
    select: { account: true, amount: true },
  });
  const placeNow = (account: string): LedgerLine[0] =>
    account.startsWith("studios:")
      ? gone
        ? "platform:costs"
        : `studios:${period}`
      : account.startsWith("pool:premium:")
        ? `pool:premium:${period}`
        : (account as LedgerLine[0]);
  return taken.map(({ account, amount }) => [placeNow(account), -amount]);
}

/** Whether a refund of this payment is in the books. */
async function isRefunded(tx: LedgerTx, { kind, sourceId }: MoneyIn) {
  const refund =
    kind === "membership"
      ? await tx.membershipRefund.findUnique({ where: { chargeId: sourceId }, select: { id: true } })
      : null;
  return !!refund && (await tx.journalEntry.count({ where: { idempotencyKey: `refund:${refund.id}` } })) > 0;
}

/** A dispute as an answer needs it. */
export const disputeWith = (id: string) =>
  prisma().moneyDispute.findUnique({ where: { id }, select: { providerDisputeId: true, state: true, answer: true } });

/** The answer to fight that the provider may have, and nobody is sure. A dispute has one at most. */
export const unknownFight = (disputeId: string, db: LedgerTx = prisma()) =>
  db.disputeFight.findFirst({
    where: { disputeId, state: { in: ["sending", "unsure"] } },
    select: { id: true, at: true, dispute: { select: { providerDisputeId: true } } },
  });
/**
 * Claims a dispute for one answer to fight, before the provider is asked. `also` is kept with it, or neither is, and gets the same time. It holds the dispute's row, as an
 * ask to give it back does, so of the two only one goes on.
 */
export const claimFight = (disputeId: string, at: Date, also?: (tx: LedgerTx, at: Date) => Promise<void>) =>
  prisma().$transaction(async tx => {
    if ((await holdDispute(tx, disputeId))?.state !== "open") return "over" as const;
    if (await unknownFight(disputeId, tx)) return "sending" as const;
    if (await tx.staffAsk.count({ where: { kind: GIVE_BACK_ASK, subjectId: disputeId, answer: null } }))
      return "asked" as const;
    const claim = await tx.disputeFight.create({ data: { disputeId, at }, select: { id: true } });
    await also?.(tx, at);
    return claim;
  });
/** Writes down that an answer to fight didn't get there, or that nobody knows. One that was settled meanwhile stays as it is. */
export const endFight = (id: string, state: "unsure" | "too_late" | "never") =>
  prisma().disputeFight.updateMany({
    where: { id, state: state === "never" ? { in: ["sending", "unsure"] } : "sending" },
    data: { state },
  });
/** Writes down that the provider has an answer to fight. The dispute is answered from when that was sent. False for one that ended meanwhile, which stays as it is. */
export const keepFight = (id: string) =>
  prisma().$transaction(async tx => {
    const { disputeId, at } = await tx.disputeFight.findUniqueOrThrow({
        where: { id },
        select: { disputeId: true, at: true },
      }),
      dispute = await holdDispute(tx, disputeId);
    const { count } = await tx.disputeFight.updateMany({
      where: { id, state: { in: ["sending", "unsure"] } },
      data: { state: "done" },
    });
    if (count && dispute?.state === "open") {
      await tx.moneyDispute.update({
        where: { id: disputeId },
        data: { state: "answered", answer: "fight", answeredAt: at },
      });
      return true;
    }
    // The daily job can have heard of it first.
    return (
      dispute?.state === "answered" && dispute.answer === "fight" && dispute.answeredAt?.getTime() === at.getTime()
    );
  });

/** It was answered, or it has ended, so nobody can agree to give it back any more. `sending`: the provider may have an answer to fight it. */
export class DisputeOver extends Error {
  override readonly name = "DisputeOver";
  readonly sending: boolean;
  constructor(sending = false) {
    super();
    this.sending = sending;
  }
}
/** Holds a dispute that can still be given back, and throws `DisputeOver` when it can't. For the one who asks. */
export async function canGiveBack(tx: LedgerTx, id: string) {
  if ((await holdDispute(tx, id))?.state !== "open") throw new DisputeOver();
  if (await unknownFight(id, tx)) throw new DisputeOver(true);
}
/**
 * Writes down that two people give it back. It belongs in the transaction of the second yes, with both codes, so all of that is
 * kept or none. It asks the provider for nothing: `giveDisputeBack()` does, after that transaction, and finds nothing if it wasn't kept.
 */
export async function agreeToGiveBack(tx: LedgerTx, id: string, at: Date) {
  await canGiveBack(tx, id);
  await tx.moneyDispute.update({ where: { id }, data: { state: "answered", answer: "give_back", answeredAt: at } });
}
