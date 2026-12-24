import { Temporal } from "@js-temporal/polyfill";
import { chicagoDayOf } from "../../lib/clock.ts";
import type { Day, Month } from "./calendar.ts";
import type { HoldReason } from "./holds.ts";
import type { PayState } from "./pay-state.ts";
import type { HeldAsk, LineQuestion } from "./questions.ts";
import { RULES, rulesFor, type Rules } from "./rules.ts";
import type { SharesOnMoney } from "./shares.ts";
import type { Share } from "./split.ts";
import { partOf, shareOut } from "./sums.ts";

// One month, worked out: the makers' pool shared by each member's own hours (V1's way, the owner's word of 2026-12-22), then
// each studio's lines and its statement. Pure, so the same facts always give the same cents.

/** Shares are weighed in billionths of a cent, as in V1, so the one real rounding is the last. */
const FINE = 1_000_000_000n;
/** The weight of money nobody's play can move. No game's id is empty. */
const CARRY = "";

export const byText = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;
export const sum = (amounts: Iterable<bigint>) => { let all = 0n; for (const amount of amounts) all += amount; return all; };
const add = (to: Map<string, bigint>, key: string, amount: bigint) => to.set(key, (to.get(key) ?? 0n) + amount);

export interface Hours {
  gameId: string;
  seconds: number;
}

/** A membership payment that reached this month's pool and was not given back. */
export interface PoolPayment {
  id: string;
  userId: string;
  /** What it put into the pool. */
  cents: bigint;
  /** The row of `Rules` it keeps, of the month it was paid in, and that row's percent for the fan's part. */
  rules: number;
  fanPercent: number;
  /** The maker who brought this member, when this payment counts for them and they are still here (`bringerOf`). */
  broughtBy: string | null;
  /** Only for a payment for longer than 31 days: what the member played on all its days. That play is in nobody's `play`. */
  longPlay?: readonly Hours[];
}

export interface PoolMonth {
  /** What the pool holds, with everything below in it. Refunds of earlier payments have made it smaller. */
  poolCents: bigint;
  payments: readonly PoolPayment[];
  /** The month's play that counts: each on a day a payment of at most 31 days covers, and was not given back. */
  play: readonly (Hours & { userId: string })[];
  /** What the month before carried in. Below zero, it only makes every share smaller. */
  carriedCents: bigint;
  /** What came back with no payment of this month behind it: fake-play money, and `cameBackOf` the earlier payments. */
  cameBackCents: bigint;
  /** Games that count for nothing here: the ones Ruken itself publishes, and the ones it holds for a maker who left. */
  leftOut: ReadonlySet<string>;
}

export interface PoolShares {
  /** One for each payment whose fan part is above zero. */
  fans: { paymentId: string; userId: string; makerUserId: string; cents: bigint; rules: number }[];
  /** Every game that counted, by id, also at 0 cents. `weight` is its sum in billionths of a cent. */
  games: { gameId: string; seconds: number; weight: bigint; cents: bigint }[];
  /** What moves to the next month's pool. */
  carryCents: bigint;
}

/**
 * What came back to the pool from payments of final months. One counts only when it was given back as the month began and isn't
 * as the month ends. Lost and won back inside one month, it moved nothing, and counting it would move other members' money.
 */
export const cameBackOf = (earlier: readonly { poolCents: bigint; backAtStart: boolean; backAtEnd: boolean }[]) =>
  sum(earlier.filter(({ backAtStart, backAtEnd }) => backAtStart && !backAtEnd).map(({ poolCents }) => poolCents));

/**
 * Shares one month's pool. The fans', the games' and what carries always add up to the pool. `each` is told every amount that goes to a
 * game, in billionths of a cent, and whose own payments it was: null for the money that goes by everyone's hours.
 */
