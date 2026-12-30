import { describe, expect, it } from "bun:test";
import { toMonth } from "../../../src/features/money/calendar.ts";
import {
  CREATOR_RULES,
  creatorStatementOf,
  MOST_BROUGHT_PERCENT,
  MOST_FOR_ONE_PERCENT,
  shareCreators,
  type BroughtPlayer,
  type CreatorMonth,
  type PoolDeal,
  type TurnedPlayer,
} from "../../../src/features/money/creators.ts";
import { statementOf, type MoneyLine, type StudioMonth } from "../../../src/features/money/month.ts";

// Every expected number was worked out apart from the code. A $9.99 payment puts 470 cents into the makers' pool. It can bring one creator 188 of
// them, and all creators together 235.

const studio = (makerUserId: string, made: Record<string, number>, ...more: MoneyLine[]): StudioMonth => ({
  makerUserId,
  rules: new Set([1]),
  lines: [
    ...Object.entries(made).map(([gameId, cents]) => ({ key: `pool:${gameId}`, gameId, cents: BigInt(cents) })),
    ...more,
  ],
});
/** Players a creator brought to one game of Fern's. Each has a payment of their own, called after them. */
const brought = (
  creatorUserId: string,
  gameId: string,
  players: readonly string[],
  kind: BroughtPlayer["kind"] = "clip",
): BroughtPlayer[] =>
  players.map(playerUserId => ({
    gameId,
    playerUserId,
    creatorUserId,
    studioUserId: "fern",
    postId: `${creatorUserId}-${kind}`,
    kind,
    moneyInId: `pay-${playerUserId}`,
  }));
const people = (name: string, count: number) =>
  Array.from({ length: count }, (_, at) => `${name}${String(at).padStart(2, "0")}`);

const TEN: PoolDeal = { percent: 10, clips: 70 };
/** Fern's month. `used` is what a player's payment has brought each creator already, and `put` what it put into the pool. */
const share = (
  month: StudioMonth,
  players: readonly BroughtPlayer[],
  {
    deal = TEN,
    used = {},
    put = 470n,
  }: { deal?: PoolDeal; used?: Record<string, Record<string, bigint>>; put?: bigint } = {},
) =>
  shareCreators({
    studios: [month],
    deals: new Map([["fern", deal]]),
    players,
    payments: new Map(
      players.map(({ moneyInId, playerUserId }) => [
        moneyInId,
        { poolCents: put, broughtCents: new Map(Object.entries(used[playerUserId] ?? {})) },
      ]),
    ),
  });
/** What each player brought their creator, by game and player. */
const cents = ({ players }: ReturnType<typeof shareCreators>) =>
  Object.fromEntries(players.map(({ gameId, playerUserId, cents }) => [`${gameId} ${playerUserId}`, Number(cents)]));
/** What each creator got, over everything. */
function earned({ players }: ReturnType<typeof shareCreators>) {
  const all: Record<string, number> = {};
  for (const { creatorUserId, cents } of players) all[creatorUserId] = (all[creatorUserId] ?? 0) + Number(cents);
  return all;
}

it("lets a payment bring one creator 40% of what it put into the makers' pool, and all of them half", () => {
  // Numbers the owner sets. They are here a second time, so nobody moves them by chance, or without the next number.
  expect([CREATOR_RULES, MOST_FOR_ONE_PERCENT, MOST_BROUGHT_PERCENT]).toEqual([1, 40, 50]);
});

