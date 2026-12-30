import type { Month } from "./calendar.ts";
import { byText, plain, sum, type StudioMonth } from "./month.ts";
import { partOf, roundParts } from "./sums.ts";

// What a studio's games give the creators who brought them players, in one month. It comes off the top of the studio's month, before
// that is shared. Pure, so the same facts always give the same cents.

/**
 * The most a payment can bring all creators together, as a percent of what it put into the makers' pool: $2.35 of the $4.70 from
 * $9.99. It counts over every game and every month, so accounts opened to bring players cost more than they bring. The number is the
 * owner's to change, and 100 is all of it.
 */
export const MOST_BROUGHT_PERCENT = 50;
/** The same for one creator: $1.88. So a member who opens a second account, and brings themselves with its clips, gets less than a fifth of their $9.99 back. */
export const MOST_FOR_ONE_PERCENT = 40;
/**
 * The number of these two limits, which every `PlayerCounted` keeps. Once somebody was paid by them, another limit is the next number, and the
 * old ones stay in this file under theirs, so that an old month can be worked out again.
 */
export const CREATOR_RULES = 1;
/** Even a larger payment cannot raise the $1.88 and $2.35 limits of a $9.99 month. */
export const MOST_POOL_CENTS = 470;

/** A part that is made smaller is kept in billionths of a cent, rounded down, as the pool's are. */
const FINE = 1_000_000_000n;

/** What a studio agreed to give: this percent of what its games make, and of that, this percent for fan clips. Streams have the rest. */
export interface PoolDeal {
  percent: number;
  clips: number;
}

/** Someone new to a game, who came from a post and has played long enough. They count once for a game, ever. */
export interface BroughtPlayer {
  gameId: string;
  playerUserId: string;
  creatorUserId: string;
  studioUserId: string;
  postId: string;
  kind: "clip" | "stream";
  /**
   * The payment that covers the day they had played long enough. When two cover it, that is the one whose days start first, and of two
   * that start together the lower id, as `store/months.ts` has it. So a player never comes here twice.
   */
  moneyInId: string;
}
export type CountedPlayer = BroughtPlayer & { cents: bigint };

export interface CreatorMonth {
  /** Each studio's month, before creators: without its `creators` line, and without `creators-back`, or what came back would be shared again. */
  studios: readonly StudioMonth[];
  /** The studios that give creators something this month, by the maker's id. */
  deals: ReadonlyMap<string, PoolDeal>;
  players: readonly BroughtPlayer[];
  /**
   * What each player's payment put into the makers' pool, and what it has brought each creator already, by their id, in every month. One
   * for longer than a month counts by one month's part of what it put in.
   */
  payments: ReadonlyMap<string, { poolCents: bigint; broughtCents: ReadonlyMap<string, bigint> }>;
}

export interface CreatorShares {
  /** Every player, also at 0 cents, by game and then by id. */
  players: CountedPlayer[];
  /** Each studio with a deal, by id: what each of its games made, and what of that went to creators. */
  studios: {
    makerUserId: string;
    percent: number;
    cents: bigint;
    games: { gameId: string; madeCents: bigint; cents: bigint }[];
  }[];
}

/** The fan clips of one game, or its streams: what there is for them, and who they brought. */
interface Side {
  gameId: string;
  cents: bigint;
  players: readonly BroughtPlayer[];
}

/** What a payment can still bring, to one creator or to all: the whole cents left, and how much of what its parts come to is kept. */
interface Limit {
  room: bigint;
  wanted: bigint;
  kept: bigint;
}
/** `wanted` and `kept` are in `whole`ths of a cent, so that no part of a cent is lost on the way. */
function limitOf(most: bigint, wanted: bigint, whole: bigint): Limit {
  const room = most > 0n ? most : 0n;
  return { room, wanted, kept: wanted > room * whole ? room * whole : wanted };
}

/** What each game made. Fans and fixes are the studio's and no game's, so their lines name none. */
function madeBy(lines: StudioMonth["lines"]): Map<string, bigint> {
  const made = new Map<string, bigint>();
  for (const { gameId, cents } of lines) if (gameId !== undefined) made.set(gameId, (made.get(gameId) ?? 0n) + cents);
  return made;
}

/**
 * The percent of what each game made. Together they are never more than the same percent of the studio's whole month, which also has what
 * other games and fixes lost: past that each is smaller by the same proportion. So a studio that gives 10% never gives more of its month.
 */
function partsOf(made: ReadonlyMap<string, bigint>, percent: number, month: bigint): Map<string, bigint> {
  const parts = [...made].map(([gameId, cents]) => [gameId, cents > 0n ? partOf(cents, percent) : 0n] as const);
  const wanted = sum(parts.map(([, cents]) => cents)),
    most = month > 0n ? partOf(month, percent) : 0n;
  return new Map(wanted > most ? parts.map(([gameId, cents]) => [gameId, (cents * most) / wanted]) : parts);
}

