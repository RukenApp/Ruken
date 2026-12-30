import { expect, it } from "bun:test";
import { addMonths, toMonth } from "../../../src/features/money/calendar.ts";
import {
  creatorStatementOf,
  shareCreators,
  type BroughtPlayer,
  type PoolDeal,
} from "../../../src/features/money/creators.ts";
import type { MoneyLine, StudioMonth } from "../../../src/features/money/month.ts";

// 10,000 made-up months of creator pay, in four runs. Payments cover play in two months and in several games, games lose money, and
// studios have less than their games made. What each player should bring, and each creator get, is worked out here a second time, in
// plain fractions.

const STUDIOS = ["ada", "fern", "leo"],
  CREATORS = ["c1", "c2", "c3", "c4"],
  MEMBERS = Array.from({ length: 9 }, (_, at) => `m${at}`),
  GAMES = ["1", "2", "3"];
/** What a payment can bring all creators, and one of them, of what it put in. The numbers are kept in creators.test.ts too. */
const mostOf = (poolCents: bigint) => poolCents / 2n,
  mostForOne = (poolCents: bigint) => (poolCents * 2n) / 5n;
const total = (rows: readonly { cents: bigint }[]) => rows.reduce((all, { cents }) => all + cents, 0n);

function keepMonths(seed: number, months: number) {
  let state = seed;
  const next = (below: number) => ((state = (Math.imul(state, 1_664_525) + 1_013_904_223) >>> 0) >>> 8) % below;
  const pick = <T>(list: readonly T[]) => list[next(list.length)]!;
  const shuffled = <T>(list: readonly T[]) =>
    list
      .map(one => ({ one, at: next(1_000_000) }))
      .sort((a, b) => a.at - b.at)
      .map(({ one }) => one);

  /** The payment each member has now, and what it brought so far by a count of our own. */
  const paid = new Map<
    string,
    { id: string; poolCents: bigint; usedCents: bigint; by: Map<string, bigint>; until: number }
  >();
  let made = 0;
  const seen = {
    cut: 0,
    cutForOne: 0,
    cutForOneAndAll: 0,
    usedBefore: 0,
    usedUp: 0,
    twoStudios: 0,
    gameBelowZero: 0,
    shortStudio: 0,
    emptyStudio: 0,
    nobody: 0,
    oddCents: 0,
  };

  for (let now = 0; now < months; now++) {
    const month = addMonths(toMonth("2027-01"), now),
      deals = new Map<string, PoolDeal>(),
      studios: StudioMonth[] = [],
      players: BroughtPlayer[] = [];
    for (const userId of MEMBERS)
      if ((paid.get(userId)?.until ?? 0) <= now)
        paid.set(userId, {
          id: `p${made++}`,
          poolCents: BigInt(pick([470, 470, 471, 235, 3])),
          usedCents: 0n,
          by: new Map(),
          until: now + 1 + next(2),
        });

    for (const makerUserId of STUDIOS) {
      const lines: MoneyLine[] = [];
      for (const game of GAMES)
        if (next(5)) {
          const gameId = `${makerUserId}-${game}`;
          lines.push({ key: `pool:${gameId}`, gameId, cents: BigInt(next(pick([50, 3000, 60_000]))) });
          if (!next(6)) lines.push({ key: `dispute:${gameId}`, gameId, cents: -BigInt(next(4000)) });
        }
      if (!next(3)) lines.push({ key: "fans", cents: BigInt(next(500)) });
      if (!next(4)) lines.push({ key: "fix:one", cents: -((total(lines) * BigInt(80 + next(30))) / 100n) });
      if (lines.length) studios.push({ makerUserId, lines, rules: new Set() });
      if (!next(5)) continue;
      deals.set(makerUserId, { percent: pick([5, 10, 15, 20]), clips: pick([30, 50, 70]) });
      for (const game of GAMES)
        for (const playerUserId of MEMBERS)
          if (!next(6))
            players.push({
              gameId: `${makerUserId}-${game}`,
              playerUserId,
              creatorUserId: pick(CREATORS),
              studioUserId: makerUserId,
              postId: "post",
              kind: next(3) ? "clip" : "stream",
              moneyInId: paid.get(playerUserId)!.id,
            });
    }

    const payments = new Map(
      [...paid.values()].map(({ id, poolCents, by }) => [id, { poolCents, broughtCents: new Map(by) }]),
    );
    const shared = shareCreators({ studios, deals, players, payments });
    expect(
      shareCreators({
        studios: shuffled(studios).map(studio => ({ ...studio, lines: shuffled(studio.lines) })),
        deals: new Map(shuffled([...deals])),
        players: shuffled(players),
        payments,
      }),
    ).toEqual(shared);

    // Everyone brought is counted, once, and nothing about them changed but their cents.
    const keyOf = ({ gameId, playerUserId }: BroughtPlayer) => `${gameId} ${playerUserId}`,
      centsOf = new Map(shared.players.map(player => [keyOf(player), player.cents]));
    expect(shared.players).toEqual(
      players
        .toSorted((a, b) => (keyOf(a) < keyOf(b) ? -1 : 1))
        .map(player => ({ ...player, cents: centsOf.get(keyOf(player))! })),
    );
    expect(shared.players.filter(({ cents }) => cents < 0n)).toEqual([]);

    // What each side has, by the rule and not by the code.
    const sideOf = (one: BroughtPlayer) => `${one.gameId} ${one.kind}`,
      bySide = Map.groupBy(shared.players, sideOf),
      has = new Map<string, bigint>();
    for (const [makerUserId, { percent, clips }] of deals) {
      const lines = studios.find(studio => studio.makerUserId === makerUserId)?.lines ?? [],
        all = total(lines);
      const parts = GAMES.map(game => {
        const gameId = `${makerUserId}-${game}`,
          cents = total(lines.filter(line => line.gameId === gameId));
        if (cents < 0n) seen.gameBelowZero++;
        return { gameId, cents: cents > 0n ? (cents * BigInt(percent)) / 100n : 0n };
      });
      // Together the parts are never more than the deal's percent of the whole month.
      const wanted = total(parts),
        most = all > 0n ? (all * BigInt(percent)) / 100n : 0n,
        short = wanted > most;
      if (short) seen[all > 0n ? "shortStudio" : "emptyStudio"]++;
      for (const { gameId, cents } of parts) {
        const part = short ? (cents * most) / wanted : cents,
          hasClips = bySide.has(`${gameId} clip`),
          hasStreams = bySide.has(`${gameId} stream`);
        const forClips = hasClips && hasStreams ? (part * BigInt(clips)) / 100n : hasClips ? part : 0n;
        if (hasClips) has.set(`${gameId} clip`, forClips);
        if (hasStreams) has.set(`${gameId} stream`, part - forClips);
        if (part && !hasClips && !hasStreams) seen.nobody++;
      }
      // No studio gives more than that, and its games add up to what it gave.
      const given = shared.studios.find(studio => studio.makerUserId === makerUserId)!;
      expect(given.cents <= most).toBe(true);
      expect(total(given.games)).toBe(given.cents);
      expect(total(shared.players.filter(({ studioUserId }) => studioUserId === makerUserId))).toBe(given.cents);
    }
    expect(total(shared.studios)).toBe(total(shared.players));

    // No payment brings more than it may, over all games and all its months, and each player has their part, rounded down or up.
    const cut = new Set<string>(),
      exact = new Map<string, number>();
    for (const payment of paid.values()) {
      const rows = shared.players.filter(({ moneyInId }) => moneyInId === payment.id),
        most = mostOf(payment.poolCents) - payment.usedCents;
      const whole = rows.map(row => Number(has.get(sideOf(row))!) / bySide.get(sideOf(row))!.length),
        add = (all: number, part: number) => all + part;
      // First each creator's own limit, and then the one of all of them.
      const shrunk = (wanted: number, left: bigint) => (wanted > Number(left) + 1e-6 ? Number(left) / wanted : 1);
      const forOne = new Map(
        [
          ...Map.groupBy(
            rows.map((row, at) => ({ creator: row.creatorUserId, part: whole[at]! })),
            ({ creator }) => creator,
          ),
        ].map(([creator, theirs]) => [
          creator,
          shrunk(
            theirs.map(({ part }) => part).reduce(add, 0),
            mostForOne(payment.poolCents) - (payment.by.get(creator) ?? 0n),
          ),
        ]),
      );
      const parts = rows.map((row, at) => whole[at]! * forOne.get(row.creatorUserId)!),
        smaller = shrunk(parts.reduce(add, 0), most),
        one = [...forOne.values()].some(part => part < 1);
      if (one) {
        for (const row of rows) if (forOne.get(row.creatorUserId)! < 1) cut.add(sideOf(row));
        seen[smaller < 1 ? "cutForOneAndAll" : "cutForOne"]++;
      }
      if (smaller < 1) {
        for (const row of rows) cut.add(sideOf(row));
        seen.cut++;
        if (payment.usedCents) seen[most ? "usedBefore" : "usedUp"]++;
        if (new Set(rows.map(({ studioUserId }) => studioUserId)).size > 1) seen.twoStudios++;
      }
      rows.forEach((row, at) => {
        exact.set(keyOf(row), parts[at]! * smaller);
        expect(Math.abs(Number(row.cents) - parts[at]! * smaller)).toBeLessThanOrEqual(1 + 1e-6);
      });
      payment.usedCents += total(rows);
      expect(payment.usedCents <= mostOf(payment.poolCents)).toBe(true);
      for (const { creatorUserId, cents } of rows)
        payment.by.set(creatorUserId, (payment.by.get(creatorUserId) ?? 0n) + cents);
      for (const cents of payment.by.values()) expect(cents <= mostForOne(payment.poolCents)).toBe(true);
    }

    // A side gives all it has, unless a payment on it is at its limit.
    const byId = new Map([...paid.values()].map(payment => [payment.id, payment]));
    const isFull = ({ moneyInId, creatorUserId }: BroughtPlayer) => {
      const { poolCents, usedCents, by } = byId.get(moneyInId)!;
      return usedCents === mostOf(poolCents) || by.get(creatorUserId) === mostForOne(poolCents);
    };
    for (const [side, rows] of bySide) {
      const gave = total(rows),
        all = has.get(side)!;
      expect(gave <= all).toBe(true);
      // Each creator gets what their players' parts come to, within a cent. Only a payment at its limit can leave out a cent more, and only one.
      for (const [creatorUserId, theirs] of Map.groupBy(rows, row => row.creatorUserId)) {
        const off = Number(total(theirs)) - theirs.reduce((sum, row) => sum + exact.get(keyOf(row))!, 0);
        expect(off, `${side} ${creatorUserId}`).toBeLessThanOrEqual(1 + 1e-6);
        expect(off, `${side} ${creatorUserId}`).toBeGreaterThanOrEqual(-1 - 1e-6 - theirs.filter(isFull).length);
      }
      if (cut.has(side)) continue;
      if (all % BigInt(rows.length)) seen.oddCents++;
      expect(all - gave <= BigInt(rows.filter(isFull).length), side).toBe(true);
    }

    // The creators' statements add up to what the studios gave.
    const statements = [...Map.groupBy(shared.players, ({ creatorUserId }) => creatorUserId)].map(
      ([creatorUserId, rows]) => creatorStatementOf(creatorUserId, month, rows),
    );
    for (const { cents, lines } of statements) expect(lines.reduce((all, line) => all + line.cents, 0)).toBe(cents);
    expect(statements.reduce((all, { cents }) => all + cents, 0)).toBe(Number(total(shared.studios)));
    // One line for each side of a game a creator brought someone to. With nine members, no line may say how many.
    const lines = statements.flatMap(statement => statement.lines);
    expect(lines.length).toBe(new Set(players.map(player => `${sideOf(player)} ${player.creatorUserId}`)).size);
    expect(lines.filter(({ players: count }) => count !== "few")).toEqual([]);
  }
  return seen;
}

it.each([1, 2, 3, 4])(
  "gives creators no cent too many in 2,500 made-up months, in run %s of 4",
  run => {
    // Each kind of trouble came up, so no month was easy by chance.
    for (const [what, times] of Object.entries(keepMonths(20_261_224 + run, 2500)))
      expect(times, what).toBeGreaterThan(0);
  },
  60_000,
);
