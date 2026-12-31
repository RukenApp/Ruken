import { chicagoDayOf } from "../../../lib/clock.ts";
import { prisma } from "../../../lib/server/db.ts";
import { Prisma, type MoneyIn, type MoneyInKind } from "../../../lib/server/generated/prisma/client.ts";
import {
  addDays,
  addMonths,
  closesOn,
  finalFrom,
  longUntil,
  monthOf,
  monthOfDay,
  startOf,
  toMonth,
  type Month,
} from "../calendar.ts";
import type { Takings } from "../ports.ts";
import { rulesFor } from "../rules.ts";
import { splitExtra, splitMembership } from "../sums.ts";
import { inLedger, LedgerClash, openMonth, postEntry, type LedgerLine, type LedgerTx } from "./ledger.ts";
import { alarm } from "../../../lib/server/alarm.ts";

// What came in and what went back. The store and the membership write their own rows and know nothing of the books: these are read
// here and posted, each in a transaction of its own, so one that can't be posted holds up no other, and a run that stops half way
// goes on the next day. The provider is asked before that transaction, never inside it.

/** One run of the daily job. */
export interface MoneyDay {
  takings: Takings;
  now: Date;
  /** Whether the run still has time to begin one more thing. */
  hasTime: () => boolean;
  /**
   * The payments the provider answered for in this run, each with whether its fee is known yet. One that is in neither these nor the
   * books was left, or got no answer.
   */
  answered: Map<string, "waits" | "known">;
  /** What giving a payment back cost, by the refund, as the provider said in this run. */
  refundFees: Map<string, number>;
}

/**
 * Why something doesn't fit the books: another amount than its payment, one key for two different things, a month with an entry this
 * feature didn't write, a payment whose month closed without it, a dispute whose payment never comes into the books, a dispute that fits now
 * though a fix settled it, or a payout the provider finds with another one's number.
 */
type Odd = "amount" | "clash" | "stranger" | "missed" | "payment" | "settled" | "number";
export interface Counted {
  /** Entries posted, days of play added up, or months closed. */
  posted: number;
  /** Not known yet. It is asked about again the next day. */
  waiting: number;
  /** Left alone until a person looks. */
  odd: { id: string; why: Odd }[];
  failed: number;
  /** Not looked at, as the run was out of time or the provider gave no answer. The next day goes on. */
  left: number;
}

export const nothingYet = (): Counted => ({ posted: 0, waiting: 0, odd: [], failed: 0, left: 0 });
export function doesNotFit(all: Counted, id: string, why: Odd) {
  alarm(`${id} doesn't fit the books: ${why}`);
  all.odd.push({ id, why });
}

/**
 * The provider took too long, failed, or said something that can't be read. Nothing is known, so nothing is posted, and it is asked again
 * the next day.
 */
export class NoAnswer extends Error {
  override readonly name = "NoAnswer";
}
/** After this many in a row the provider isn't there, and asking on would only use up the run and its connections. */
const MOST_UNANSWERED = 3;

/** Another order each day, so that the same three payments the provider never answers about don't hold up all the others for good. */
const shuffledBy = ({ now }: MoneyDay, first = Prisma.empty) =>
  Prisma.sql`ORDER BY ${first} md5(due."id" || ${chicagoDayOf(now.getTime())}::text), due."id"`;

export async function countEach<Row extends { id: string }>(
  { hasTime }: MoneyDay,
  rows: readonly Row[],
  post: (row: Row) => Promise<"posted" | "already" | "waits" | Odd>,
): Promise<Counted> {
  const all = nothingYet();
  let unanswered = 0;
  for (const [at, row] of rows.entries()) {
    if (!hasTime() || unanswered === MOST_UNANSWERED) {
      all.left = rows.length - at;
      break;
    }
    const did = await post(row).catch((error: unknown) => {
      if (error instanceof LedgerClash) return "clash" as const;
      alarm(`${row.id} wasn't posted: ${error instanceof Error ? error.name : "unknown"}`);
      return error instanceof NoAnswer ? ("unanswered" as const) : ("failed" as const);
    });
    unanswered = did === "unanswered" ? unanswered + 1 : 0;
    if (did === "posted") all.posted++;
    else if (did === "waits") all.waiting++;
    else if (did === "failed" || did === "unanswered") all.failed++;
    else if (did !== "already") doesNotFit(all, row.id, did);
  }
  return all;
}

