// Where the money of some months went. It adds up what desk.ts reads in the books, and asks nothing itself.

/**
 * What is read of one month, in cents. The first six are sides of the books, where plus is what Ruken has or has spent and minus is
 * what it owes or has earned, with no payout among them. `fee` is the payment fee of what was paid and not given back, `sold` counts
 * extras, `disputed` is still with a card company, and `paid` left what makers are owed for a payout.
 */
export type BookPart = "cash" | "tax" | "later" | "makers" | "ruken" | "costs" | "extra" | "membership" | "fee" | "back" | "sold" | "disputed" | "paid";
export type BookParts = Partial<Record<BookPart, bigint>>;

/** In cents. `in` is `back`, `later`, `makers`, `ruken`, `fees` and `costs` together, to the cent. */
export interface Went {
  /** Everything people paid, and the two things they paid for. */
  in: number; memberships: number; extras: number; sold: number;
  /** Given back, or lost in a dispute. */
  back: number;
  /** Taken in a dispute that nobody has decided. It is still in the other parts. */
  disputed: number;
  /** Put aside from payments for longer than 31 days. Below zero when more was split than put aside. */
  later: number;
  makers: number;
  /** After every fee and cost. */
  ruken: number;
  /** Tax, and the fee of each payment that stands. */
  fees: number;
  /** What else the provider kept: the fees of money given back, and its own for a dispute or a payout. */
  costs: number;
  /** Sent to makers in these months, or on its way. */
  paid: number;
}

export function wentOf(months: readonly BookParts[]): Went {
  const sum = (part: BookPart) => months.reduce((all, one) => all + (one[part] ?? 0n), 0n);
  const memberships = sum("membership"), extras = sum("extra"), back = sum("back"), fee = sum("fee"), costs = sum("costs");
  // What came in, wasn't given back and isn't there or in a dispute is what the provider kept.
  const kept = memberships + extras - back - sum("cash");
  const cents = {
    in: memberships + extras, memberships, extras, sold: sum("sold"), back, disputed: sum("disputed"), later: -sum("later"), makers: -sum("makers"),
    ruken: -sum("ruken") - costs, fees: fee - sum("tax"), costs: kept - fee, paid: sum("paid"),
  };
  return Object.fromEntries(Object.entries(cents).map(([part, value]) => [part, Number(value)])) as Record<keyof typeof cents, number>;
}
