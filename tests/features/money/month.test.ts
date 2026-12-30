import { describe, expect, it } from "bun:test";
import { addDays, bringerOf, longUntil, monthOfDay, toMonth } from "../../../src/features/money/calendar.ts";
import {
  cameBackOf,
  sharePool,
  statementOf,
  studioTotals,
  type MonthFacts,
  type PoolMonth,
  type PoolPayment,
} from "../../../src/features/money/month.ts";
import { RULES, rulesFor } from "../../../src/features/money/rules.ts";
import { shareOut, splitExtra, splitMembership } from "../../../src/features/money/sums.ts";

// Every expected number was worked out apart from the code.

const HOUR = 3600;
/** The fake's fee: 2.9% to the nearest cent, and 30 cents. */
const withFee = (cents: bigint) => ({ cents, taxCents: 0n, feeCents: (cents * 29n + 500n) / 1000n + 30n });
const paid = (id: string, cents = 470n, more: Partial<PoolPayment> = {}): PoolPayment => ({
  id,
  userId: id,
  cents,
  rules: 1,
  fanPercent: 50,
  broughtBy: null,
  ...more,
});
const played = (userId: string, hours: Record<string, number>) =>
  Object.entries(hours).map(([gameId, count]) => ({ userId, gameId, seconds: count * HOUR }));
const total = (rows: readonly { cents: bigint }[]) => rows.reduce((all, { cents }) => all + cents, 0n);

/** A pool of exactly its payments, unless a test says otherwise. */
const share = (month: Partial<PoolMonth> & Pick<PoolMonth, "payments">) =>
  sharePool({
    poolCents: total(month.payments),
    play: [],
    carriedCents: 0n,
    cameBackCents: 0n,
    leftOut: new Set(),
    ...month,
  });
/** What each side got, in cents: the games by id, each fan's part by its payment, and what carries. */
function cents({ games, fans, carryCents }: ReturnType<typeof sharePool>): Record<string, number> {
  return {
    ...Object.fromEntries(games.map(({ gameId, cents }) => [gameId, Number(cents)])),
    ...Object.fromEntries(fans.map(({ paymentId, cents }) => [`fan ${paymentId}`, Number(cents)])),
    ...(carryCents ? { carry: Number(carryCents) } : {}),
  };
}