describe("one month, worked to the cent", () => {
  const month = toMonth("2027-03");
  // Pixel Fern's lines in the month of month.test.ts: Moss Runner made 638 by extras and 1,540 by the pool, and Bog Bash 822.
  const fern: StudioMonth = {
    makerUserId: "fern",
    rules: new Set([1]),
    lines: [
      { key: "sales:moss", gameId: "moss", cents: 998n, sales: 2 },
      { key: "fees:moss", gameId: "moss", cents: -88n },
      { key: "ruken:moss", gameId: "moss", cents: -272n },
      { key: "pool:bog", gameId: "bog", cents: 822n, seconds: 1 },
      { key: "pool:moss", gameId: "moss", cents: 1540n, seconds: 1 },
      { key: "fans", cents: 235n, fans: 1 },
    ],
  };
  const players = [
    ...brought("c1-rosa", "moss", ["m3"]),
    ...brought("c2-kai", "moss", ["m4"]),
    ...brought("c1-rosa", "moss", ["m2"], "stream"),
    ...brought("c2-kai", "bog", ["m5"]),
  ];
  const shared = share(fern, players);

  it("gives Rosa $1.42 and Kai $1.57", () => {
    // Moss Runner's 217 are 151 for clips and 66 for streams. The odd cent of 75.5 and 75.5 is the lower id's. Bog Bash's 82 are all for clips.
    expect(cents(shared)).toEqual({ "bog m5": 82, "moss m2": 66, "moss m3": 76, "moss m4": 75 });
    expect(earned(shared)).toEqual({ "c1-rosa": 142, "c2-kai": 157 });
    expect(shared.studios).toEqual([
      {
        makerUserId: "fern",
        percent: 10,
        cents: 299n,
        games: [
          { gameId: "bog", madeCents: 822n, cents: 82n },
          { gameId: "moss", madeCents: 2178n, cents: 217n },
        ],
      },
    ]);
  });

  it("leaves Pixel Fern $29.36 to share 85 and 15", () => {
    const left = { ...fern, lines: [...fern.lines, { key: "creators", cents: -shared.studios[0]!.cents }] };
    // 2,495.6 and 440.4.
    expect(
      statementOf(left, month, [
        { userId: "fern", percent: 85 },
        { userId: "leo", percent: 15 },
      ]),
    ).toMatchObject({
      cents: 2936,
      people: [
        { userId: "fern", cents: 2496 },
        { userId: "leo", cents: 440 },
      ],
    });
  });

  it("writes each creator's statement, with no small count and never who", () => {
    const rosa = creatorStatementOf(
      "c1-rosa",
      month,
      shared.players.filter(({ creatorUserId }) => creatorUserId === "c1-rosa"),
    );
    expect(rosa).toEqual({
      month,
      creatorUserId: "c1-rosa",
      cents: 142,
      lines: [
        { key: "clips:fern:moss", studioUserId: "fern", gameId: "moss", cents: 76, players: "few" },
        { key: "streams:fern:moss", studioUserId: "fern", gameId: "moss", cents: 66, players: "few" },
      ],
    });
    expect(JSON.stringify(rosa)).not.toMatch(/m2|m3|playerUserId/);
    expect(
      creatorStatementOf(
        "c2-kai",
        month,
        shared.players.filter(({ creatorUserId }) => creatorUserId === "c2-kai"),
      ),
    ).toMatchObject({
      cents: 157,
      lines: [
        { key: "clips:fern:bog", cents: 82 },
        { key: "clips:fern:moss", cents: 75 },
      ],
    });
  });

  it("comes out as the mockup draws it: $64.40, and $19.07 for 11 of 26 players", () => {
    const drawn = share(studio("fern", { moss: 64_400 }), [
      ...brought("rosaplays", "moss", people("r", 11)),
      ...brought("c-ann", "moss", people("a", 8)),
      ...brought("c-ben", "moss", people("b", 4)),
      ...brought("c-cat", "moss", people("c", 3)),
      ...brought("c-dan", "moss", people("d", 7), "stream"),
      ...brought("c-eve", "moss", people("e", 5), "stream"),
    ]);
    // Clips have 4,508, which is 173.38 a player: 1,907.23, 1,387.08, 693.54 and 520.15. Streams have 1,932, which is 161 a player.
    expect(earned(drawn)).toEqual({
      rosaplays: 1907,
      "c-ann": 1387,
      "c-ben": 694,
      "c-cat": 520,
      "c-dan": 1127,
      "c-eve": 805,
    });
    expect(drawn.studios).toMatchObject([{ cents: 6440n }]);
    const lines = (creatorUserId: string) =>
      creatorStatementOf(
        creatorUserId,
        month,
        drawn.players.filter(player => player.creatorUserId === creatorUserId),
      ).lines;
    expect(lines("rosaplays")).toEqual([
      { key: "clips:fern:moss", studioUserId: "fern", gameId: "moss", cents: 1907, players: 11 },
    ]);
    expect(lines("c-ann")).toMatchObject([{ cents: 1387, players: "few" }]);
  });
});

