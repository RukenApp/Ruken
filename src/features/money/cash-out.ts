// What Ruken can cash out of its own share (section 8.4). Nothing here reads or writes anything.

/** Who Ruken is to the provider: whose bank it answers with, and who a cash-out goes to. No account has this id. */
export const RUKEN = "ruken";
/** A cash-out, and where Ruken's money goes. Each is a kind of ask, and what its lines in the Record are about. */
export const CASH_ASK = "money_cash_out",
  WAY_ASK = "money_way";

/** What the books say, in cents. Each is zero or more, but for `earned`. */
export interface RukenBooks {
  /** Ruken's part of every final month, and what Ruken paid for in them. */
  earned: bigint;
  spent: bigint;
  /** What months that aren't final yet lost so far. One that is above zero makes up for none of it. */
  lost: bigint;
  /** What Ruken cashed out before, with what is on its way. */
  drawn: bigint;
  /** What others owe Ruken: makers below zero, also on a closed account, where it may stay for good, studios that lost money in a month that isn't final, and what a maker would owe if a payout nobody answers about went after all. */
  owing: bigint;
  /** What the provider holds, by our books. */
  held: bigint;
  /** What makers are owed, whether or not it is shared out yet. Someone below zero takes nothing off what the others are owed. */
  makers: bigint;
  /** What waits in payments for longer than 31 days, and isn't anybody's yet. */
  later: bigint;
  /** The rest that isn't Ruken's: tax, and what is on its way to someone. */
  rest: bigint;
  /** What the provider may still take for sending: once for this cash-out, and once for everyone who is owed and each payout whose fee isn't known yet. */
  fees: bigint;
}
/**
 * What one payout is taken to cost while the provider has named no fee yet, in cents. After that it is the largest one it ever took. This is a guess: put its price here once Ruken has it in writing.
 */
export const FIRST_FEE_CENTS = 100;
/** What the owner keeps back, in cents. */
export interface Reserve {
  costsCents: bigint;
  backCents: bigint;
}

/** `readyCents` is what can be asked for. `lessCents` is what Ruken's part is more than what is held for it, and `shortCents` how much Ruken has to earn before anything is ready. */
export interface RukenReady {
  readyCents: bigint;
  lessCents: bigint;
  shortCents: bigint;
}
const least = (a: bigint, b: bigint) => (a < b ? a : b),
  atLeast0 = (cents: bigint) => (cents > 0n ? cents : 0n);

/**
 * Ruken's part of final months, less what it paid for, what open months lost, what others owe it, what it cashed out before and what the owner keeps back. A debt is money that Ruken put in
 * already and may never see again, so it isn't there to take, also not while an open month's earnings make up for it. All of it is never more than what is held beyond everything that is someone else's, so
 * what makers are owed and what still waits can't be in it. What the provider may still take for sending always stays behind, so that comes out of nobody else's money. `heardCents` is what the
 * provider itself holds ready, when it was asked: the less of the two counts.
 */
export function rukenReady(
  { earned, spent, lost, drawn, owing, held, makers, later, rest, fees }: RukenBooks,
  { costsCents, backCents }: Reserve,
  heardCents: bigint | null = null,
): RukenReady {
  const own = earned - spent - lost - drawn - owing - costsCents - backCents - fees,
    beyond = (heardCents === null ? held : least(held, heardCents)) - makers - later - rest - fees;
  const free = least(own, beyond);
  return { readyCents: atLeast0(free), lessCents: atLeast0(own - free), shortCents: atLeast0(-free) };
}

/** `cents` can't be asked for: there is less, or it is no amount. A payout's amount is a whole number the database has 31 bits for. */
export const isAmount = (cents: unknown): cents is number =>
  Number.isInteger(cents) && Number(cents) > 0 && Number(cents) < 2 ** 31;