describe("one month, worked to the cent", () => {
  const month = toMonth("2027-03"),
    rates = rulesFor(month);
  const membership = splitMembership(withFee(999n), rates.poolPercent),
    extra = splitExtra(withFee(499n), rates.extraPercent);
  const members = ["m01", "m02", "m03", "m04", "m05", "m06", "m07", "m08", "m09", "m10"];
  const play = [
    ...played("m01", { moss: 6, bog: 2 }),
    ...played("m02", { moss: 20, bog: 10 }),
    ...played("m03", { moss: 12, hop: 4 }),
    ...played("m04", { moss: 12 }),
    ...played("m05", { bog: 18 }),
    ...played("m06", { hop: 2 }),
    ...played("m07", { hop: 3 }),
    ...played("m08", { hop: 5 }),
    ...played("m09", { hop: 9 }),
  ];
  const pool = share({
    payments: members.map(id => paid(id, membership.makersCents, id === "m01" ? { broughtBy: "fern" } : {})),
    play,
  });
  const makerOf = (gameId: string) => (gameId === "hop" ? "hopper" : "fern");
  const facts: MonthFacts = {
    sales: [1, 2].map(() => ({ makerUserId: "fern", gameId: "moss", ...extra, rules: rates.number })),
    pool: pool.games.map(game => ({ ...game, makerUserId: makerOf(game.gameId) })),
    fans: pool.fans,
    others: [],
  };
  const [fern, hopper] = studioTotals(facts).map(studio =>
    statementOf(
      studio,
      month,
      studio.makerUserId === "fern"
        ? [
            { userId: "fern", percent: 85 },
            { userId: "leo", percent: 15 },
          ]
        : [{ userId: "hopper", percent: 100 }],
    ),
  );

  it("shares the pool by each member's own hours, after the fan's part", () => {
    expect(membership.makersCents * 10n).toBe(4700n);
    expect(membership.rukenCents * 10n).toBe(4700n);
    expect(cents(pool)).toEqual({ "fan m01": 235, moss: 1540, bog: 822, hop: 2103 });
    // Their own members' 1,312.08, 685.42 and 1,997.50, and the hours' part of member 10's 470.
    expect(pool.games).toEqual([
      { gameId: "bog", seconds: 30 * HOUR, weight: 822_309_870_549n, cents: 822n },
      { gameId: "hop", seconds: 23 * HOUR, weight: 2_102_451_456_310n, cents: 2103n },
      { gameId: "moss", seconds: 50 * HOUR, weight: 1_540_238_673_138n, cents: 1540n },
    ]);
  });

  it("writes Pixel Fern's statement, shared 85 and 15, and Hop Lab's", () => {
    expect(fern).toEqual({
      month,
      makerUserId: "fern",
      cents: 3235,
      lines: [
        { key: "sales:moss", gameId: "moss", cents: 998, sales: 2 },
        { key: "fees:moss", gameId: "moss", cents: -88 },
        { key: "ruken:moss", gameId: "moss", cents: -272 },
        { key: "pool:bog", gameId: "bog", cents: 822, seconds: 30 * HOUR },
        { key: "pool:moss", gameId: "moss", cents: 1540, seconds: 50 * HOUR },
        { key: "fans", cents: 235, fans: 1 },
      ],
      people: [
        { userId: "fern", percent: 85, cents: 2750 },
        { userId: "leo", percent: 15, cents: 485 },
      ],
      rates: [{ number: 1, extraPercent: 70, poolPercent: 50, fanPercent: 50 }],
    });
    expect(hopper).toMatchObject({ cents: 2103, people: [{ userId: "hopper", percent: 100, cents: 2103 }] });
    expect(JSON.parse(JSON.stringify(fern))).toEqual(fern);
  });

  it("holds what makers are owed and Ruken's part, and nothing more", () => {
    const held = 10n * (membership.cents - membership.feeCents) + 2n * (extra.cents - extra.feeCents);
    const ruken = 10n * membership.rukenCents + 2n * extra.rukenCents;
    expect([held, ruken, BigInt(fern!.cents + hopper!.cents)]).toEqual([10_310n, 4972n, 5338n]);
  });

  it("takes the fan's refund and a lost extra back from who got them", () => {
    expect(999n).toBe(235n + (membership.makersCents - 235n) + membership.rukenCents + membership.feeCents);
    expect([extra.makersCents, extra.rukenCents, extra.feeCents]).toEqual([319n, 136n, 44n]);
    const [studio] = studioTotals({
      sales: [],
      pool: [],
      fans: [],
      others: [
        { makerUserId: "fern", kind: "dispute", refId: "b2", cents: -extra.makersCents, gameId: "moss" },
        { makerUserId: "fern", kind: "fan_back", refId: "b1", cents: -235n },
      ],
    });
    expect(
      statementOf(studio!, toMonth("2027-04"), [
        { userId: "fern", percent: 85 },
        { userId: "leo", percent: 15 },
      ]),
    ).toMatchObject({
      cents: -554,
      lines: [
        { key: "fan-back:b1", cents: -235 },
        { key: "dispute:b2", cents: -319, gameId: "moss" },
      ],
      // 470.9 and 83.1, taken back as they would be given.
      people: [
        { userId: "fern", cents: -471 },
        { userId: "leo", cents: -83 },
      ],
    });
  });
});