describe("a game's part", () => {
  const all = { percent: 10, clips: 50 };

  it("stays with the studio when nobody was brought", () => {
    expect(share(studio("fern", { moss: 2000 }), [])).toEqual({
      players: [],
      studios: [
        { makerUserId: "fern", percent: 10, cents: 0n, games: [{ gameId: "moss", madeCents: 2000n, cents: 0n }] },
      ],
    });
  });

  it("is split between clips and streams, and is all one side's when the other brought nobody", () => {
    const clip = brought("rosa", "moss", ["m1"]),
      stream = brought("kai", "moss", ["m2"], "stream");
    for (const [clips, forClips, forStreams] of [
      [30, 54, 127],
      [50, 90, 91],
      [70, 126, 55],
    ] as const)
      expect(
        cents(share(studio("fern", { moss: 1810 }), [...clip, ...stream], { deal: { percent: 10, clips } })),
      ).toEqual({ "moss m1": forClips, "moss m2": forStreams });
    expect(cents(share(studio("fern", { moss: 1810 }), clip))).toEqual({ "moss m1": 181 });
    expect(cents(share(studio("fern", { moss: 1810 }), stream))).toEqual({ "moss m2": 181 });
  });

  it("goes by how many each brought, and the cents left over to the largest remainder", () => {
    // 100 over three players is 33.33 each: 66.67 and 33.33.
    const shared = share(
      studio("fern", { moss: 1000 }),
      [...brought("a", "moss", ["m1"]), ...brought("b", "moss", ["m2", "m3"])],
      { deal: all },
    );
    expect(earned(shared)).toEqual({ a: 33, b: 67 });
    expect(cents(shared)).toEqual({ "moss m1": 33, "moss m2": 34, "moss m3": 33 });
  });

  it("is nothing for a game that made nothing or less, and its players count at zero", () => {
    const shared = share(studio("fern", { bog: -500, moss: 1500 }, { key: "fans", cents: 500n, fans: 1 }), [
      ...brought("rosa", "bog", ["m1"]),
      ...brought("rosa", "moss", ["m2"]),
      ...brought("rosa", "hop", ["m3"]),
    ]);
    expect(cents(shared)).toEqual({ "bog m1": 0, "hop m3": 0, "moss m2": 150 });
    expect(shared.studios[0]!.games).toEqual([
      { gameId: "bog", madeCents: -500n, cents: 0n },
      { gameId: "hop", madeCents: 0n, cents: 0n },
      { gameId: "moss", madeCents: 1500n, cents: 150n },
    ]);
  });

  it("is never, with the others, more than the same percent of the studio's whole month", () => {
    // One game made $100.00 and the other lost $95.00 to disputes. The month is $5.00, so creators get $0.50 of it and not $10.00.
    expect(
      share(studio("fern", { a: 10_000, b: -9500 }), brought("rosa", "a", people("m", 6))).studios[0],
    ).toMatchObject({ cents: 50n, games: [{ madeCents: 10_000n, cents: 50n }, { cents: 0n }] });
    const players = [...brought("rosa", "bog", people("b", 2)), ...brought("rosa", "moss", people("m", 4))];
    const after = (fix: bigint, percent = 10) =>
      share(studio("fern", { bog: 5000, moss: 10_000 }, { key: "fix:one", cents: fix }), players, {
        deal: { percent, clips: 70 },
      }).studios[0];
    // The month came to 1,000, and 10% of the games' 15,000 would be 1,500. So it is 100: 33.33 and 66.67, each rounded down.
    expect(after(-14_000n)).toMatchObject({
      cents: 99n,
      games: [
        { madeCents: 5000n, cents: 33n },
        { madeCents: 10_000n, cents: 66n },
      ],
    });
    expect(after(-14_000n, 20)).toMatchObject({ cents: 199n, games: [{ cents: 66n }, { cents: 133n }] });
    for (const fix of [-15_000n, -20_000n]) expect(after(fix)).toMatchObject({ cents: 0n });
    // A fix that adds to the month adds nothing for creators. Only each payment's own limit is left: 188 for each of two, and of four.
    expect(after(15_000n)).toMatchObject({ cents: 1128n, games: [{ cents: 376n }, { cents: 752n }] });
  });

  it("leaves out what is the studio's and no game's", () => {
    const month = studio(
      "fern",
      { moss: 1500 },
      { key: "fans", cents: 900n, fans: 2 },
      { key: "fix:one", cents: 700n },
      { key: "fan-back:one", cents: -100n },
    );
    expect(share(month, brought("rosa", "moss", ["m1"])).studios[0]).toMatchObject({
      cents: 150n,
      games: [{ gameId: "moss", madeCents: 1500n, cents: 150n }],
    });
    // A lost dispute on an extra is that game's.
    expect(
      share(
        studio("fern", { moss: 1500 }, { key: "dispute:one", gameId: "moss", cents: -300n }),
        brought("rosa", "moss", ["m1"]),
      ).studios[0],
    ).toMatchObject({ cents: 120n });
  });

  it("is by each studio's own deal", () => {
    const [mine] = brought("rosa", "moss", ["m1"]),
      theirs = { ...brought("rosa", "hop", ["m1"])[0]!, studioUserId: "hopper" };
    const { studios, players } = shareCreators({
      studios: [studio("fern", { moss: 500 }), studio("hopper", { hop: 500 }), studio("ada", { sky: 500 })],
      deals: new Map([
        ["hopper", { percent: 20, clips: 50 }],
        ["fern", { percent: 5, clips: 50 }],
        ["ada", { percent: 0, clips: 50 }],
      ]),
      players: [mine!, theirs],
      payments: new Map([["pay-m1", { poolCents: 470n, broughtCents: new Map() }]]),
    });
    expect(studios.map(({ makerUserId, cents }) => [makerUserId, cents])).toEqual([
      ["fern", 25n],
      ["hopper", 100n],
    ]);
    expect(creatorStatementOf("rosa", toMonth("2027-03"), players)).toMatchObject({
      cents: 125,
      lines: [
        { key: "clips:hopper:hop", cents: 100 },
        { key: "clips:fern:moss", cents: 25 },
      ],
    });
  });
});