/** Ruken's own account, which holds the games of makers who left. */
export const CUSTODIAN = "ruken-custodian";
/** Those of these accounts that are gone, so that nobody is left to pay or to charge. */
export async function goneOf(tx: LedgerTx, people: readonly string[]): Promise<string[]> {
  const rows = await tx.user.findMany({ where: { id: { in: [...people] }, status: "deleted" }, select: { id: true } });
  return [...people.filter(one => one === CUSTODIAN), ...rows.map(({ id }) => id)];
}
export const isGone = async (tx: LedgerTx, userId: string) => (await goneOf(tx, [userId])).length > 0;

/**
 * What a maker is owed, with their part of money that is held, and what their studio made in months that aren't final yet. The
 * pool's part of those isn't known, so it isn't in it.
 */
async function stillOwed(tx: LedgerTx, userId: string): Promise<number> {
  const [row] = await tx.$queryRaw<{ cents: bigint }[]>`
    SELECT coalesce(sum("cents"), 0)::bigint AS "cents" FROM (
      SELECT -l."amount" AS "cents" FROM "JournalLine" l WHERE l."account" = ${`maker:${userId}:payable`}
      UNION ALL SELECT p."cents" FROM "MoneyHoldPart" p JOIN "MoneyHold" h ON h."id" = p."holdId" WHERE p."userId" = ${userId} AND h."state" = 'held'
      UNION ALL SELECT n."cents" FROM (
        SELECT m."period", m."makersCents" AS "cents" FROM "MoneyIn" m WHERE m."makerUserId" = ${userId}
        UNION ALL SELECT s."period", s."cents" FROM "StudioLine" s WHERE s."makerUserId" = ${userId}
      ) n WHERE NOT EXISTS (SELECT 1 FROM "LedgerPeriod" p WHERE p."period" = n."period" AND p."state" = 'final')
    ) owed`;
  return Math.max(Number(row!.cents), 0);
}

/**
 * How much of an amount may be taken back from a maker. All of it while they are here, even when they are owed less. After their
 * last day only what they are still owed, and nothing once their account is gone. Ruken bears the rest.
 */
export async function takenFrom(tx: LedgerTx, userId: string, cents: number, now: Date): Promise<number> {
  if (await isGone(tx, userId)) return 0;
  const left = await tx.moneyLeaving.count({
    where: { userId, lastDay: { lt: new Date(chicagoDayOf(now.getTime())) } },
  });
  return left ? Math.min(cents, await stillOwed(tx, userId)) : cents;
}

/** The books hold a month from before the first payment, or an entry with no payment at all. V1 left it, and only the owner can say what that money is. */
export class OlderBooks extends Error {
  override readonly name = "OlderBooks";
}
export async function notOlder() {
  const db = prisma();
  const first = await db.ledgerPeriod.findFirst({ orderBy: { period: "asc" }, select: { period: true } });
  if (!first) return;
  if (
    !(await db.moneyIn.findFirst({ select: { id: true } })) &&
    (await db.journalEntry.findFirst({ select: { id: true } }))
  )
    throw new OlderBooks(first.period);
  const sale = await db.extraPurchase.aggregate({ _min: { boughtAt: true } }),
    charge = await db.membershipCharge.aggregate({ _min: { paidAt: true } });
  const began = Math.min(...[sale._min.boughtAt, charge._min.paidAt].flatMap(at => (at ? [at.getTime()] : [])));
  if (Number.isFinite(began) && first.period < monthOf(began)) throw new OlderBooks(first.period);
}

interface Payment {
  kind: MoneyInKind;
  id: string;
  paymentId: string;
  cents: number;
  at: Date;
  gameId: string | null;
  makerUserId: string | null;
  starts: Date | null;
  ends: Date | null;
}

