import { expect, it } from "bun:test";
import { isAmount, rukenReady, type RukenBooks } from "../../../src/features/money/cash-out.ts";

/** Ruken earned $50.00 and paid $8.00. The provider holds $200.00: $100.00 of makers, $20.00 that waits, $3.00 of tax, and the rest. No fee is still to come. */
const BOOKS: RukenBooks = {
    earned: 5000n,
    spent: 800n,
    lost: 0n,
    drawn: 0n,
    owing: 0n,
    held: 20_000n,
    makers: 10_000n,
    later: 2000n,
    rest: 300n,
    fees: 0n,
  },
  NONE = { costsCents: 0n, backCents: 0n };

it("is Ruken's own part, less everything that takes from it", () => {
  for (const [what, change, reserve, ready] of [
    ["what it paid for", {}, {}, 4200n],
    ["an open month that lost money", { lost: 700n }, {}, 3500n],
    ["what it took before", { drawn: 4000n }, {}, 200n],
    ["what others owe it", { owing: 1200n }, {}, 3000n],
    ["what sending can still cost", { fees: 300n }, {}, 3900n],
    ["what the owner keeps back", {}, { costsCents: 1000n, backCents: 500n }, 2700n],
    ["all of it at once", { lost: 700n, drawn: 1000n }, { costsCents: 1000n, backCents: 500n }, 1000n],
  ] as const)
    expect(rukenReady({ ...BOOKS, ...change }, { ...NONE, ...reserve }), what).toEqual({
      readyCents: ready,
      lessCents: 0n,
      shortCents: 0n,
    });
});

it("never reaches into what is someone else's", () => {
  // There is $77.00 beyond what others are owed. Each of these leaves less than Ruken's own $42.00 of that.
  for (const [what, change, heard] of [
    ["makers are owed more", { makers: 15_700n }, null],
    ["more waits", { later: 7700n }, null],
    ["more is on its way, or is tax", { rest: 6000n }, null],
    ["our books hold less", { held: 14_300n }, null],
    ["the provider holds less than our books say", {}, 14_300n],
  ] as const)
    expect(rukenReady({ ...BOOKS, ...change }, NONE, heard), what).toEqual({
      readyCents: 2000n,
      lessCents: 2200n,
      shortCents: 0n,
    });
  expect(rukenReady(BOOKS, NONE, 1_000_000n).readyCents).toBe(4200n);
  // What sending can still cost stays behind also when less than Ruken's own part is held.
  expect(rukenReady({ ...BOOKS, held: 14_300n, fees: 300n }, NONE)).toEqual({
    readyCents: 1700n,
    lessCents: 2200n,
    shortCents: 0n,
  });
});

it("is nothing, and never less than that, when Ruken lost money or has kept back more than it has", () => {
  expect(rukenReady({ ...BOOKS, spent: 6000n }, NONE)).toEqual({ readyCents: 0n, lessCents: 0n, shortCents: 1000n });
  expect(rukenReady(BOOKS, { costsCents: 5000n, backCents: 0n })).toEqual({
    readyCents: 0n,
    lessCents: 0n,
    shortCents: 800n,
  });
  expect(rukenReady({ ...BOOKS, held: 11_000n }, NONE)).toEqual({
    readyCents: 0n,
    lessCents: 5500n,
    shortCents: 1300n,
  });
});

it("takes a whole number of cents that a payout can have", () => {
  for (const cents of [1, 4200, 2 ** 31 - 1]) expect(isAmount(cents), String(cents)).toBe(true);
  for (const cents of [0, -1, 0.5, NaN, Infinity, 2 ** 31, "4200", null, undefined, [4200]])
    expect(isAmount(cents), String(cents)).toBe(false);
});
