import { expect, it } from "bun:test";
import { addMonths, toMonth } from "../../../src/features/money/calendar.ts";
import {
  cameBackOf,
  sharePool,
  statementOf,
  studioTotals,
  type MonthFacts,
  type PoolMonth,
} from "../../../src/features/money/month.ts";
import { RULES } from "../../../src/features/money/rules.ts";
import { sharesFor } from "../../../src/features/money/split.ts";
import { splitExtra, splitMembership, type Parts } from "../../../src/features/money/sums.ts";

// 10,000 made-up months, kept in four sets of books: sales, memberships, years, refunds, disputes that turn, fans, splits and
// carries. They are posted as section 2.3 of the spec says: plus is what Ruken has, minus is what it owes or has earned.

const RULE = RULES[0]!;
const MEMBERS = Array.from({ length: 7 }, (_, at) => `m${at}`),
  GAMES = ["fern-1", "fern-2", "leo-1", "ada-1", "ruken-1"],
  OURS = "ruken-1";
const makerOf = (gameId: string) => gameId.split("-")[0]!;
const add = (rows: readonly { cents: bigint }[]) => rows.reduce((all, { cents }) => all + cents, 0n);

interface Payment extends Parts {
  id: string;
  userId: string;
  /** Only on an extra. */
  gameId?: string;
  month: number;
  broughtBy: string | null;
  /** The month a year's payment is split in, and what its member played until then. */
  until?: number;
  yearPlay: Map<string, number>;
  /** Waiting whole, in this month's sums, or in a final month. */
  place: "later" | "open" | "final";
  /** What the maker who brought them got from it, once its month was final. */
  fan: bigint;
  /** While it is given back: whether it was taken from what waits whole, or from where it had been split to. */
  back?: "whole" | "split";
  turns: number;
}

