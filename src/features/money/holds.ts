import { sharePool, type PoolMonth } from "./month.ts";
import { shareOut } from "./sums.ts";

// Money that waits while a person looks: how much some accounts brought to a game, what someone is still owed of a studio's month,
// and what a hold takes from each who shares it. Pure, so the page that asks and the press that holds find the same cents.

const least = (a: bigint, b: bigint) => (a < b ? a : b);
const add = (to: Map<string, bigint>, key: string, amount: bigint) => to.set(key, (to.get(key) ?? 0n) + amount);

/** Why money is held, as everyone it is taken from reads it. Nobody writes them a reason of their own: it could accuse someone, name a player or say how we look. */
export const HOLD_REASONS = ["plays", "studio", "check"] as const;
export type HoldReason = (typeof HOLD_REASONS)[number];
export const isHoldReason = (value: unknown): value is HoldReason => HOLD_REASONS.some(one => one === value);
/** The reason a hold keeps. */
export const reasonHeld = (says: string): HoldReason => (isHoldReason(says) ? says : "check");

/** What was written down of one game when its month's pool was shared. `weight` is in billionths of a cent. */
export interface SharedGame {
  gameId: string;
  seconds: number;
  weight: bigint;
  cents: bigint;
}
/** What one account brought to a game: its own payments' part, and its hours' part of the money that goes by everyone's hours. */
export interface Brought {
  userId: string;
  seconds: number;
  weight: bigint;
}

/**
 * Every account that played a game in a month, with what it brought. The month's pool is shared once more for it. Null when the shares
 * don't come out as they were written down: then nobody can say any more what each account brought.
 */
export function broughtTo(month: PoolMonth, gameId: string, kept: readonly SharedGame[]): Brought[] | null {
  const weights = new Map<string, bigint>(),
    seconds = new Map<string, number>();
  let loose = 0n;
  const { games } = sharePool(month, (game, userId, weight) => {
    if (game !== gameId) return;
    if (userId === null) loose += weight;
    else add(weights, userId, weight);
  });
  const now = new Map(games.map(game => [game.gameId, game]));
  if (
    now.size !== kept.length ||
    kept.some(one => {
      const game = now.get(one.gameId);
      return !game || game.weight !== one.weight || game.cents !== one.cents || game.seconds !== one.seconds;
    })
  )
    return null;

  const play = month.play.filter(one => one.gameId === gameId),
    everyone = play.reduce((all, one) => all + BigInt(one.seconds), 0n);
  for (const { userId, seconds: played } of play) if (played) add(weights, userId, (loose * BigInt(played)) / everyone);
  const long = month.payments.flatMap(({ userId, longPlay = [] }) =>
    longPlay.filter(one => one.gameId === gameId).map(one => ({ userId, seconds: one.seconds })),
  );
  for (const { userId, seconds: played } of [...play, ...long])
    seconds.set(userId, (seconds.get(userId) ?? 0) + played);
  return [...seconds]
    .filter(([, played]) => played)
    .map(([userId, played]) => ({ userId, seconds: played, weight: weights.get(userId) ?? 0n }))
    .sort((a, b) => (a.weight === b.weight ? (a.userId < b.userId ? -1 : 1) : a.weight > b.weight ? -1 : 1));
}

/** The part of a game's cents that some accounts brought, rounded down. */
export const broughtCents = (weights: readonly bigint[], game: Pick<SharedGame, "weight" | "cents">) =>
  game.weight > 0n ? (weights.reduce((all, weight) => all + weight, 0n) * game.cents) / game.weight : 0n;

/** An account that can be ticked. `held` is what other holds of that game and month cover of what it brought, in cents, and null when none names it. */
export interface Tickable {
  weight: bigint;
  held: number | null;
}
/** What no hold has yet of what one brought, in cents times the game's weight, so that nothing is rounded. */
const restOf = ({ weight, held }: Tickable, game: Pick<SharedGame, "weight" | "cents">) =>
  weight * game.cents - BigInt(held ?? 0) * game.weight;