/** Every sale and every membership payment that isn't in the books. */
export const UNPOSTED = Prisma.sql`
  SELECT 'extra' AS "kind", p."id", p."providerPaymentId" AS "paymentId", p."priceCents" AS "cents", p."boughtAt" AS "at",
    p."gameId", p."makerUserId", NULL::timestamptz AS "starts", NULL::timestamptz AS "ends"
  FROM "ExtraPurchase" p WHERE NOT EXISTS (SELECT 1 FROM "MoneyIn" m WHERE m."kind" = 'extra' AND m."sourceId" = p."id")
  UNION ALL
  SELECT 'membership', c."id", c."providerPaymentId", c."cents", c."paidAt", NULL, NULL, c."periodStart", c."periodEnd"
  FROM "MembershipCharge" c WHERE NOT EXISTS (SELECT 1 FROM "MoneyIn" m WHERE m."kind" = 'membership' AND m."sourceId" = c."id")`;

/** The month that closes next, once its 8th has come. Months close in order, also one nothing was posted into. */
export async function nextToClose(tx: LedgerTx, now: Date): Promise<Month | null> {
  if (!(await tx.moneyIn.findFirst({ select: { id: true } }))) return null;
  const last = await tx.ledgerPeriod.findFirst({
    where: { state: { not: "open" } },
    orderBy: { period: "desc" },
    select: { period: true },
  });
  const first =
    last ?? (await tx.ledgerPeriod.findFirstOrThrow({ orderBy: { period: "asc" }, select: { period: true } }));
  const period = last ? addMonths(toMonth(last.period), 1) : toMonth(first.period);
  return chicagoDayOf(now.getTime()) < closesOn(period) ? null : period;
}

/**
 * Posts every sale and every membership payment that isn't in the books yet. One whose fee the provider doesn't know waits: it is never
 * guessed. While a month is due to close, the ones from before its end go first, because it waits for them. That ends on its 10th, when
 * it closes without them: one that never gets an answer would be asked about before all others every day.
 */
export async function postPayments(day: MoneyDay): Promise<Counted> {
  await notOlder();
  const month = await nextToClose(prisma(), day.now),
    today = chicagoDayOf(day.now.getTime());
  const first =
    month && today < finalFrom(month) ? Prisma.sql`due."at" >= ${startOf(`${addMonths(month, 1)}-01`)},` : Prisma.empty;
  const payments = await prisma().$queryRaw<Payment[]>(
    Prisma.sql`SELECT * FROM (${UNPOSTED}) due ${shuffledBy(day, first)}`,
  );
  return countEach(day, payments, async payment => {
    const costs = await day.takings.costs({ id: payment.paymentId, cents: payment.cents });
    const did = "wait" in costs ? "waits" : await inLedger(tx => postPayment(tx, payment, costs));
    day.answered.set(payment.id, did === "waits" ? "waits" : "known");
    return did;
  });
}

async function postPayment(
  tx: LedgerTx,
  { kind, id, paymentId, cents, at, gameId, makerUserId, starts, ends }: Payment,
  costs: { taxCents: number; feeCents: number },
) {
  const kept = await tx.moneyIn.findUnique({ where: { paymentId }, select: { kind: true, sourceId: true } });
  if (kept) return kept.kind === kind && kept.sourceId === id ? "already" : "clash";

  // Always the rates of the month it was paid in, also when that month has closed.
  const month = monthOf(at.getTime()),
    rules = rulesFor(month),
    period = await openMonth(tx, month);
  const paid = { cents: BigInt(cents), taxCents: BigInt(costs.taxCents), feeCents: BigInt(costs.feeCents) };
  const parts = kind === "extra" ? splitExtra(paid, rules.extraPercent) : splitMembership(paid, rules.poolPercent);
  const { taxCents, feeCents } = parts,
    left = parts.makersCents + parts.rukenCents;
  // Ruken holds the game of a maker who is gone, so their part is Ruken's too.
  const makersCents = makerUserId && (await isGone(tx, makerUserId)) ? 0n : parts.makersCents,
    rukenCents = left - makersCents;
  const laterUntil = starts && ends && longUntil(starts, ends);

  const goes: LedgerLine[] = laterUntil
    ? [["membership:later", -left]]
    : kind === "extra"
      ? [
          [`studios:${period}`, -makersCents],
          ["platform:revenue:extras", -rukenCents],
        ]
      : [
          [`pool:premium:${period}`, -makersCents],
          ["platform:revenue:premium", -rukenCents],
        ];
  await postEntry(tx, {
    key: `${kind}:${id}`,
    period,
    kind: "payment",
    gameId,
    lines: [["coinflow:held", paid.cents - feeCents], ["tax:owed", -taxCents], ...goes],
  });
  await tx.moneyIn.create({
    data: {
      kind,
      sourceId: id,
      paymentId,
      gameId,
      makerUserId,
      period,
      cents,
      taxCents: Number(taxCents),
      feeCents: Number(feeCents),
      makersCents: Number(makersCents),
      rukenCents: Number(rukenCents),
      rules: rules.number,
      laterUntil: laterUntil ? new Date(laterUntil) : null,
      at,
    },
  });
  return "posted";
}