describe("what one payment can bring", () => {
  const big = studio("fern", { moss: 200_000 }),
    one = brought("rosa", "moss", ["m1"]);

  it("is $1.88 of $9.99 for one creator, however much the game made, and the rest stays with the studio", () => {
    expect(share(big, one).studios).toMatchObject([{ cents: 188n, games: [{ madeCents: 200_000n, cents: 188n }] }]);
    // Part of a cent is nobody's.
    expect(share(big, one, { put: 472n }).studios).toMatchObject([{ cents: 188n }]);
    expect(cents(share(big, [...one, ...brought("kai", "moss", ["m2"])]))).toEqual({ "moss m1": 188, "moss m2": 188 });
  });

  it("is $2.35 for all creators together", () => {
    // Rosa wants 100 and Kai 370, which is 188 at most. The 288 are cut to 235: 81.60 and 153.40, each rounded down in a game of its own.
    const a = brought("rosa", "a", ["m1"]),
      b = brought("kai", "b", ["m1"]);
    expect(cents(share(studio("fern", { a: 1000, b: 3700 }), [...a, ...b]))).toEqual({ "a m1": 81, "b m1": 153 });
    // Three who want 1,000 each: 188 each, and a third of 235 is left.
    const all = [...a, ...b, ...brought("ann", "c", ["m1"])];
    expect(cents(share(studio("fern", { a: 10_000, b: 10_000, c: 10_000 }), all))).toEqual({
      "a m1": 78,
      "b m1": 78,
      "c m1": 78,
    });
  });

  it("gives a member who brings themselves, month after month, the same $1.88 and never more", () => {
    // One payment that covers play in two months, and a new game in each, all from the clips of their own second account.
    const first = share(
      studio("fern", { a: 200_000, b: 200_000 }),
      ["a", "b"].flatMap(gameId => brought("second", gameId, ["m1"])),
    );
    expect(earned(first)).toEqual({ second: 188 });
    expect(cents(share(big, brought("second", "moss", ["m1"]), { used: { m1: { second: 188n } } }))).toEqual({
      "moss m1": 0,
    });
  });

  it("counts what it brought in earlier months", () => {
    // Paid in December and played in both months. What Rosa had leaves less of her 188, and what anyone had leaves less of the 235.
    for (const [rosa, kai, left] of [
      [0n, 0n, 188],
      [100n, 0n, 88],
      [187n, 0n, 1],
      [188n, 0n, 0],
      [470n, 0n, 0],
      [0n, 47n, 188],
      [0n, 100n, 135],
      [0n, 188n, 47],
      [0n, 235n, 0],
      [100n, 100n, 35],
      [188n, 47n, 0],
    ] as const)
      expect(cents(share(big, one, { used: { m1: { rosa, kai } } })), `${rosa} and ${kai}`).toEqual({
        "moss m1": left,
      });
  });

  it("is over all its games together", () => {
    const games = ["a", "b", "c", "d", "e", "f"],
      shared = share(
        studio("fern", Object.fromEntries(games.map(gameId => [gameId, 10_000]))),
        games.flatMap(gameId => brought("rosa", gameId, ["m1"])),
      );
    // 31.33 in each of six.
    expect(Object.values(cents(shared))).toEqual([31, 31, 31, 31, 31, 31]);
  });

  it("is made smaller by the same proportion in each game", () => {
    // 100 and 370 come to 470, and there is 40% of that.
    expect(
      cents(
        share(
          studio("fern", { a: 1000, b: 3700 }),
          ["a", "b"].flatMap(gameId => brought("rosa", gameId, ["m1"])),
        ),
      ),
    ).toEqual({ "a m1": 40, "b m1": 148 });
  });

  it("never gets a cent more in the last of three games", () => {
    // Each game has 499 for three players, 166.33 each. One cent is left over in every game, and m1 has the largest remainder.
    const games = ["a", "b", "c"],
      month = studio("fern", { a: 4990, b: 4990, c: 4990 });
    const from = (creatorOf: (gameId: string) => string) =>
      share(
        month,
        games.flatMap(gameId => brought(creatorOf(gameId), gameId, ["m1", `m2${gameId}`, `m3${gameId}`])),
        { put: 472n },
      );
    // All by Rosa: m1 brings her 188 of the 472, 62.67 in each.
    const one = from(() => "rosa");
    expect(cents(one)).toEqual({
      "a m1": 63,
      "a m2a": 166,
      "a m3a": 166,
      "b m1": 63,
      "b m2b": 166,
      "b m3b": 166,
      "c m1": 62,
      "c m2c": 167,
      "c m3c": 166,
    });
    expect(one.studios).toMatchObject([{ cents: 1185n }]);
    // Each game by another creator: nobody is at their 188, and all three have 236 between them, 78.67 in each.
    const three = from(gameId => `of-${gameId}`);
    expect(cents(three)).toEqual({
      "a m1": 79,
      "a m2a": 166,
      "a m3a": 166,
      "b m1": 79,
      "b m2b": 166,
      "b m3b": 166,
      "c m1": 78,
      "c m2c": 167,
      "c m3c": 166,
    });
    expect(three.studios).toMatchObject([{ cents: 1233n }]);
  });

  it("leaves a cent that has no room with the studio", () => {
    // Two payments that can bring 189, so 94.5 in each of two games. The odd cent of each game is the lower creator's, whose payment has room for one.
    const shared = share(
      studio("fern", { a: 10_000, b: 10_000 }),
      ["a", "b"].flatMap(gameId => [...brought("c1", gameId, ["m1"]), ...brought("c2", gameId, ["m2"])]),
      { put: 473n },
    );
    expect(cents(shared)).toEqual({ "a m1": 95, "a m2": 94, "b m1": 94, "b m2": 94 });
    expect(shared.studios).toMatchObject([{ cents: 377n }]);
  });
});