/** Whether a hold can still take something of it. One that a hold named is done, unless that hold couldn't take a whole cent more that it brought. */
export const canTick = (one: Tickable, game: Pick<SharedGame, "weight" | "cents">) =>
  one.held === null || (game.weight > 0n && restOf(one, game) >= game.weight);
/** What the accounts that `canTick` brought that no hold has, rounded down once, and what of `cents` is each one's. A hold can come to less, when less is owed. */
export function tickedCents<One extends Tickable & { userId: string }>(
  ticked: readonly One[],
  game: Pick<SharedGame, "weight" | "cents">,
) {
  const rests = new Map(ticked.filter(one => canTick(one, game)).map(one => [one.userId, restOf(one, game)] as const));
  const cents = game.weight > 0n ? [...rests.values()].reduce((all, rest) => all + rest, 0n) / game.weight : 0n;
  return {
    fresh: rests.size,
    cents,
    partsOf: (cents: bigint) => (cents > 0n ? shareOut(cents, rests) : new Map<string, bigint>()),
  };
}

/** Someone who shares a studio's month: their percent on its statement, and what they are still owed of it, in cents. */
export interface HoldSharer {
  percent: number;
  owed: number;
}

/** What a hold takes from each of them: their percent of it, and never more than they are still owed. They have to come in the order of their ids, as a statement shares. */
export function holdParts(cents: bigint, people: readonly HoldSharer[]): bigint[] {
  if (cents <= 0n) return people.map(() => 0n);
  const keyOf = (at: number) => String(at).padStart(6, "0"),
    parts = shareOut(cents, new Map(people.map(({ percent }, at) => [keyOf(at), BigInt(percent)])));
  return people.map(({ owed }, at) => least(parts.get(keyOf(at))!, BigInt(owed)));
}

/** What a hold comes to: what is left of the share, or what some accounts brought when that is less, as far as it is still owed. */
export const heldCents = (left: bigint, people: readonly HoldSharer[], brought = left): number =>
  Number(holdParts(least(left, brought), people).reduce((all, part) => all + part, 0n));

/** One line of what someone is owed, above zero when it is more. It is of one studio's month, or of a payout. */
export type OwedLine = { cents: bigint } & ({ of: string } | { payout: string });

/** The oldest months are paid first, and what a month took from someone is settled by the next pay. */
function paidFrom(left: ReadonlyMap<string, bigint>, cents: bigint): Map<string, bigint> {
  const taken = new Map([...left].filter(([, part]) => part < 0n));
  let need = [...taken.values()].reduce((all, part) => all - part, cents);
  for (const key of [...left.keys()].sort()) {
    const part = least(left.get(key)!, need);
    if (part <= 0n) continue;
    taken.set(key, part);
    need -= part;
  }
  return taken;
}

/**
 * What someone is still owed of each studio's month, from all the lines there ever were, the oldest first. A payout names no month, so
 * this says which it paid. `of` starts with the month, as 2027-03, so that the oldest comes first. `paidBy` has the payouts that took some of it and didn't come back.
 */
export function stillOwed(lines: readonly OwedLine[]): {
  owed: (of: string) => bigint;
  paidBy: (of: string) => string[];
} {
  const left = new Map<string, bigint>(),
    out = new Map<string, Map<string, bigint>>();
  let all = 0n;
  for (const line of lines) {
    const { cents } = line;
    all += cents;
    if ("of" in line) add(left, line.of, cents);
    else if (cents < 0n) {
      const taken = paidFrom(left, -cents);
      for (const [key, part] of taken) add(left, key, -part);
      out.set(line.payout, taken);
    } else {
      for (const [key, part] of out.get(line.payout) ?? []) add(left, key, part);
      out.delete(line.payout);
    }
  }
  return {
    // Another month that is below zero comes off this one too.
    owed: of => {
      const most = least(left.get(of) ?? 0n, all);
      return most > 0n ? most : 0n;
    },
    paidBy: of => [...out].filter(([, taken]) => (taken.get(of) ?? 0n) > 0n).map(([payout]) => payout),
  };
}