describe("one year, worked", () => {
  const starts = new Date("2027-03-05T18:00:00Z"),
    ends = new Date("2028-03-05T18:00:00Z");
  // $99.90 with a fee of $3.20 leaves $96.70, and half of that is the makers'.
  const { makersCents } = splitMembership(withFee(9990n), rulesFor(toMonth("2027-03")).poolPercent);
  const year = paid("year", makersCents, { userId: "ann", longPlay: played("ann", { hop: 90, moss: 10 }) });

  it("reaches the pool the day after its last day", () => {
    expect(makersCents).toBe(4835n);
    expect(longUntil(starts, ends)).toBe("2028-03-05");
    expect(String(monthOfDay(addDays("2028-03-05", 1)))).toBe("2028-03");
  });

  it("gives nine tenths to Hop Lab and one to Moss Runner, whatever that member plays in March", () => {
    // The year's hours move nobody else's money: "idle" follows only March's play, which is all Bog Bash's.
    const march = [year, paid("again", 470n, { userId: "ann" }), paid("idle")];
    expect(cents(share({ payments: march, play: played("ann", { bog: 60 }) }))).toEqual({
      hop: 4352,
      moss: 483,
      bog: 940,
    });
  });

  it("carries money with no hours behind it when only the year's hours are left", () => {
    expect(cents(share({ payments: [year, paid("idle")] }))).toEqual({ hop: 4352, moss: 483, carry: 470 });
  });

  it("gives all of it to the other game when one maker has left", () => {
    expect(cents(share({ payments: [year], leftOut: new Set(["hop"]) }))).toEqual({ moss: 4835 });
  });
});

describe("the two tables of decision 3", () => {
  it("gives a small game with loyal players all of their money", () => {
    const people = Array.from({ length: 1000 }, (_, at) => `m${at}`);
    const { games } = share({
      payments: people.map(id => paid(id)),
      play: people.flatMap((id, at) =>
        at < 50 ? played(id, { small: 6 }) : at < 650 ? played(id, { big: 20, rest: 20 }) : played(id, { rest: 20 }),
      ),
    });
    expect(games.map(({ gameId, cents }) => [gameId, Number(cents)])).toEqual([
      ["big", 141_000],
      ["rest", 305_500],
      ["small", 23_500],
    ]);
    // The way that isn't built: by hours over all games.
    const byHours = shareOut(470_000n, new Map(games.map(({ gameId, seconds }) => [gameId, BigInt(seconds)])));
    expect([byHours.get("small"), byHours.get("big")]).toEqual([4505n, 180_192n]);
  });

  /** What one account brings its games, each played 3 hours a day for 30 days, while everyone else who plays does so for 10 hours. */
  function brings(members: number, idle: number, games: number) {
    const others = Array.from({ length: members - 1 }, (_, at) => `m${at}`);
    const own = Object.fromEntries(Array.from({ length: games }, (_, at) => [`own${at}`, 90]));
    const shares = share({
      payments: ["farm", ...others].map(id => paid(id)),
      play: [...played("farm", own), ...others.slice(idle).flatMap(id => played(id, { other: 10 }))],
    });
    const theirs = shares.games.filter(({ gameId }) => gameId !== "other"),
      weight = theirs.reduce((all, game) => all + game.weight, 0n);
    // Several games of one maker are each rounded, so what they get together can be a cent off the printed sum.
    expect(Math.abs(Number(total(theirs)) - Number(weight) / 1e9)).toBeLessThan(1);
    return Math.round(Number(weight) / 1e9);
  }

  const printed: [members: number, idle: number, cents: number[]][] = [
    [100, 0, [470, 470, 470]],
    [100, 10, [902, 2048]],
    [100, 25, [1744, 4913]],
    [1000, 0, [470, 470, 470]],
    [1000, 100, [936, 2710, 3955]],
    [1000, 250, [1865, 7129, 10_775]],
  ];
  it.each(printed)(
    "brings one account's games what is printed, with %s members of whom %s played nothing",
    (members, idle, cents) => {
      expect(cents.map((_, at) => brings(members, idle, [1, 5, 8][at]!))).toEqual(cents);
    },
  );
});