interface Refund {
  id: string;
  chargeId: string;
  cents: number;
  at: Date;
}

/** Posts every membership payment that went back. It waits for its payment, and for what giving it back cost. */
export async function postRefunds(day: MoneyDay): Promise<Counted> {
  const refunds = await prisma().$queryRaw<Refund[]>(Prisma.sql`
    SELECT due."id", due."chargeId", due."cents", due."at" FROM "MembershipRefund" due
    WHERE NOT EXISTS (SELECT 1 FROM "JournalEntry" e WHERE e."idempotencyKey" = 'refund:' || due."id") ${shuffledBy(day)}`);
  return countEach(day, refunds, async refund => {
    const paid = await prisma().moneyIn.findUnique({
      where: { kind_sourceId: { kind: "membership", sourceId: refund.chargeId } },
    });
    if (!paid) return "waits";
    if (paid.cents !== refund.cents) return "amount";
    const costs = await day.takings.costs({ id: paid.paymentId, cents: paid.cents });
    if ("wait" in costs || costs.refundFeeCents === undefined) return "waits";
    const { refundFeeCents } = costs;
    day.refundFees.set(refund.id, refundFeeCents);
    return inLedger(tx => postRefund(tx, refund, paid, BigInt(refundFeeCents), day.now));
  });
}

async function postRefund(tx: LedgerTx, { id, at }: Refund, paid: MoneyIn, refundFeeCents: bigint, now: Date) {
  const key = `refund:${id}` as const;
  if (await tx.journalEntry.count({ where: { idempotencyKey: key } })) return "already";
  const period = await openMonth(tx, monthOf(at.getTime()));
  const last = await tx.moneyBack.findFirst({
    where: { moneyInId: paid.id },
    orderBy: { turn: "desc" },
    select: { turn: true, kind: true },
  });
  // A lost dispute already took everyone's part back, so giving it back once more costs Ruken alone.
  const from: LedgerLine[] =
    last && last.kind !== "reversed"
      ? [["platform:costs", BigInt(paid.cents)]]
      : await giveBack(tx, paid, { kind: "refund", id, at, period, turn: (last?.turn ?? 0) + 1, now });
  await postEntry(tx, { key, period, kind: "refund", lines: [...from, ["coinflow:held", -BigInt(paid.cents)]] });
  await postEntry(tx, {
    key: `${key}:fee`,
    period,
    kind: "refund",
    lines: [
      ["platform:costs", refundFeeCents],
      ["coinflow:held", -refundFeeCents],
    ],
  });
  return "posted";
}