export function sharePool({ poolCents, payments, play, carriedCents, cameBackCents, leftOut }: PoolMonth, each?: (gameId: string, userId: string | null, weight: bigint) => void): PoolShares {
  if (cameBackCents < 0n || payments.some(({ cents }) => cents < 0n)) throw new RangeError("Money that reached the pool can't be below zero");
  if (new Set(payments.map(({ id }) => id)).size < payments.length) throw new RangeError("A payment is in the pool twice");
  if ([...play, ...payments.flatMap(({ longPlay }) => longPlay ?? [])].some(({ seconds }) => !Number.isSafeInteger(seconds) || seconds < 0))
    throw new RangeError("Play is counted in whole seconds");

  /** The hours in some rows, by game. A game that doesn't count takes its hours with it. */
  function hoursOf(rows: readonly Hours[]) {
    const hours = new Map<string, bigint>();
    for (const { gameId, seconds } of rows) if (seconds > 0 && !leftOut.has(gameId)) add(hours, gameId, BigInt(seconds));
    return hours;
  }

  const weights = new Map<string, bigint>(), everyone = hoursOf(play), seconds = new Map(everyone);
  for (const gameId of everyone.keys()) weights.set(gameId, 0n);
  /** Lets an amount of someone's follow some hours. False when there are none. */
  function follow(amount: bigint, hours: ReadonlyMap<string, bigint>, whose: string | null) {
    const all = sum(hours.values());
    for (const [gameId, played] of hours) {
      const weight = amount * played / all;
      add(weights, gameId, weight);
      each?.(gameId, whose, weight);
    }
    return all > 0n;
  }

  let loose = ((carriedCents > 0n ? carriedCents : 0n) + cameBackCents) * FINE;
  const fanParts = new Map<string, bigint>(), own = new Map<string, bigint>();
  for (const { id, userId, cents, broughtBy, fanPercent, longPlay } of payments) {
    const fan = broughtBy === null ? 0n : partOf(cents, fanPercent), rest = (cents - fan) * FINE;
    if (fan) fanParts.set(id, fan);
    if (!longPlay) { add(own, userId, rest); continue; }
    const hours = hoursOf(longPlay);
    for (const [gameId, played] of hours) add(seconds, gameId, played);
    if (!follow(rest, hours, userId)) loose += rest;
  }
  // One person's payments follow the same hours, so together they are one payment.
  const playOf = Map.groupBy(play, ({ userId }) => userId);
  for (const [userId, rest] of own) if (!follow(rest, hoursOf(playOf.get(userId) ?? []), userId)) loose += rest;
  if (!follow(loose, everyone, null)) weights.set(CARRY, loose);

  const pool = poolCents > 0n ? poolCents : 0n, wanted = sum(fanParts.values());
  const fans = wanted > pool ? shareOut(pool, fanParts) : fanParts;
  const left = pool - sum(fans.values());
  const shares = left && sum(weights.values()) ? shareOut(left, weights) : new Map([[CARRY, left]]);

  return {
    fans: payments.flatMap(({ id, userId, broughtBy, rules }) => {
      const cents = fans.get(id) ?? 0n;
      return broughtBy !== null && cents ? [{ paymentId: id, userId, makerUserId: broughtBy, cents, rules }] : [];
    }).sort((a, b) => byText(a.paymentId, b.paymentId)),
    games: [...seconds].map(([gameId, played]) => ({
      gameId, seconds: Number(played), weight: weights.get(gameId) ?? 0n, cents: shares.get(gameId) ?? 0n,
    })).sort((a, b) => byText(a.gameId, b.gameId)),
    carryCents: poolCents > 0n ? shares.get(CARRY) ?? 0n : poolCents,
  };
}

/**
 * The maker a payment's fan part goes to, or null. Only the link a member's first membership ever started from counts, never
 * their own, and only for a payment less than `months` months after their first one, by Chicago days. `months` is the
 * `Rules.fanMonths` the payment keeps.
 */
export function bringerOf(member: { userId: string; starts: readonly { startedAt: Date; broughtBy: string | null }[]; firstPaidAt: Date },
  paidAt: Date, months: number): string | null {
  const [first] = member.starts.toSorted((a, b) => a.startedAt.getTime() - b.startedAt.getTime());
  if (!first?.broughtBy || first.broughtBy === member.userId) return null;
  const ends = Temporal.PlainDate.from(chicagoDayOf(member.firstPaidAt.getTime())).add({ months }).toString();
  return chicagoDayOf(paidAt.getTime()) < ends ? first.broughtBy : null;
}

/** One line of a studio's month. The lines a game made have its id. */
export interface MoneyLine<Cents = bigint> {
  key: string;
  cents: Cents;
  gameId?: string;
  /** How many were sold, how long members played, or how many fans, for the line that says so. */
  sales?: number;
  seconds?: number;
  fans?: number;
  /** The creator pool comes off before shares. These are the game's final amounts, even if the deal changes later. */
  creators?: { percent: number; games: { gameId: string; madeCents: number; cents: number }[] };
  /** Why, on a fix, and the month it puts right. */
  says?: string;
  aboutPeriod?: Month;
}

export interface StudioMonth {
  makerUserId: string;
  lines: MoneyLine[];
  /** The rows of rates its sales and its fans' payments keep. */
  rules: ReadonlySet<number>;
}

export interface MonthFacts {
  /** The month's sales, as they were posted. */
  sales: readonly { makerUserId: string; gameId: string; cents: bigint; taxCents: bigint; feeCents: bigint; rukenCents: bigint; rules: number }[];
  /** The games' shares of the pool, each with its maker. */
  pool: readonly { makerUserId: string; gameId: string; seconds: number; cents: bigint }[];
  fans: readonly { makerUserId: string; userId: string; cents: bigint; rules: number }[];
  /** The other lines, each already above or below zero. */
  others: readonly OtherLine[];
}

