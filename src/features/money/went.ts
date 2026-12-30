// Where the money of some months went. It adds up what desk.ts reads in the books, and asks nothing itself.

/**
 * What is read of some months, in cents, each part from entries or rows of its own. Nothing here is what is left of another part, so when the
 * books miss something the parts don't add up to what came in, and a test sees it.
 */
const PARTS = [
  // What people paid, for each of the two things there are to buy, and how many extras that was.
  "membership",
  "extra",
  "sold",
  // Given back or lost in a dispute, the first time, and what came back when a lost one was turned round.
  "back",
  "turned",
  // Put aside from payments for longer than 31 days, shared out once their last day passed, and given back before that.
  "aside",
  "split",
  "freed",
  // The makers' part and Ruken's, before anything Ruken pays for. `spent` is all that Ruken paid for.
  "makers",
  "revenue",
  "spent",
  // Tax, the card fee of each payment that stands, and that of each one given back.
  "tax",
  "fee",
  "lost",
  // The provider's own fees, for a refund, a dispute or a payout.
  "charged",
  // The price of a payment that was given back once more, as when it was refunded and then lost in a dispute. Ruken alone bears that.
  "again",
  // What a fix says the provider holds less than we wrote. Below zero it holds more.
  "fixed",
  // In a dispute that nobody has decided. It is still in the other parts.
  "disputed",
  // Left what makers are owed for a payout.
  "paid",
  // The part of the pool that nobody played for, which went on to the next month's, and what came from the month before.
  "onward",
  "brought",
] as const;
export type BookPart = (typeof PARTS)[number];
export type BookParts = Partial<Record<BookPart, bigint>>;

/** In cents. `in` and `turned` together are `back`, `aside` less `split` and `freed`, `makers`, `ruken`, `fees`, `costs`, `again` and `fixed`, to the cent. */
export interface Went extends Record<
  Exclude<BookPart, "membership" | "extra" | "revenue" | "spent" | "tax" | "fee" | "lost" | "charged">,
  number
> {
  /** Everything people paid, and the two things they paid for. */
  in: number;
  memberships: number;
  extras: number;
  /** What Ruken has of it after everything it paid for. */
  ruken: number;
  /** Tax, and the fee of each payment that stands. */
  fees: number;
  /** The fees of payments that were given back, and the provider's own. */
  costs: number;
}

export function wentOf(months: readonly BookParts[]): Went {
  const all = Object.fromEntries(
    PARTS.map(part => [part, Number(months.reduce((sum, one) => sum + (one[part] ?? 0n), 0n))]),
  ) as Record<BookPart, number>;
  const { membership: memberships, extra: extras, revenue, spent, tax, fee, lost, charged, ...rest } = all;
  return {
    ...rest,
    in: memberships + extras,
    memberships,
    extras,
    ruken: revenue - spent,
    fees: tax + fee,
    costs: lost + charged,
  };
}