describe("sharing the pool", () => {
  const fan = paid("p1", 463n, { userId: "m", broughtBy: "maker" }),
    play = played("m", { g1: 2, g2: 1 });

  it("rounds the fan's part down and shares the rest by play", () => {
    expect(cents(share({ payments: [fan], play }))).toEqual({ "fan p1": 231, g1: 155, g2: 77 });
    expect(share({ payments: [fan], play }).fans).toEqual([
      { paymentId: "p1", userId: "m", makerUserId: "maker", cents: 231n, rules: 1 },
    ]);
  });

  it("lets a member who played nothing follow everyone else's hours, after the fan's part", () => {
    const idle = paid("p2", 400n, { broughtBy: "maker" });
    expect(cents(share({ payments: [idle, paid("p3", 400n)], play: played("p3", { g1: 1 }) }))).toEqual({
      "fan p2": 200,
      g1: 600,
    });
  });

  it("carries what is left after the fans when nobody played", () => {
    expect(cents(share({ payments: [fan] }))).toEqual({ "fan p1": 231, carry: 232 });
    expect(cents(share({ payments: [], poolCents: 231n, carriedCents: 231n }))).toEqual({ carry: 231 });
  });

  it("shares carried money and money that came back by everyone's hours, never as a fan's part", () => {
    const loose = {
      poolCents: 763n,
      payments: [fan],
      play: [...played("m", { g1: 1 }), ...played("lapsed", { g2: 2 })],
    };
    // 232 of the member's own, and a third and two thirds of the other 300.
    for (const from of [{ carriedCents: 300n }, { cameBackCents: 300n }, { carriedCents: 100n, cameBackCents: 200n }])
      expect(cents(share({ ...loose, ...from }))).toEqual({ "fan p1": 231, g1: 332, g2: 200 });
  });

  it("moves nothing when an earlier payment was lost and won back inside the month", () => {
    const month = { payments: [paid("a"), paid("b")], play: [...played("a", { g1: 1 }), ...played("b", { g2: 9 })] };
    const older = (backAtStart: boolean, backAtEnd: boolean) =>
      cameBackOf([{ poolCents: 470n, backAtStart, backAtEnd }]);
    expect(cents(share({ ...month, cameBackCents: older(false, false) }))).toEqual({ g1: 470, g2: 470 });
    expect([older(false, true), older(true, true)]).toEqual([0n, 0n]);
    // Lost in an earlier month and won back in this one, its 470 really came in, and goes by everyone's hours.
    expect(cents(share({ ...month, poolCents: 1410n, cameBackCents: older(true, false) }))).toEqual({
      g1: 517,
      g2: 893,
    });
  });

  it("makes every share smaller when less than nothing was carried in, and keeps a game that gets 0", () => {
    const { games, carryCents } = share({
      payments: [paid("a"), paid("b", 235n)],
      poolCents: 600n,
      carriedCents: -105n,
      play: [...played("a", { g1: 1 }), ...played("b", { g2: 1 }), ...played("lapsed", { g3: 5 })],
    });
    expect(games).toEqual([
      { gameId: "g1", seconds: HOUR, weight: 470_000_000_000n, cents: 400n },
      { gameId: "g2", seconds: HOUR, weight: 235_000_000_000n, cents: 200n },
      { gameId: "g3", seconds: 5 * HOUR, weight: 0n, cents: 0n },
    ]);
    expect(carryCents).toBe(0n);
  });

  it.each([0n, -50n])("shares nothing of a pool of %s and carries all of it", poolCents => {
    const { fans, games, carryCents } = share({ payments: [fan], play, poolCents });
    expect([fans, games.map(({ cents }) => cents), carryCents]).toEqual([[], [0n, 0n], poolCents]);
  });

  it("cuts the fans' parts to the pool, and a tie goes to the lower payment id", () => {
    const payments = [paid("p2", 470n, { broughtBy: "leo" }), paid("p1", 470n, { broughtBy: "fern" })];
    expect(cents(share({ payments, poolCents: 301n, play: played("p1", { g1: 1 }) }))).toEqual({
      "fan p1": 151,
      "fan p2": 150,
      g1: 0,
    });
  });

  it("gives a tie between games to the lower id, in whatever order they come", () => {
    const rows = [...played("a", { g2: 1 }), ...played("a", { g1: 1 })];
    expect(cents(share({ payments: [paid("a", 471n)], play: rows }))).toEqual({ g1: 236, g2: 235 });
    expect(share({ payments: [fan, paid("a", 471n)], play: [...play, ...rows] })).toEqual(
      share({ payments: [paid("a", 471n), fan], play: [...rows, ...play].reverse() }),
    );
  });

  it("treats one person's two payments as one of the sum", () => {
    const twice = share({
      payments: [paid("p1", 333n, { userId: "a" }), paid("p2", 334n, { userId: "a" })],
      play: played("a", { g1: 1, g2: 2 }),
    });
    expect(twice).toEqual(
      share({ payments: [paid("p1", 667n, { userId: "a" })], play: played("a", { g1: 1, g2: 2 }) }),
    );
  });

  describe("a game Ruken publishes, or holds for a maker who left", () => {
    const leftOut = new Set(["ruken"]);

    it("counts for nothing, so its players' money goes to the other games they played", () => {
      const result = share({
        payments: [paid("a"), paid("b")],
        play: [...played("a", { ruken: 99, g1: 1 }), ...played("b", { g2: 1 })],
        leftOut,
      });
      expect(cents(result)).toEqual({ g1: 470, g2: 470 });
      expect(result.games.map(({ gameId }) => gameId)).toEqual(["g1", "g2"]);
    });

    it("sends the money of someone who played only that by everyone else's hours", () => {
      expect(
        cents(
          share({
            payments: [paid("a"), paid("b")],
            play: [...played("a", { ruken: 99 }), ...played("b", { g1: 1 })],
            leftOut,
          }),
        ),
      ).toEqual({ g1: 940 });
    });

    it("takes nothing when it is all anyone played: the pool carries", () => {
      expect(cents(share({ payments: [paid("a")], play: played("a", { ruken: 99 }), leftOut }))).toEqual({
        carry: 470,
      });
    });
  });

  it("refuses facts that can't be true", () => {
    expect(() => share({ payments: [fan, fan], play })).toThrow("twice");
    expect(() => share({ payments: [paid("a", -1n)] })).toThrow(RangeError);
    expect(() => share({ payments: [], cameBackCents: -1n })).toThrow(RangeError);
    for (const seconds of [1.5, -1]) {
      expect(() => share({ payments: [fan], play: [{ userId: "m", gameId: "g1", seconds }] })).toThrow(RangeError);
      expect(() => share({ payments: [{ ...fan, longPlay: [{ gameId: "g1", seconds }] }] })).toThrow(RangeError);
    }
  });
});

