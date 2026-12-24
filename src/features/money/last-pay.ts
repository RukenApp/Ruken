import type { MoneyWords } from "../../lib/words/money/index.ts";

/** What the delete card says to someone who is owed money, or has earned some that isn't final. Everyone else has today's card. */
export interface LastPay {
  /** What can be paid of it now. Null when it is all still to come. */
  cents: number | null;
  /** Where it would go, or why it can't. `none` is no way to be paid, or a bank that said no. */
  way: "bank" | "usdc" | "none" | "young" | "cant";
  /** Someone else has a share of their studio's money. */
  sharers: boolean;
}

/** The card's lines, in order. Only someone who can be paid, or can still add a way, is told that we pay first. */
export function lastPayLines({ cents, way, sharers }: LastPay, day: string, goes: string, price: (cents: number) => string, w: MoneyWords["leaving"]): string[] {
  const others = sharers ? [w.sharers] : [];
  if (way === "cant" || way === "young") return [goes, ...others, way === "cant" ? w.cant : w.young];
  const first = cents === null ? w.earned : w.owed(price(cents));
  if (way === "none") return [first, w.noWay, goes, ...others];
  return [first, w.after(day), ...others, way === "bank" ? w.ifNo : w.ifWalletNo];
}