it("gives the same cents in whatever order the facts come", () => {
  const games = { a: 7331, b: 4990, c: 999 },
    players = Object.keys(games).flatMap(gameId => [
      ...brought("c1", gameId, ["m1", "m2"]),
      ...brought("c2", gameId, ["m3"]),
      ...brought("c2", gameId, ["m4", "m5"], "stream"),
    ]);
  const month = studio("fern", games);
  expect(share({ ...month, lines: month.lines.toReversed() }, players.toReversed())).toEqual(share(month, players));
});

it("refuses facts that can't be", () => {
  const [one] = brought("rosa", "moss", ["m1"]),
    month: CreatorMonth = {
      studios: [studio("fern", { moss: 1000 })],
      deals: new Map([["fern", TEN]]),
      players: [one!],
      payments: new Map([["pay-m1", { poolCents: 470n, broughtCents: new Map() }]]),
    };
  expect(shareCreators(month).players).toHaveLength(1);
  const wrong: Partial<CreatorMonth>[] = [
    { players: [one!, { ...one!, creatorUserId: "kai" }] },
    { players: [one!, { ...one!, playerUserId: "m2" }] },
    { payments: new Map() },
    { deals: new Map() },
    { deals: new Map([["fern", { percent: 0, clips: 70 }]]) },
  ];
  for (const change of wrong) expect(() => shareCreators({ ...month, ...change })).toThrow(RangeError);
});

