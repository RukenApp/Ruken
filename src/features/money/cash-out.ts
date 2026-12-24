// What Ruken can cash out of its own share (section 8.4). Nothing here reads or writes anything.

/** Who Ruken is to the provider: whose bank it answers with, and who a cash-out goes to. No account has this id. */
export const RUKEN = "ruken";
/** A cash-out, and where Ruken's money goes. Each is a kind of ask, and what its lines in the Record are about. */
export const CASH_ASK = "money_cash_out", WAY_ASK = "money_way";

/** What the books say, in cents. Each is zero or more, but for `earned`. */
export interface RukenBooks {
  /** Ruken's part of every final month, and what Ruken paid for in them. */
  earned: bigint; spent: bigint;
  /** What months that aren't final yet lost so far. One that is above zero makes up for none of it. */
  lost: bigint;
  /** What Ruken cashed out before, with what is on its way. */
  drawn: bigint;
  /** What the provider holds, by our books. */
  held: bigint;
  /** What makers are owed, whether or not it is shared out yet. Someone below zero takes nothing off what the others are owed. */
  makers: bigint;
  /** What waits in payments for longer than 31 days, and isn't anybody's yet. */
  later: bigint;
  /** The rest that isn't Ruken's: tax, and what is on its way to someone. */
  rest: bigint;
}
/** What the owner keeps back, in cents. */
export interface Reserve { costsCents: bigint; backCents: bigint }

/** `readyCents` is what can be asked for. `lessCents` is what Ruken's part is more than what is held for it, and `shortCents` how much Ruken has to earn before anything is ready. */
export interface RukenReady { readyCents: bigint; lessCents: bigint; shortCents: bigint }
const least = (a: bigint, b: bigint) => a < b ? a : b, atLeast0 = (cents: bigint) => cents > 0n ? cents : 0n;

/**
 * Ruken's part of final months, less what it paid for, what open months lost, what it cashed out before and what the owner keeps back. It is never more than what is
 * held beyond everything that is someone else's, so what makers are owed and what still waits can't be in it. `heardCents` is what the provider itself holds ready, when it was asked: the less of the two counts.
 */
export function rukenReady({ earned, spent, lost, drawn, held, makers, later, rest }: RukenBooks, { costsCents, backCents }: Reserve, heardCents: bigint | null = null): RukenReady {
  const own = earned - spent - lost - drawn - costsCents - backCents, beyond = (heardCents === null ? held : least(held, heardCents)) - makers - later - rest;
  const free = least(own, beyond);
  return { readyCents: atLeast0(free), lessCents: atLeast0(own - free), shortCents: atLeast0(-free) };
}

/** `cents` can't be asked for: there is less, or it is no amount. A payout's amount is a whole number the database has 31 bits for. */
export const isAmount = (cents: unknown): cents is number => Number.isInteger(cents) && Number(cents) > 0 && Number(cents) < 2 ** 31;
