import { expect, it } from "bun:test";
import { wentOf, type BookParts, type Went } from "../../../src/features/money/went.ts";

/** Everything people paid, and what came back from a dispute, is in one of these. */
const adds = ({ back, aside, split, freed, makers, ruken, fees, costs, again, fixed }: Went) =>
  back + aside - split - freed + makers + ruken + fees + costs + again + fixed;
const NONE = {
  back: 0,
  turned: 0,
  disputed: 0,
  aside: 0,
  split: 0,
  freed: 0,
  costs: 0,
  again: 0,
  fixed: 0,
  paid: 0,
  onward: 0,
  brought: 0,
};

it("says where one payment of each kind went", () => {
  // $4.99 with a fee of $0.44 and tax of $0.30, and $9.99 with a fee of $0.59.
  const extra: BookParts = { extra: 499n, sold: 1n, fee: 44n, tax: 30n, makers: 298n, revenue: 127n };
  expect(wentOf([extra])).toEqual({
    ...NONE,
    in: 499,
    memberships: 0,
    extras: 499,
    sold: 1,
    makers: 298,
    ruken: 127,
    fees: 74,
  });
  const both = wentOf([extra, { membership: 999n, fee: 59n, makers: 470n, revenue: 470n }]);
  expect(both).toMatchObject({ in: 1498, memberships: 999, extras: 499, makers: 768, ruken: 597, fees: 133 });
  expect(adds(both)).toBe(both.in);
});

it("adds up whatever happened to the money after it came in", () => {
  const paid: BookParts = { membership: 999n, fee: 59n, makers: 470n, revenue: 470n };
  for (const [what, then, says] of [
    [
      "given back",
      { back: 999n, fee: -59n, lost: 59n, makers: -470n, revenue: -470n, spent: 59n },
      { back: 999, makers: 0, ruken: -59, fees: 0, costs: 59 },
    ],
    ["a fee for giving it back", { spent: 25n, charged: 25n }, { ruken: 445, costs: 25 }],
    ["given back once more", { spent: 999n, again: 999n }, { back: 0, ruken: -529, costs: 0, again: 999 }],
    [
      "a dispute turned round",
      { turned: 999n, fee: 59n, lost: -59n, makers: 470n, revenue: 470n, spent: -59n },
      { back: 0, turned: 999, makers: 940, ruken: 999, costs: -59 },
    ],
    ["put aside for later", { membership: 10_788n, fee: 343n, aside: 10_445n }, { aside: 10_445, makers: 470 }],
    [
      "split once its last day passed",
      { split: 10_445n, makers: 5222n, revenue: 5223n },
      { aside: 0, split: 10_445, makers: 5692 },
    ],
    [
      "put aside and given back",
      { membership: 10_788n, aside: 10_445n, freed: 10_445n, back: 10_788n, lost: 343n, spent: 343n },
      { aside: 10_445, split: 0, freed: 10_445, back: 10_788, costs: 343 },
    ],
    ["a fix for a maker", { makers: 500n, spent: 500n }, { makers: 970, ruken: -30, costs: 0, fixed: 0 }],
    ["a fix for the books", { spent: -25n, fixed: -25n }, { ruken: 495, costs: 0, fixed: -25 }],
    ["taken in a dispute", { disputed: 999n }, { disputed: 999, makers: 470, ruken: 470 }],
    ["a fee of the whole price", { extra: 30n, sold: 1n, fee: 30n }, { extras: 30, fees: 89 }],
    ["sent to makers", { paid: 400n }, { paid: 400, makers: 470 }],
    ["left in the pool", { onward: 470n }, { onward: 470, makers: 470 }],
  ] as [string, BookParts, Partial<Went>][]) {
    const went = wentOf([paid, then]);
    expect(went, what).toMatchObject(says);
    expect(adds(went), what).toBe(went.in + went.turned);
  }
});

it("doesn't add up when something is missing", () => {
  // The costs were what was left of the rest once, and then this could never be seen.
  const went = wentOf([{ membership: 999n, fee: 59n, makers: 470n, revenue: 470n, spent: 25n }]);
  expect(adds(went)).toBe(went.in - 25);
});

it("is nothing at all for months with nothing in them", () => {
  // A zero below zero would be written with a minus.
  for (const cents of Object.values(wentOf([{}, {}]))) expect(Object.is(cents, 0)).toBe(true);
});