/** A side that brought nobody leaves its part to the other. */
function sidesOf(gameId: string, cents: bigint, clipsPercent: number, players: readonly BroughtPlayer[]): Side[] {
  const clips = players.filter(({ kind }) => kind === "clip"),
    streams = players.filter(({ kind }) => kind === "stream");
  const forClips = !streams.length ? cents : clips.length ? partOf(cents, clipsPercent) : 0n;
  return [
    { gameId, cents: forClips, players: clips },
    { gameId, cents: cents - forClips, players: streams },
  ].filter(side => side.players.length);
}

/**
 * Shares one month's creator money. In each game, clips and streams each have a side, shared equally by the players it brought. No
 * payment brings one creator more than `MOST_FOR_ONE_PERCENT` allows, or all of them more than `MOST_BROUGHT_PERCENT` does, and what
 * nobody gets stays with the studio.
 */
export function shareCreators({ studios, deals, players, payments }: CreatorMonth): CreatorShares {
  if (new Set(players.map(({ gameId, playerUserId }) => `${gameId} ${playerUserId}`)).size < players.length)
    throw new RangeError("A player is counted twice for one game");
  if (players.some(({ studioUserId }) => !deals.get(studioUserId)?.percent))
    throw new RangeError("A player was brought to a studio that gives creators nothing");

  const monthOf = new Map(studios.map(studio => [studio.makerUserId, studio])),
    playersOf = Map.groupBy(players, ({ studioUserId }) => studioUserId);
  const sides: Side[] = [];
  const given = [...deals]
    .filter(([, { percent }]) => percent)
    .sort(([a], [b]) => byText(a, b))
    .map(([makerUserId, { percent, clips }]) => {
      const lines = monthOf.get(makerUserId)?.lines ?? [],
        theirs = Map.groupBy(playersOf.get(makerUserId) ?? [], ({ gameId }) => gameId);
      const made = madeBy(lines),
        parts = partsOf(made, percent, sum(lines.map(({ cents }) => cents)));
      for (const [gameId, brought] of theirs) sides.push(...sidesOf(gameId, parts.get(gameId) ?? 0n, clips, brought));
      return { makerUserId, percent, made };
    });
  // The order the cents left over are given in. The sort keeps a game's clips before its streams.
  sides.sort((a, b) => byText(a.gameId, b.gameId));

  // What each payment can still bring each creator, and then all of them, of what the first limits leave.
  const inSides = Map.groupBy(
    sides.flatMap(side => side.players.map(player => ({ side, player }))),
    ({ player }) => player.moneyInId,
  );
  const limits = new Map(
    [...inSides].map(([id, rows]) => {
      const payment = payments.get(id);
      if (!payment) throw new RangeError("A player's payment is missing");
      if (rows.some(({ player }) => player.playerUserId !== rows[0]!.player.playerUserId))
        throw new RangeError("A payment is of two players");
      const { poolCents, broughtCents } = payment,
        whole = rows.reduce((all, { side }) => all * BigInt(side.players.length), 1n);
      const each = new Map(
        [...Map.groupBy(rows, ({ player }) => player.creatorUserId)].map(([creatorUserId, theirs]) => [
          creatorUserId,
          limitOf(
            partOf(poolCents, MOST_FOR_ONE_PERCENT) - (broughtCents.get(creatorUserId) ?? 0n),
            sum(theirs.map(({ side }) => (side.cents * whole) / BigInt(side.players.length))),
            whole,
          ),
        ]),
      );
      return [
        id,
        {
          each,
          all: limitOf(
            partOf(poolCents, MOST_BROUGHT_PERCENT) - sum(broughtCents.values()),
            sum([...each.values()].map(({ kept }) => kept)),
            whole,
          ),
        },
      ] as const;
    }),
  );
  const limitsOn = ({ moneyInId, creatorUserId }: BroughtPlayer) => {
    const { each, all } = limits.get(moneyInId)!;
    return [each.get(creatorUserId)!, all] as const;
  };

  /** One player's part of a side, in billionths of a cent times the players of that side: so what isn't made smaller is exact, and a third of a cent stays a third. */
  function partIn({ cents, players: { length } }: Side, player: BroughtPlayer): bigint {
    const [one, all] = limitsOn(player),
      wanted = one.wanted * all.wanted,
      brought = BigInt(length);
    if (one.kept === one.wanted && all.kept === all.wanted) return cents * FINE;
    return wanted ? ((cents * one.kept * all.kept * FINE) / (brought * wanted)) * brought : 0n;
  }
  // The whole cents of every part are set aside first, so a cent left over in one game never takes a payment's room in the next.
  const take = (player: BroughtPlayer, cents: bigint) => {
    for (const limit of limitsOn(player)) limit.room -= cents;
  };
  const cut = sides.map(side => {
    const whole = FINE * BigInt(side.players.length),
      parts = new Map(side.players.map(player => [player.playerUserId, partIn(side, player)]));
    for (const player of side.players) take(player, parts.get(player.playerUserId)! / whole);
    return { ...side, whole, parts };
  });

  const counted = cut
    .flatMap(({ players: brought, whole, parts }) => {
      const byCreator = Map.groupBy(brought, ({ creatorUserId }) => creatorUserId);
      const theirs = (creatorUserId: string) =>
        new Map(byCreator.get(creatorUserId)!.map(({ playerUserId }) => [playerUserId, parts.get(playerUserId)!]));
      const creators = roundParts(new Map([...byCreator.keys()].map(id => [id, sum(theirs(id).values())])), whole);
      const byId = new Map(brought.map(player => [player.playerUserId, player]));
      // What a creator got beyond their players' own whole cents goes on to those players, where their payments still have room.
      const cents = new Map(
        [...creators].flatMap(([id, total]) => [
          ...roundParts(theirs(id), whole, total, player => limitsOn(byId.get(player)!).every(({ room }) => room > 0n)),
        ]),
      );
      return brought.map((player): CountedPlayer => {
        const got = cents.get(player.playerUserId)!;
        take(player, got - parts.get(player.playerUserId)! / whole);
        return { ...player, cents: got };
      });
    })
    .sort((a, b) => byText(a.gameId, b.gameId) || byText(a.playerUserId, b.playerUserId));

  const centsOf = Map.groupBy(counted, ({ studioUserId }) => studioUserId);
  return {
    players: counted,
    studios: given.map(({ makerUserId, percent, made }) => {
      const theirs = centsOf.get(makerUserId) ?? [],
        byGame = Map.groupBy(theirs, player => player.gameId);
      const games = [...new Set([...made.keys(), ...byGame.keys()])].sort(byText);
      return {
        makerUserId,
        percent,
        cents: sum(theirs.map(({ cents }) => cents)),
        games: games.map(gameId => ({
          gameId,
          madeCents: made.get(gameId) ?? 0n,
          cents: sum((byGame.get(gameId) ?? []).map(({ cents }) => cents)),
        })),
      };
    }),
  };
}

