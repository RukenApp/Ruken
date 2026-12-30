// How money is cut into parts. Every sum is whole US cents in a bigint, so nothing is ever a fraction and the same numbers
// give the same cents on every machine. V1's arithmetic, with its rounding.

/** One payment: what the person paid, and the tax and the provider's fee inside it. */
export interface Paid {
  cents: bigint;
  taxCents: bigint;
  feeCents: bigint;
}

/** Where one payment went. Tax, fee, makers and Ruken always add up to `cents`. */
export interface Parts extends Paid {
  makersCents: bigint;
  /** What is left. Below zero when tax and fee are more than the price, as Ruken takes that loss. */
  rukenCents: bigint;
}

/** This percent of an amount, rounded down. */
export const partOf = (cents: bigint, percent: number) => (cents * BigInt(percent)) / 100n;

/** Tax and the fee come off first, and makers get their part of what is left. The other reading of the owner's rule would change only this. */
function split({ cents, taxCents, feeCents }: Paid, makersPart: (left: bigint) => bigint): Parts {
  if (cents < 0n || taxCents < 0n || feeCents < 0n)
    throw new RangeError("A payment, its tax and its fee can't be below zero");
  const left = cents - taxCents - feeCents;
  const makersCents = left > 0n ? makersPart(left) : 0n;
  return { cents, taxCents, feeCents, makersCents, rukenCents: left - makersCents };
}

/** An extra: the maker's part to the nearest cent, and half a cent goes to the maker. */
export const splitExtra = (paid: Paid, percent: number) => split(paid, left => (left * BigInt(percent) + 50n) / 100n);

/** A membership: the makers' pool's part rounded down, so an odd cent is Ruken's. */
export const splitMembership = (paid: Paid, percent: number) => split(paid, left => partOf(left, percent));

/**
 * Rounds parts to whole cents. Each part is so many `whole`ths of a cent. Each is rounded down, then the cents left over go one each
 * to the largest remainders, and a tie goes to the lower key, until they come to `total`: the parts together, rounded down, when
 * nothing else is said. One that doesn't fit another cent is passed over, and a cent that finds nobody is in no part. A `total` below
 * the parts rounded down is refused, because they would come to more than it.
 */
export function roundParts(
  parts: ReadonlyMap<string, bigint>,
  whole: bigint,
  total?: bigint,
  fits: (key: string) => boolean = () => true,
): Map<string, bigint> {
  let left = total ?? [...parts.values()].reduce((all, part) => all + part, 0n) / whole;
  const cut = [...parts].map(([key, part]) => {
    const cents = part / whole;
    left -= cents;
    return { key, cents, remainder: part % whole };
  });
  if (left < 0n) throw new RangeError("The total is less than its parts, rounded down");
  cut.sort((a, b) => (a.remainder === b.remainder ? (a.key < b.key ? -1 : 1) : a.remainder > b.remainder ? -1 : 1));
  return new Map(
    cut.map(({ key, cents }) => {
      if (left <= 0n || !fits(key)) return [key, cents];
      left -= 1n;
      return [key, cents + 1n];
    }),
  );
}

/**
 * Shares out all of `total` by weight. Each share is rounded down, then the cents left over go one each to the largest
 * remainders, and a tie goes to the lower key. The shares add up to `total` exactly, in whatever order the weights come.
 * A total below zero is shared as the same amount above it, so money taken back is taken as it was given.
 */
export function shareOut(total: bigint, weights: ReadonlyMap<string, bigint>): Map<string, bigint> {
  let all = 0n;
  for (const [key, weight] of weights) {
    if (weight < 0n) throw new RangeError(`The weight of ${key} is below zero`);
    all += weight;
  }
  if (all === 0n) throw new RangeError("There is nobody to share this with");

  const sign = total < 0n ? -1n : 1n,
    amount = total * sign;
  const shares = roundParts(new Map([...weights].map(([key, weight]) => [key, amount * weight])), all);
  return new Map([...shares].map(([key, cents]) => [key, sign * cents]));
}
