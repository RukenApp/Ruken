import { describe, expect, it } from "bun:test";
import {
  broughtCents,
  broughtTo,
  canTick,
  heldCents,
  holdParts,
  isHoldReason,
  reasonHeld,
  stillOwed,
  tickedCents,
  type OwedLine,
} from "../../../src/features/money/holds.ts";
import { sharePool, type PoolMonth } from "../../../src/features/money/month.ts";

// Every expected number was worked out apart from the code.
const HOUR = 3600,
  pays = (userId: string, more = {}) => ({
    id: "pay-" + userId,
    userId,
    cents: 470n,
    rules: 1,
    fanPercent: 50,
    broughtBy: null,
    ...more,
  });
const played = (userId: string, gameId: string, hours: number) => ({ userId, gameId, seconds: hours * HOUR });
/** Three members at 470. One plays only moss, one moss and bog, and one nothing, so that one's money goes by everyone's hours. */
const month: PoolMonth = {
  poolCents: 1410n,
  payments: [pays("one"), pays("two"), pays("idle")],
  play: [played("one", "moss", 3), played("two", "moss", 1), played("two", "bog", 3)],
  carriedCents: 0n,
  cameBackCents: 0n,
  leftOut: new Set(),
};
const kept = sharePool(month).games,
  moss = kept.find(({ gameId }) => gameId === "moss")!;
const cents = (month: PoolMonth, gameId: string, ...people: string[]) => {
  const { games } = sharePool(month),
    all = broughtTo(month, gameId, games)!;
  return Number(
    broughtCents(
      all.filter(({ userId }) => people.includes(userId)).map(({ weight }) => weight),
      games.find(one => one.gameId === gameId)!,
    ),
  );
};

describe("what accounts brought to a game", () => {
  it("is their own payments' part, and their hours' part of the money that goes by everyone's", () => {
    expect(broughtTo(month, "moss", kept)).toEqual([
      { userId: "one", seconds: 3 * HOUR, weight: 671_428_571_428n },
      { userId: "two", seconds: HOUR, weight: 184_642_857_142n },
    ]);
    // Rounded down, so all of them together can be a cent less than the game's 856.
    expect([
      moss.cents,
      cents(month, "moss", "one"),
      cents(month, "moss", "two"),
      cents(month, "moss", "one", "two"),
      cents(month, "bog", "two"),
      cents(month, "bog", "one"),
    ]).toEqual([856n, 671, 184, 855, 554, 0]);
  });

  it("has nothing of what went to the maker who brought them", () => {
    const fan = { ...month, payments: [pays("one", { broughtBy: "fern" }), pays("two"), pays("idle")] };
    const [first] = broughtTo(fan, "moss", sharePool(fan).games)!;
    // 235 of their 470, and the hours' part as before.
    expect(first).toEqual({ userId: "one", seconds: 3 * HOUR, weight: 436_428_571_428n });
  });

  it("counts a longer payment's own hours, which nobody else's money goes by", () => {
    const long = {
      ...month,
      payments: [...month.payments, pays("year", { longPlay: [{ gameId: "moss", seconds: 2 * HOUR }] })],
      poolCents: 1880n,
    };
    expect(broughtTo(long, "moss", sharePool(long).games)!.find(({ userId }) => userId === "year")).toEqual({
      userId: "year",
      seconds: 2 * HOUR,
      weight: 470_000_000_000n,
    });
  });

  it("can't be said when the shares aren't what was written down", () => {
    const [first, ...rest] = kept;
    for (const other of [
      [],
      rest,
      [...kept, { ...moss, gameId: "hop" }],
      [{ ...first!, cents: first!.cents + 1n }, ...rest],
      [{ ...first!, weight: 1n }, ...rest],
      [{ ...first!, seconds: 1 }, ...rest],
    ])
      expect(broughtTo(month, "moss", other)).toBeNull();
  });

  it("is nothing for a game with no weight", () => expect(broughtCents([], { weight: 0n, cents: 0n })).toBe(0n));
});

describe("ticking accounts", () => {
  // 1,000 cents by weight: the first brought 333.4, the second 333.4 and the third 333.2.
  const game = { weight: 5000n, cents: 1000n },
    one = (userId: string, weight: number, held: number | null = null) => ({ userId, weight: BigInt(weight), held });
  const ticked = (...all: ReturnType<typeof one>[]) => {
    const { fresh, cents, partsOf } = tickedCents(all, game);
    return [fresh, Number(cents), Object.fromEntries([...partsOf(cents)].map(([id, part]) => [id, Number(part)]))];
  };

  it("rounds all of them down once, and says what of it is whose", () => {
    expect(ticked(one("a", 1667))).toEqual([1, 333, { a: 333 }]);
    expect(ticked(one("a", 1667), one("b", 1667), one("c", 1666))).toEqual([3, 1000, { a: 334, b: 333, c: 333 }]);
  });

  it("leaves out one that is held, but for what its hold couldn't take", () => {
    expect(
      [one("a", 1667), one("a", 1667, 333), one("a", 1667, 200), one("a", 0), one("a", 0, 0)].map(each =>
        canTick(each, game),
      ),
    ).toEqual([true, false, true, true, false]);
    expect(ticked(one("a", 1667, 333), one("b", 1667))).toEqual([1, 333, { b: 333 }]);
    expect(ticked(one("a", 1667, 200))).toEqual([1, 133, { a: 133 }]);
    expect(ticked(one("a", 1667, 333))).toEqual([0, 0, {}]);
  });

  it("is nothing for accounts that brought nothing, and for a game with no weight", () => {
    expect(ticked(one("a", 0))).toEqual([1, 0, {}]);
    expect(tickedCents([one("a", 0)], { weight: 0n, cents: 0n })).toMatchObject({ fresh: 1, cents: 0n });
  });
});