/** Where each part of a membership payment is taken from when it is given back now. It writes nothing. */
export async function partsBack(tx: LedgerTx, paid: MoneyIn, period: string, now: Date) {
  // A fan's line is written as its month goes final. Until then the fan's part is still in the pool with the rest.
  const fan = await tx.studioLine.findUnique({
    where: { kind_refId: { kind: "fan", refId: paid.id } },
    select: { makerUserId: true, cents: true },
  });
  const fanCents = fan ? await takenFrom(tx, fan.makerUserId, fan.cents, now) : 0;
  const { taxCents, rukenCents } = paid,
    makersCents = paid.makersCents - (fan?.cents ?? 0);
  // Nobody gives the card fee back, and a maker who left may not be owed enough. Ruken bears both.
  const lostCents = paid.cents - taxCents - rukenCents - makersCents - fanCents;
  const waits =
    paid.laterUntil && !(await tx.journalEntry.count({ where: { idempotencyKey: `later:${paid.sourceId}` } }));
  const rest: LedgerLine[] = waits
    ? [["membership:later", BigInt(makersCents + rukenCents)]]
    : [
        [`pool:premium:${period}`, BigInt(makersCents)],
        ["platform:revenue:premium", BigInt(rukenCents)],
      ];
  const lines: LedgerLine[] = [
    ["tax:owed", BigInt(taxCents)],
    ...rest,
    [`studios:${period}`, BigInt(fanCents)],
    ["platform:costs", BigInt(lostCents)],
  ];
  return {
    makerUserId: fan?.makerUserId ?? null,
    parts: { taxCents, makersCents, fanCents, rukenCents, lostCents },
    lines,
  };
}

/** Writes down that a membership payment was given back, and answers where each part of it is taken from. */
export async function giveBack(
  tx: LedgerTx,
  paid: MoneyIn,
  {
    kind,
    id,
    at,
    period,
    turn,
    now,
  }: { kind: "refund" | "dispute"; id: string; at: Date; period: string; turn: number; now: Date },
): Promise<LedgerLine[]> {
  const { makerUserId, parts, lines } = await partsBack(tx, paid, period, now);
  const back = await tx.moneyBack.create({
    data: { moneyInId: paid.id, turn, kind, refId: id, period, cents: paid.cents, ...parts, at },
    select: { id: true },
  });
  if (makerUserId && parts.fanCents)
    await tx.studioLine.create({
      data: { makerUserId, period, kind: "fan_back", refId: back.id, cents: -parts.fanCents, at },
    });
  return lines;
}

interface Later {
  id: string;
  sourceId: string;
  laterUntil: Date;
  makersCents: number;
  rukenCents: number;
}

/**
 * The payments for longer than 31 days whose last day has passed and that aren't split yet: not given back, also not by a refund that
 * still waits for its fee, and with no dispute open. One whose fee was its whole price has nothing to split.
 */
const readyToSplit = (db: LedgerTx, now: Date, id: string | null = null) =>
  db.$queryRaw<Later[]>(Prisma.sql`
  SELECT m."id", m."sourceId", m."laterUntil", m."makersCents", m."rukenCents" FROM "MoneyIn" m
  WHERE m."laterUntil" < ${chicagoDayOf(now.getTime())}::date AND m."makersCents" + m."rukenCents" <> 0 AND (${id}::text IS NULL OR m."id" = ${id})
    AND NOT EXISTS (SELECT 1 FROM "JournalEntry" e WHERE e."idempotencyKey" = 'later:' || m."sourceId")
    AND NOT EXISTS (SELECT 1 FROM "MembershipRefund" r WHERE r."chargeId" = m."sourceId")
    AND NOT EXISTS (SELECT 1 FROM "MoneyDispute" d WHERE d."moneyInId" = m."id" AND d."state" IN ('open', 'answered'))
    AND coalesce((SELECT b."kind" = 'reversed' FROM "MoneyBack" b WHERE b."moneyInId" = m."id" ORDER BY b."turn" DESC LIMIT 1), true)
  ORDER BY m."laterUntil", m."id"`);

/** Splits each of those as any other payment, by the parts it was given on the day it was paid. It runs after refunds and disputes. */
export async function releaseLater(day: MoneyDay): Promise<Counted> {
  return countEach(day, await readyToSplit(prisma(), day.now), ({ id }) =>
    inLedger(async tx => {
      const [paid] = await readyToSplit(tx, day.now, id);
      if (!paid) return "already";
      const { sourceId, laterUntil, makersCents, rukenCents } = paid;
      const period = await openMonth(tx, monthOfDay(addDays(laterUntil.toISOString().slice(0, 10), 1)));
      return postEntry(tx, {
        key: `later:${sourceId}`,
        period,
        kind: "payment",
        lines: [
          ["membership:later", BigInt(makersCents + rukenCents)],
          [`pool:premium:${period}`, -BigInt(makersCents)],
          ["platform:revenue:premium", -BigInt(rukenCents)],
        ],
      });
    }),
  );
}