function keepBooks(seed: number, months: number) {
  let state = seed,
    made = 0,
    payments: Payment[] = [];
  const next = (below: number) => ((state = (Math.imul(state, 1_664_525) + 1_013_904_223) >>> 0) >>> 8) % below;
  const pick = <T>(list: readonly T[]) => list[next(list.length)]!;
  const newId = () => `x${String(made++).padStart(7, "0")}`;

  const accounts = new Map<string, bigint>(),
    of = (account: string) => accounts.get(account) ?? 0n;
  function post(lines: Record<string, bigint>) {
    expect(Object.values(lines).reduce((all, cents) => all + cents, 0n)).toBe(0n);
    for (const [account, cents] of Object.entries(lines)) accounts.set(account, of(account) + cents);
  }
  // What went in and out, counted apart from the books.
  let paidIn = 0n,
    givenBack = 0n,
    fees = 0n,
    carriedCents = 0n;
  const seen = { fans: 0, years: 0, thirdTurns: 0, belowZero: 0, nobodyPlayed: 0 };

  for (let now = 0; now < months; now++) {
    const month = addMonths(toMonth("2027-01"), now),
      quiet = next(20) === 0;
    const play: PoolMonth["play"][number][] = [],
      others: MonthFacts["others"][number][] = [];
    const backAtStart = new Set(payments.filter(({ back }) => back));

    function pay(cents: bigint, more: Partial<Payment>) {
      const paid = {
        cents,
        taxCents: next(3) ? 0n : cents / 12n,
        feeCents: BigInt(next(8)) + (cents * 29n) / 1000n + 30n,
      };
      const parts = more.gameId ? splitExtra(paid, RULE.extraPercent) : splitMembership(paid, RULE.poolPercent);
      const { makersCents, rukenCents } = parts,
        came = { held: cents - paid.feeCents, tax: -paid.taxCents };
      payments.push({
        ...parts,
        id: newId(),
        userId: pick(MEMBERS),
        month: now,
        broughtBy: null,
        yearPlay: new Map(),
        place: "open",
        fan: 0n,
        turns: 0,
        ...more,
      });
      post(
        more.place === "later"
          ? { ...came, later: -makersCents - rukenCents }
          : { ...came, [more.gameId ? "studios" : "pool"]: -makersCents, ruken: -rukenCents },
      );
      paidIn += cents;
      fees += paid.feeCents;
    }

    for (let sales = next(6); sales > 0; sales--)
      pay(BigInt(pick([20, 99, 499, 999, 3999])), { gameId: pick(GAMES.filter(gameId => gameId !== OURS)) });
    for (const userId of MEMBERS) {
      const broughtBy = userId === "m0" ? "fern" : userId === "m1" ? "leo" : null;
      const yearOf = () =>
        payments.find(payment => payment.userId === userId && payment.place === "later" && !payment.back);
      if (!yearOf() && next(4)) {
        if (next(25) === 0) pay(9990n, { userId, broughtBy, place: "later", until: now + 12 });
        else for (let times = next(10) ? 1 : 2; times > 0; times--) pay(999n, { userId, broughtBy });
      }
      const year = yearOf();
      for (const gameId of GAMES)
        if (!quiet && next(3) === 0) {
          const seconds = 1 + next(90 * 3600);
          if (year) year.yearPlay.set(gameId, (year.yearPlay.get(gameId) ?? 0) + seconds);
          else play.push({ userId, gameId, seconds });
        }
    }

    // A year whose last day has passed is split.
    for (const payment of payments)
      if (payment.place === "later" && !payment.back && payment.until! <= now) {
        post({
          later: payment.makersCents + payment.rukenCents,
          pool: -payment.makersCents,
          ruken: -payment.rukenCents,
        });
        payment.place = "open";
        seen.years++;
      }

    // Payments are given back, and lost disputes turned round, some more than once.
    for (let turns = next(6); turns > 0 && payments.length; turns--) {
      const payment = pick(payments),
        { cents, taxCents, feeCents, makersCents, rukenCents, gameId, fan } = payment;
      const sign = payment.back ? -1n : 1n,
        from = payment.back ?? (payment.place === "later" ? "whole" : "split");
      if (payment.back) paidIn += cents;
      else givenBack += cents;
      const went = { held: -sign * cents, tax: sign * taxCents, costs: sign * feeCents };
      if (from === "whole") post({ ...went, later: sign * (makersCents + rukenCents) });
      else {
        const studio = gameId ? makersCents : fan,
          pool = makersCents - studio;
        post({ ...went, studios: sign * studio, pool: sign * pool, ruken: sign * rukenCents });
        const makerUserId = gameId ? makerOf(gameId) : payment.broughtBy!;
        if (studio)
          others.push({
            makerUserId,
            kind: payment.back ? "dispute_back" : "dispute",
            refId: newId(),
            cents: -sign * studio,
            ...(gameId && { gameId }),
          });
      }
      payment.back = payment.back ? undefined : from;
      if (++payment.turns === 3) seen.thirdTurns++;
    }

    const poolCents = -of("pool");
    // In its own month a payment is simply there or not. Later, what comes back has no payment of that month behind it.
    const cameBackCents = cameBackOf(
      payments
        .filter(({ gameId, place }) => !gameId && place === "final")
        .map(payment => ({
          poolCents: payment.makersCents - payment.fan,
          backAtStart: backAtStart.has(payment),
          backAtEnd: !!payment.back,
        })),
    );
    const pool = sharePool({
      poolCents,
      play,
      carriedCents,
      cameBackCents,
      leftOut: new Set([OURS]),
      payments: payments
        .filter(({ gameId, place, back }) => !gameId && place === "open" && !back)
        .map(({ id, userId, makersCents, broughtBy, until, yearPlay }) => ({
          id,
          userId,
          broughtBy,
          cents: makersCents,
          rules: RULE.number,
          fanPercent: RULE.fanPercent,
          ...(until !== undefined && { longPlay: [...yearPlay].map(([gameId, seconds]) => ({ gameId, seconds })) }),
        })),
    });
    const shared = add(pool.games) + add(pool.fans);
    expect(shared + pool.carryCents).toBe(poolCents);
    expect([...pool.games, ...pool.fans].filter(({ cents }) => cents < 0n)).toEqual([]);
    expect(pool.games.map(({ gameId }) => gameId)).not.toContain(OURS);
    post({ pool: shared, studios: -shared });
    for (const { paymentId, cents } of pool.fans) payments.find(({ id }) => id === paymentId)!.fan = cents;
    carriedCents = pool.carryCents;
    if (pool.fans.length) seen.fans++;
    if (carriedCents < 0n) seen.belowZero++;
    if (carriedCents > 0n) seen.nobodyPlayed++;

    const studios = studioTotals({
      sales: payments.flatMap(payment =>
        payment.gameId && payment.month === now
          ? [{ ...payment, gameId: payment.gameId, makerUserId: makerOf(payment.gameId), rules: RULE.number }]
          : [],
      ),
      pool: pool.games.map(game => ({ ...game, makerUserId: makerOf(game.gameId) })),
      fans: pool.fans,
      others,
    });
    for (const studio of studios) {
      const { makerUserId } = studio,
        percent = 1 + next(99);
      const split = {
        id: "s",
        from: month,
        at: new Date(0),
        shares: [
          { userId: makerUserId, percent },
          { userId: "sharer", percent: 100 - percent },
        ],
      };
      const { cents, people } = statementOf(studio, month, sharesFor(makerUserId, month, next(4) ? [split] : []));
      expect(people.reduce((all, person) => all + person.cents, 0)).toBe(cents);
      post({
        studios: BigInt(cents),
        ...Object.fromEntries(people.map(person => [`owed:${person.userId}`, -BigInt(person.cents)])),
      });
    }

    // The month is final: nothing is left to share out, and every cent that came in is in one place.
    expect([of("studios"), -of("pool")]).toEqual([0n, carriedCents]);
    const owed = -add([...accounts].filter(([account]) => account.startsWith("owed:")).map(([, cents]) => ({ cents })));
    expect(paidIn - givenBack - fees).toBe(owed + carriedCents - of("tax") - of("ruken") - of("costs") - of("later"));

    for (const payment of payments) if (payment.place === "open") payment.place = "final";
    // Older ones can't turn any more, but a year goes on waiting.
    payments = payments.filter(
      (payment, at) => at >= payments.length - 60 || (payment.place === "later" && !payment.back),
    );
  }
  return seen;
}

it.each([1, 2, 3, 4])(
  "loses no cent and makes none in 2,500 made-up months, in books %s of 4",
  book => {
    // Each kind of trouble came up, so no month was easy by chance.
    for (const [what, times] of Object.entries(keepBooks(20_261_224 + book, 2500)))
      expect(times, what).toBeGreaterThan(0);
  },
  60_000,
);