describe("why money is held", () => {
  it("is one of the reasons to pick, and the plainest one for anything else that was kept", () => {
    expect([
      isHoldReason("plays"),
      isHoldReason("Because."),
      isHoldReason(null),
      reasonHeld("studio"),
      reasonHeld("Because."),
    ]).toEqual([true, false, false, "studio", "check"]);
  });
});

describe("what a hold takes from each", () => {
  it.each([
    [1175n, [705, 470], [705n, 470n]],
    [671n, [705, 470], [403n, 268n]],
    // Never more than someone is still owed, and nobody else pays the rest.
    [1175n, [705, 0], [705n, 0n]],
    [1175n, [100, 470], [100n, 470n]],
    [0n, [705, 470], [0n, 0n]],
    [-5n, [705, 470], [0n, 0n]],
  ] as const)("%s of a studio shared 60 and 40", (all, owed, parts) => {
    expect(
      holdParts(all, [
        { percent: 60, owed: owed[0] },
        { percent: 40, owed: owed[1] },
      ]),
    ).toEqual([...parts]);
  });
});

describe("what the page says a hold comes to", () => {
  const people = [
    { percent: 60, owed: 705 },
    { percent: 40, owed: 470 },
  ];
  it.each([
    ["all that is left of the share", 856n, undefined, people, 856],
    ["what the ticked accounts brought", 856n, 671n, people, 671],
    // Another hold has some of it.
    ["no more than is left", 185n, 671n, people, 185],
    [
      "no more than is still owed",
      856n,
      671n,
      [
        { percent: 60, owed: 100 },
        { percent: 40, owed: 0 },
      ],
      100,
    ],
    ["nothing", 0n, 671n, people, 0],
  ])("is %s", (_, left, brought, who, all) => {
    expect(heldCents(left, who, brought)).toBe(all);
  });
});

describe("what is still owed of a month", () => {
  const march = "2027-03:fern",
    april = "2027-04:fern",
    of = (month: string, cents: number): OwedLine => ({ of: month, cents: BigInt(cents) }),
    pay = (cents: number, payout = "one"): OwedLine => ({ payout, cents: BigInt(-cents) });
  const left = (...lines: OwedLine[]) => {
    const { owed } = stillOwed(lines);
    return [Number(owed(march)), Number(owed(april))];
  };
  it.each<[string, OwedLine[], [number, number]]>([
    ["nothing was paid", [of(march, 100), of(april, 50)], [100, 50]],
    ["the oldest is paid first", [of(march, 100), of(april, 50), pay(120)], [0, 30]],
    ["it was paid before the next month", [of(march, 100), pay(100), of(april, 50)], [0, 50]],
    ["it came back", [of(march, 100), pay(100), of(april, 50), pay(-100)], [100, 50]],
    [
      "it came back, and then it had arrived after all",
      [of(march, 100), pay(100), of(april, 50), pay(-100), pay(100)],
      [0, 50],
    ],
    // What is held isn't owed, so the next pay takes nothing of it, and it is owed again after.
    ["some was held", [of(march, 100), of(march, -40), of(april, 50)], [60, 50]],
    [
      "all was held, then the next month was paid, then it was let go",
      [of(march, 100), of(march, -100), of(april, 50), pay(50), of(march, 100)],
      [100, 0],
    ],
    ["a month below zero comes off the other", [of(march, 100), of(april, -30)], [70, 0]],
    ["a month below zero was settled by a pay", [of(march, 100), of(april, -30), pay(70)], [0, 0]],
    [
      "a month below zero was settled, and more is owed since",
      [of(march, -30), of(april, 100), pay(70), of("2027-05:fern", 10)],
      [0, 0],
    ],
    ["they owe more than that", [of(march, 20), of(april, -30)], [0, 0]],
    ["there is nothing", [], [0, 0]],
  ])("when %s", (_, lines, both) => expect(left(...lines)).toEqual(both));

  it("says which payouts took some of it and didn't come back", () => {
    const { paidBy } = stillOwed([
      of(march, 100),
      pay(60, "one"),
      pay(40, "two"),
      pay(-60, "one"),
      of(april, 5),
      pay(5, "three"),
    ]);
    // The third took the oldest that was left.
    expect([paidBy(march), paidBy(april)]).toEqual([["two", "three"], []]);
  });
});