describe("a rate that changed after a payment", () => {
  const rows = [RULES[0]!, { ...RULES[0]!, number: 2, from: toMonth("2027-04"), fanPercent: 40 }];
  /** Ann's payment by the rates of the month it was paid in, in the pool of a later one. */
  const brought = (paidIn: string, makersCents: bigint, more: Partial<PoolPayment> = {}) => {
    const { number, fanPercent } = rulesFor(toMonth(paidIn), rows);
    return paid("ann", makersCents, { broughtBy: "fern", rules: number, fanPercent, ...more });
  };
  const statement = (month: string, payment: PoolPayment) => {
    const [fern] = studioTotals({
      sales: [],
      pool: [],
      others: [],
      fans: share({ payments: [payment], play: played("ann", { hop: 1 }) }).fans,
    });
    return statementOf(fern!, toMonth(month), [{ userId: "fern", percent: 100 }], rows);
  };

  it("leaves a year's payment its own, so the maker gets $24.17 and not $19.34", () => {
    const year = statement("2028-03", brought("2027-03", 4835n, { longPlay: played("ann", { hop: 90 }) }));
    expect(year.cents).toBe(2417);
    expect(statement("2028-03", brought("2027-04", 4835n)).cents).toBe(1934);
    expect(year.rates).toMatchObject([
      { number: 1, fanPercent: 50 },
      { number: 2, fanPercent: 40 },
    ]);
  });

  it("leaves a March payment that is posted in April its own", () => {
    const april = statement("2027-04", brought("2027-03", 470n));
    expect([april.cents, april.rates.map(({ number }) => number)]).toEqual([235, [1, 2]]);
    const own = statement("2027-04", brought("2027-04", 470n));
    expect([own.cents, own.rates.map(({ number }) => number)]).toEqual([188, [2]]);
  });
});