describe("a creator's statement", () => {
  const month = toMonth("2027-04");

  const turned = (kind: TurnedPlayer["kind"], playerUserId: string, cents: bigint): TurnedPlayer => ({
    kind,
    creatorUserId: "rosa",
    playerUserId,
    cents,
  });

  it("takes back players whose payment was given back, and gives back those who paid after all, in one line each that names no game", () => {
    expect(
      creatorStatementOf(
        "rosa",
        month,
        [],
        [turned("player_again", "m1", 76n), turned("player_back", "m2", 188n), turned("player_back", "m3", 100n)],
      ),
    ).toEqual({
      month,
      creatorUserId: "rosa",
      cents: -212,
      lines: [
        { key: "players-back", cents: -288, players: "few" },
        { key: "players-again", cents: 76, players: "few" },
      ],
    });
  });

  it("says how many only from 10 players, and counts someone once who turned in two games", () => {
    const clips = (count: number) =>
      creatorStatementOf(
        "rosa",
        month,
        share(studio("fern", { moss: 1000 }), brought("rosa", "moss", people("m", count))).players,
      ).lines[0]!.players;
    expect([clips(1), clips(9), clips(10)]).toEqual(["few", "few", 10]);
    const back = people("m", 9).map(player => turned("player_back", player, 5n));
    expect(creatorStatementOf("rosa", month, [], [...back, turned("player_back", "m00", 7n)]).lines).toEqual([
      { key: "players-back", cents: -52, players: "few" },
    ]);
    expect(creatorStatementOf("rosa", month, [], [...back, turned("player_back", "m09", 7n)]).lines).toEqual([
      { key: "players-back", cents: -52, players: 10 },
    ]);
  });

  it("counts players who brought nothing", () => {
    const { players } = share(studio("fern", { moss: 0 }), brought("rosa", "moss", ["m1", "m2"]));
    expect(creatorStatementOf("rosa", month, players)).toMatchObject({
      cents: 0,
      lines: [{ key: "clips:fern:moss", cents: 0, players: "few" }],
    });
  });

  it("refuses someone else's players, and one who turned with nothing or less", () => {
    const { players } = share(studio("fern", { moss: 1000 }), brought("rosa", "moss", ["m1"]));
    expect(() => creatorStatementOf("kai", month, players)).toThrow(RangeError);
    expect(() => creatorStatementOf("kai", month, [], [turned("player_back", "m1", 76n)])).toThrow(RangeError);
    for (const cents of [0n, -235n])
      expect(() => creatorStatementOf("rosa", month, [], [turned("player_back", "m1", cents)])).toThrow(RangeError);
  });
});
