import { describe, expect, it } from "bun:test";
import { partOf, roundParts, shareOut, splitExtra, splitMembership } from "../../../src/features/money/sums.ts";
import { EXTRA_PRICES, takeHome } from "../../../src/features/store/take-home.ts";

/** The fee behind the price list: 2.9% to the nearest cent, and 30 cents. */
const withFee = (cents: number) => ({
  cents: BigInt(cents),
  taxCents: 0n,
  feeCents: (BigInt(cents) * 29n + 500n) / 1000n + 30n,
});
const weights = (all: Record<string, bigint>) => new Map(Object.entries(all));

describe("one payment", () => {
  it("gives the maker 70% of an extra after the fee, which is the price list's number but for three prices", () => {
    // Worked out apart from the code. The fourth is the maker's cents less what "You get about" says.
    const sold = EXTRA_PRICES.map(cents => {
      const { makersCents, rukenCents } = splitExtra(withFee(cents), 70);
      return [cents, Number(makersCents), Number(rukenCents), Number(makersCents) - takeHome(cents)];
    });
    expect(sold).toEqual([
      [99, 46, 20, 0],
      [199, 114, 49, 0],
      [299, 182, 78, 0],
      [399, 250, 107, 0],
      [499, 319, 136, 1],
      [699, 454, 195, 0],
      [999, 658, 282, 0],
      [1499, 998, 428, 0],
      [1999, 1338, 573, 0],
      [2499, 1678, 719, 0],
      [2999, 2017, 865, -1],
      [3999, 2697, 1156, -1],
    ]);
  });

  it("gives half a cent of an extra to the maker, and an odd cent of a membership to Ruken", () => {
    // 70% of 455 is 318.5.
    expect(splitExtra({ cents: 499n, taxCents: 0n, feeCents: 44n }, 70)).toMatchObject({
      makersCents: 319n,
      rukenCents: 136n,
    });
    expect(splitMembership({ cents: 999n, taxCents: 0n, feeCents: 59n }, 50)).toMatchObject({
      makersCents: 470n,
      rukenCents: 470n,
    });
    expect(splitMembership({ cents: 1000n, taxCents: 0n, feeCents: 59n }, 50)).toMatchObject({
      makersCents: 470n,
      rukenCents: 471n,
    });
  });

  it("takes tax off before anyone's part", () => {
    expect(splitMembership({ cents: 1081n, taxCents: 82n, feeCents: 61n }, 50)).toEqual({
      cents: 1081n,
      taxCents: 82n,
      feeCents: 61n,
      makersCents: 469n,
      rukenCents: 469n,
    });
  });

  it("gives makers nothing and Ruken the loss when the fee is more than the price", () => {
    expect(splitExtra({ cents: 20n, taxCents: 0n, feeCents: 31n }, 70)).toMatchObject({
      makersCents: 0n,
      rukenCents: -11n,
    });
    expect(splitMembership({ cents: 20n, taxCents: 5n, feeCents: 15n }, 50)).toMatchObject({
      makersCents: 0n,
      rukenCents: 0n,
    });
  });

  it("splits every price into parts that add up to it", () => {
    for (const split of [splitExtra, splitMembership])
      for (let cents = 0n; cents <= 4000n; cents += 1n) {
        const parts = split(
          { cents, taxCents: cents / 13n, feeCents: (cents * 29n) / 1000n + 30n },
          split === splitExtra ? 70 : 50,
        );
        expect(parts.taxCents + parts.feeCents + parts.makersCents + parts.rukenCents).toBe(cents);
        expect(parts.makersCents >= 0n).toBe(true);
      }
  });

  it("refuses an amount below zero, and a percent that isn't whole", () => {
    for (const wrong of [{ cents: -1n }, { taxCents: -1n }, { feeCents: -1n }])
      expect(() => splitExtra({ cents: 100n, taxCents: 0n, feeCents: 0n, ...wrong }, 70)).toThrow(RangeError);
    expect(() => partOf(100n, 12.5)).toThrow(RangeError);
  });
});