describe("who brought a member", () => {
  const first = { startedAt: new Date("2027-01-10T18:00:00Z"), broughtBy: "fern" },
    firstPaidAt = new Date("2027-03-05T18:00:00Z");
  const from = (starts: { startedAt: Date; broughtBy: string | null }[], paidAt = "2027-03-05T18:00:00Z") =>
    bringerOf({ userId: "ann", starts, firstPaidAt }, new Date(paidAt), 12);

  it("counts for 12 months from the first payment, by Chicago days, though they joined earlier", () => {
    expect(from([first])).toBe("fern");
    expect(from([first], "2028-02-05T18:00:00Z")).toBe("fern");
    // 23:30 on 4 March 2028 there, then half an hour into 5 March.
    expect(from([first], "2028-03-05T05:30:00Z")).toBe("fern");
    expect(from([first], "2028-03-05T06:30:00Z")).toBeNull();
  });

  it("counts only the first membership, and never a maker's own link", () => {
    const later = { startedAt: new Date("2027-02-10T18:00:00Z"), broughtBy: "leo" };
    expect(from([later, first])).toBe("fern");
    expect(from([later, { ...first, broughtBy: null }])).toBeNull();
    expect(from([{ ...first, broughtBy: "ann" }, later])).toBeNull();
    expect(from([])).toBeNull();
  });
});

describe("a statement", () => {
  it("counts a fan who paid twice once, and puts the other lines in order", () => {
    const others: MonthFacts["others"] = [
      {
        makerUserId: "fern",
        kind: "fix",
        refId: "r0",
        cents: 5n,
        says: "Counted twice",
        aboutPeriod: toMonth("2027-01"),
      },
      ...(["dispute_back", "dispute", "fan_back"] as const).map((kind, at) => ({
        makerUserId: "fern",
        kind,
        refId: `r${at + 1}`,
        cents: 5n,
      })),
    ];
    const fan = (userId: string, cents: bigint) => ({ makerUserId: "fern", userId, cents, rules: 1 });
    const [studio] = studioTotals({
      sales: [],
      pool: [{ makerUserId: "leo", gameId: "g1", seconds: 60, cents: 0n }],
      others,
      fans: [fan("a", 235n), fan("a", 235n), fan("b", 1n)],
    });
    expect(studio!.lines.map(({ key }) => key)).toEqual([
      "fans",
      "fan-back:r3",
      "dispute:r2",
      "dispute-back:r1",
      "fix:r0",
    ]);
    expect(studio!.lines[0]).toEqual({ key: "fans", cents: 471n, fans: 2 });
  });

  it("keeps the month a fix puts right, and says it on no other line", () => {
    const [studio] = studioTotals({
      sales: [],
      pool: [],
      fans: [],
      others: [
        { makerUserId: "fern", kind: "dispute", refId: "d1", cents: -300n },
        {
          makerUserId: "fern",
          kind: "fix",
          refId: "f1",
          cents: 125n,
          says: "Counted twice",
          aboutPeriod: toMonth("2027-01"),
        },
      ],
    });
    const kept = JSON.parse(
      JSON.stringify(statementOf(studio!, toMonth("2027-03"), [{ userId: "fern", percent: 100 }])),
    );
    expect(kept).toMatchObject({ month: "2027-03", cents: -175 });
    expect(kept.lines).toEqual([
      { key: "dispute:d1", cents: -300 },
      { key: "fix:f1", cents: 125, says: "Counted twice", aboutPeriod: "2027-01" },
    ]);
  });

  it("isn't written for a studio with nothing this month, or whose games' shares are all 0", () => {
    expect(
      studioTotals({
        sales: [],
        fans: [],
        others: [],
        pool: [{ makerUserId: "leo", gameId: "g1", seconds: 60, cents: 0n }],
      }),
    ).toEqual([]);
  });

  it("refuses shares that don't add up to 100", () => {
    const studio = { makerUserId: "fern", lines: [{ key: "fans", cents: 1n }], rules: new Set<number>() };
    expect(() => statementOf(studio, toMonth("2027-03"), [{ userId: "fern", percent: 99 }])).toThrow("100");
  });
});