/** Only a fix is about another month, and every fix says which. */
type OtherLine = { makerUserId: string; refId: string; cents: bigint; gameId?: string; says?: string }
  & ({ kind: "fix"; aboutPeriod: Month } | { kind: Exclude<keyof typeof OTHERS, "fix">; aboutPeriod?: undefined });

/** The key each other line starts with, in the order a statement has them. */
const OTHERS = { fan_back: "fan-back", dispute: "dispute", dispute_back: "dispute-back", fix: "fix" } as const;

/** What each studio with any line this month made, by the maker's id. A studio's lines add up to what it is shared out. */
export function studioTotals({ sales, pool, fans, others }: MonthFacts): StudioMonth[] {
  const lineOf = Map.groupBy(others, ({ makerUserId }) => makerUserId), poolOf = Map.groupBy(pool.filter(({ cents }) => cents), ({ makerUserId }) => makerUserId);
  const salesOf = Map.groupBy(sales, ({ makerUserId }) => makerUserId), fansOf = Map.groupBy(fans, ({ makerUserId }) => makerUserId);
  const makers = new Set([salesOf, poolOf, fansOf, lineOf].flatMap(rows => [...rows.keys()]));

  return [...makers].sort(byText).map(makerUserId => {
    const sold = salesOf.get(makerUserId) ?? [], brought = fansOf.get(makerUserId) ?? [];
    const lines: MoneyLine[] = [...Map.groupBy(sold, ({ gameId }) => gameId)].sort(([a], [b]) => byText(a, b)).flatMap(([gameId, rows]) => [
      { key: `sales:${gameId}`, gameId, cents: sum(rows.map(({ cents }) => cents)), sales: rows.length },
      { key: `fees:${gameId}`, gameId, cents: -sum(rows.map(({ taxCents, feeCents }) => taxCents + feeCents)) },
      { key: `ruken:${gameId}`, gameId, cents: -sum(rows.map(({ rukenCents }) => rukenCents)) },
    ]);
    for (const { gameId, seconds, cents } of (poolOf.get(makerUserId) ?? []).toSorted((a, b) => byText(a.gameId, b.gameId)))
      lines.push({ key: `pool:${gameId}`, gameId, cents, seconds });
    if (brought.length) lines.push({ key: "fans", cents: sum(brought.map(({ cents }) => cents)), fans: new Set(brought.map(({ userId }) => userId)).size });
    for (const kind of Object.keys(OTHERS) as (keyof typeof OTHERS)[])
      for (const { refId, cents, gameId, says, aboutPeriod } of (lineOf.get(makerUserId) ?? []).filter(line => line.kind === kind).sort((a, b) => byText(a.refId, b.refId)))
        lines.push({ key: `${OTHERS[kind]}:${refId}`, cents, ...(gameId && { gameId }), ...(says && { says }), ...(aboutPeriod && { aboutPeriod }) });
    return { makerUserId, lines, rules: new Set([...sold, ...brought].map(({ rules }) => rules)) };
  });
}

/** What is kept of one studio's month, for good. It is plain JSON, and it has ids and no names. */
export interface StatementDocument {
  month: Month;
  makerUserId: string;
  lines: MoneyLine<number>[];
  cents: number;
  people: (Share & { cents: number })[];
  rates: Pick<Rules, "number" | "extraPercent" | "poolPercent" | "fanPercent">[];
}

/** A bank or a wallet, by its end. */
export interface WayEnd { kind: "bank" | "usdc"; last4: string }
/** All that the others in a split are told of what is in the way of someone's pay. */
export type Waits = "no-way" | "waits" | null;
/** The rows about shares, with that for each person in each studio, in the order they are in. */
export type SharesWaiting = Pick<SharesOnMoney, "asks"> & { studios: (SharesOnMoney["studios"][number] & Pick<StudioMoney, "waits">)[] };

