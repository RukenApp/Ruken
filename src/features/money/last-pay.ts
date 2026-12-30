import type { MoneyPageWords } from "../../lib/words/moneypages/index.ts";

/** The longest an account waits for a last pay. The longest honest wait is 79 days: a month that began on the last day, its payday missed, and the next one. */
export const MOST_DAYS = 80;

/** What the delete card says to someone who is owed money, has earned some that isn't final, whose last pay is on its way, or whose studio others still earn from. Everyone else has today's card. */
export interface LastPay {
  /** What can be paid of it now. Null when it is all still to come, or when a month that isn't final already takes some of it. */
  cents: number | null;
  /**
   * Where it would go, or what is in the way. They can still put right `none` (no way to be paid, or a bank that said no), `tax`,
   * `confirm` (a wallet they haven't said is theirs) and `check` (an ID check they never began). `checking` ends by itself. `nothing` is nothing owed or still to come.
   */
  way: "bank" | "usdc" | "none" | "tax" | "confirm" | "check" | "checking" | "young" | "cant" | "nothing";
  /** Someone else has a share of their studio's money. */
  sharers: boolean;
  /** The account may stay after the 14 days, whether or not they can be paid. */
  late: boolean;
}

/**
 * The card's lines, in order. Only someone who can be paid, or can still see to it, is told that we pay first. `asked` is during the 14
 * days, when they have to keep the account to do anything.
 */
export function lastPayLines(
  { cents, way, sharers, late }: LastPay,
  day: string,
  goes: string,
  price: (cents: number) => string,
  w: MoneyPageWords["leaving"],
  asked = false,
): string[] {
  // "Then" in the first is the day the account goes away, so nothing comes between the two.
  const shared = sharers ? [w.sharers] : [],
    others = late ? [...shared, w.late(MOST_DAYS)] : shared,
    first = cents === null ? w.earned : w.owed(price(cents)),
    wait = w.wait(MOST_DAYS);
  switch (way) {
    case "nothing":
      return [goes, ...others];
    case "young":
      return [goes, ...others, w.young];
    case "cant":
      return [w.money, goes, ...others, w.cant];
    case "checking":
      return [w.money, w.checking, w.after(day), ...shared, wait];
    case "bank":
    case "usdc":
      return [first, w.after(day), ...shared, way === "bank" ? w.ifNo : w.ifWalletNo, wait];
    default: {
      const todo = { none: w.noWay, tax: w.taxFirst, confirm: w.yoursFirst, check: w.checkFirst }[way];
      return [first, asked ? `${todo} ${w.keepFirst}` : todo, goes, ...others];
    }
  }
}