describe("rounding parts", () => {
  const thirds = weights({ a: 4n, b: 5n, c: 2n });

  it("rounds each down, and gives what is left of them together to the largest remainders", () => {
    // 1.33, 1.67 and 0.67 are 3.67 together. A tie goes to the lower key.
    expect(roundParts(thirds, 3n)).toEqual(weights({ a: 1n, b: 2n, c: 0n }));
    expect(roundParts(weights({ c: 2n, b: 5n, a: 4n }), 3n)).toEqual(weights({ a: 1n, b: 2n, c: 0n }));
    expect(roundParts(new Map(), 3n)).toEqual(new Map());
  });

  it("comes to the total it is given", () => {
    expect(roundParts(thirds, 3n, 4n)).toEqual(weights({ a: 1n, b: 2n, c: 1n }));
    expect(roundParts(thirds, 3n, 2n)).toEqual(weights({ a: 1n, b: 1n, c: 0n }));
    // Rounded down they are 2, so they can't come to 1.
    expect(() => roundParts(thirds, 3n, 1n)).toThrow(RangeError);
  });

  it("passes over one that a cent more doesn't fit, and gives nobody a second", () => {
    expect(roundParts(thirds, 3n, 3n, key => key !== "b")).toEqual(weights({ a: 1n, b: 1n, c: 1n }));
    expect(roundParts(thirds, 3n, 4n, key => key === "a")).toEqual(weights({ a: 2n, b: 1n, c: 0n }));
    expect(roundParts(thirds, 3n, 4n, () => false)).toEqual(weights({ a: 1n, b: 1n, c: 0n }));
  });
});

describe("sharing out", () => {
  it("rounds each share down and gives the cents left over to the largest remainders", () => {
    // 2,749.75 and 485.25.
    expect(shareOut(3235n, weights({ fern: 85n, leo: 15n }))).toEqual(weights({ fern: 2750n, leo: 485n }));
    expect(shareOut(1000n, weights({ a: 1n, b: 1n, c: 1n }))).toEqual(weights({ a: 334n, b: 333n, c: 333n }));
  });

  it("gives a tie to the lower key, whatever the order", () => {
    const shares = weights({ m01: 1n, m02: 1n, m03: 0n });
    expect(shareOut(2n, weights({ m03: 1n, m01: 1n, m02: 1n }))).toEqual(shares);
    expect(shareOut(2n, weights({ m02: 1n, m01: 1n, m03: 1n }))).toEqual(shares);
  });

  it("shares a total below zero as it shares the same amount above it", () => {
    expect(shareOut(-3n, weights({ a: 50n, b: 50n }))).toEqual(weights({ a: -2n, b: -1n }));
    expect(shareOut(-3235n, weights({ fern: 85n, leo: 15n }))).toEqual(weights({ fern: -2750n, leo: -485n }));
  });

  it("gives everyone nothing of nothing", () => {
    expect(shareOut(0n, weights({ a: 3n, b: 0n }))).toEqual(weights({ a: 0n, b: 0n }));
  });

  it("refuses nobody, no weight at all and a weight below zero", () => {
    const wrong: Record<string, bigint>[] = [{}, { a: 0n }, { a: -1n, b: 2n }];
    for (const all of wrong) expect(() => shareOut(10n, weights(all))).toThrow(RangeError);
  });

  it("always adds up to the total, with each share its exact part rounded down or up", () => {
    let state = 20_261_224;
    const next = (below: number) => (state = (Math.imul(state, 1_664_525) + 1_013_904_223) >>> 0) % below;
    for (let round = 0; round < 1000; round++) {
      // The first always weighs something.
      const list = Array.from(
        { length: 1 + next(20) },
        (_, at) => [`k${at}`, BigInt(next(1_000_001) + (at ? 0 : 1))] as const,
      );
      const total = BigInt(next(1_000_000_007)) * BigInt(next(5) - 2),
        all = list.reduce((sum, [, weight]) => sum + weight, 0n);
      const shares = shareOut(total, new Map(list)),
        size = total < 0n ? -total : total;
      expect([...shares.values()].reduce((sum, share) => sum + share, 0n)).toBe(total);
      for (const [key, weight] of list) {
        const share = shares.get(key)!,
          over = (share < 0n ? -share : share) - (size * weight) / all;
        expect(over === 0n || over === 1n).toBe(true);
      }
      expect(shareOut(total, new Map(list.toReversed()))).toEqual(shares);
    }
  });
});