/** What someone is paid, as only they see it. */
export interface OwnPay {
  state: PayState;
  /** From final months. Below zero when they owe it back. */
  cents: number;
  way: WayEnd | null;
  /** The first day it can come. Null while something is in the way of that. */
  coming: Day | null;
  /** The payday that should have brought it is over, and it wasn't sent. */
  overdue: boolean;
  /** The payday that comes next, and the one after it, or null while none can be promised. Nobody under 18 is given either. */
  days: { next: Day; after: Day | null } | null;
  /** The last pay that left, while nothing newer is owed. `on` is the day it arrived, or the payday it is on its way for, while that isn't over. None while nobody knows whether it went. */
  last: { cents: number; on: Day | null; arrived: boolean; way: WayEnd | null } | null;
  /** The payday their bank or wallet said no to, or else the day that we were told. */
  refusedOn: Day | null;
  /** The only way they ever saved, that they were never checked, and that a tax form was sent and has to be put right, or is done. */
  onlyWay: boolean;
  unchecked: boolean;
  fixTax: boolean;
  taxDone: boolean;
  /** Theirs of what is held while a person looks. */
  held: { id: string; cents: number; creator?: true; says: HoldReason; ask?: HeldAsk }[];
  /** Theirs of what turned out to be from fake plays and went back to the pool, with the month it was of, for 90 days. */
  fake: { id: string; cents: number; creator?: true; month: Month }[];
}

/** One studio's money, for its maker and whoever shares it. It holds nobody's id. */
export interface StudioMoney {
  name: string | null;
  yours: boolean;
  /** Months that aren't final, the newest first: extras and fans, without the pool. `final` is the day its statement is due, once that has passed null. */
  open: { month: Month; cents: number; final: Day | null }[];
  /** All of this year's statements together, when the reader may see every one of them. */
  year: { cents: number; upTo: Month } | null;
  statements: { id: string; month: Month; cents: number; /** `part`: some of it is held, or was let go and hasn't gone out. `fake`: some went back to the pool. */ mine: "paid" | "waits" | "part" | "fake" | "final"; paidOn: Day | null }[];
  /** None for someone who shares it no more. */
  shares: SharesOnMoney["studios"][number] | null;
  /** One for each of the people in `shares`, in their order. Null too for someone an open ask would add. */
  waits: Waits[];
}

/** What Money shows one person. */
export interface MoneyPage {
  /** Asks of others that name them. For someone with nothing else here, this is the whole page. */
  asks: SharesOnMoney["asks"];
  studios: StudioMoney[];
  /** None for someone only an ask names. */
  pay: OwnPay | null;
  under18: boolean;
  leastCents: number;
  /** Staff paused payday. */
  paused: boolean;
  /** The oldest month whose statement should have been final by now: of these studios, or else any that their pay waits for. */
  late: Month | null;
  /** The ids of statements that aren't as they were written, so they aren't here. */
  missing: string[];
}

/** One studio's month as one of those who share it reads it. */
export interface StatementPage {
  id: string;
  month: Month;
  studio: string | null;
  finalOn: Day | null;
  /** The reader's own part: the day it came, or comes. None while something is in the way, or there is nothing to pay. */
  paid: Day | null;
  coming: Day | null;
  /** The payday that should have brought it is over, and it wasn't sent. */
  overdue: boolean;
  /** `game` is the game's name, on the lines one made. `percents` is what Ruken kept of that game's sales, on its line. More than one only when the rates changed. */
  lines: (MoneyLine<number> & { game?: string; percents?: number[] })[];
  cents: number;
  /** What of the reader's own part was from fake plays and went back to the pool. */
  fake: number;
  /** Whether the reader may still ask about it, and what they asked, the oldest first. */
  mayAsk: boolean;
  questions: LineQuestion[];
  /** `key` is what a question calls this part. `way` and `mine` are only the reader's own. `waits`: something is in the way of their pay. `part`: some of their part is held, or was let go and hasn't gone out. */
  people: { key: string; name: string | null; you: boolean; percent: number; cents: number; way: WayEnd | null; mine: "waits" | "part" | null; waits: Waits }[];
}

/** Cents as plain JSON has them. */
export function plain(cents: bigint): number {
  if (!Number.isSafeInteger(Number(cents))) throw new RangeError("An amount is too large to write down exactly");
  return Number(cents);
}

/** One studio's statement. The people's cents add up to the lines', and a total below zero comes off what each earns later. */
export function statementOf({ makerUserId, lines, rules }: StudioMonth, month: Month, shares: readonly Share[], rows = RULES): StatementDocument {
  if (shares.reduce((all, { percent }) => all + percent, 0) !== 100) throw new RangeError("A studio's shares must add up to 100");
  const total = sum(lines.map(({ cents }) => cents)), now = rulesFor(month, rows).number;
  const parts = shareOut(total, new Map(shares.map(({ userId, percent }) => [userId, BigInt(percent)])));
  return {
    month, makerUserId, cents: plain(total),
    lines: lines.map(line => ({ ...line, cents: plain(line.cents) })),
    people: shares.map(({ userId, percent }) => ({ userId, percent, cents: plain(parts.get(userId)!) })),
    rates: rows.filter(({ number }) => number === now || rules.has(number))
      .map(({ number, extraPercent, poolPercent, fanPercent }) => ({ number, extraPercent, poolPercent, fanPercent })),
  };
}