/** A player of an earlier month whose payment was given back since, or came back after that. `cents` is above zero, and the kind says which way it goes. */
export interface TurnedPlayer {
  kind: "player_back" | "player_again";
  creatorUserId: string;
  playerUserId: string;
  cents: bigint;
}

/** How many players, as Numbers and the pulse say it: "few" is fewer than 10, because a small count can tell on one person. */
type PlayerCount = number | "few";
const told = (count: number): PlayerCount => (count < 10 ? "few" : count);

/** What is kept of one creator's month, for good. It is plain JSON, so what it must not tell, such as which players they brought, isn't in it. */
export interface CreatorStatementDocument {
  month: Month;
  creatorUserId: string;
  /** Players who turned are one line for each way. It names no game, because with a small count that would say whose money went back. */
  lines: { key: string; studioUserId?: string; gameId?: string; cents: number; players: PlayerCount }[];
  cents: number;
}

const SIDES = [
  ["clip", "clips"],
  ["stream", "streams"],
] as const;
const TURNS = [
  ["player_back", "players-back", -1n],
  ["player_again", "players-again", 1n],
] as const;

/** One creator's month: the players it counted, by game, and then those that turned. Below zero, it comes off what they earn later. */
export function creatorStatementOf(
  creatorUserId: string,
  month: Month,
  players: readonly CountedPlayer[],
  turned: readonly TurnedPlayer[] = [],
): CreatorStatementDocument {
  if ([...players, ...turned].some(player => player.creatorUserId !== creatorUserId))
    throw new RangeError("A player on this statement was brought by someone else");
  if (turned.some(({ cents }) => cents <= 0n)) throw new RangeError("A player who turned has no cents above zero");
  const games = [...Map.groupBy(players, ({ studioUserId, gameId }) => `${studioUserId}:${gameId}`)].sort(
    ([, [a]], [, [b]]) => byText(a!.gameId, b!.gameId) || byText(a!.studioUserId, b!.studioUserId),
  );
  const lines = [
    ...games.flatMap(([key, rows]) =>
      SIDES.flatMap(([kind, side]) => {
        const brought = rows.filter(player => player.kind === kind),
          { studioUserId, gameId } = rows[0]!;
        return brought.length
          ? [
              {
                key: `${side}:${key}`,
                studioUserId,
                gameId,
                cents: sum(brought.map(({ cents }) => cents)),
                players: told(brought.length),
              },
            ]
          : [];
      }),
    ),
    ...TURNS.flatMap(([kind, key, sign]) => {
      const rows = turned.filter(player => player.kind === kind);
      return rows.length
        ? [
            {
              key,
              cents: sign * sum(rows.map(({ cents }) => cents)),
              players: told(new Set(rows.map(({ playerUserId }) => playerUserId)).size),
            },
          ]
        : [];
    }),
  ];
  return {
    month,
    creatorUserId,
    lines: lines.map(line => ({ ...line, cents: plain(line.cents) })),
    cents: plain(sum(lines.map(({ cents }) => cents))),
  };
}
