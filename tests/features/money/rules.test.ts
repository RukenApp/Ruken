import { describe, expect, it } from "bun:test";
import { addMonths, toMonth, type Month } from "../../../src/features/money/calendar.ts";
import { RULES, rulesFor, type Rules } from "../../../src/features/money/rules.ts";

/**
 * Every row, a second time. A new rate adds a row here and in rules.ts, from a month that hasn't begun. A row already here is
 * never edited: payments were split by it. It is the owner's word that moves a rate.
 */
const KEPT: Rules[] = [
  {
    number: 1,
    from: toMonth("2026-01"),
    extraPercent: 70,
    poolPercent: 50,
    fanPercent: 50,
    fanMonths: 12,
    mostSecondsADay: 10_800,
    leastCents: 2500n,
  },
];

/** The kept rows that `rows` changed or left out once their month had begun, and the rows it put into a month that had begun. */
function edited(rows: readonly Rules[], now: Month) {
  const begun = (list: readonly Rules[]) => list.filter(({ from }) => from <= now);
  const same = (a: Rules, b?: Rules) => Bun.deepEquals(a, b, true);
  return [
    ...begun(KEPT).filter(
      row =>
        !same(
          row,
          rows.find(({ number }) => number === row.number),
        ),
    ),
    ...begun(rows).filter(row => !KEPT.some(({ number }) => number === row.number)),
  ].map(({ number }) => number);
}

describe("the rates", () => {
  it("are the ones that were promised", () => expect(RULES).toEqual(KEPT));

  it("can't change once their month has begun, and can from a later month", () => {
    const now = toMonth("2027-03"),
      one = KEPT[0]!,
      two = { ...one, number: 2, extraPercent: 75 };
    expect(edited(RULES, now)).toEqual([]);
    for (const change of [
      { extraPercent: 75 },
      { poolPercent: 49 },
      { leastCents: 2000n },
      { from: toMonth("2026-02") },
    ])
      expect(edited([{ ...one, ...change }], now)).toEqual([1]);
    expect(edited([], now)).toEqual([1]);
    expect(edited([one, { ...two, from: now }], now)).toEqual([2]);
    expect(edited([one, { ...two, from: addMonths(now, 1) }], now)).toEqual([]);
  });

  it("are numbered from 1, each from a later month, with whole percents", () => {
    RULES.forEach((row, at) => {
      expect(row.number).toBe(at + 1);
      if (at) expect(row.from > RULES[at - 1]!.from).toBe(true);
      for (const percent of [row.extraPercent, row.poolPercent, row.fanPercent])
        expect(Number.isInteger(percent) && percent >= 0 && percent <= 100).toBe(true);
    });
  });

  it("are the newest that has begun, for each month", () => {
    const rows = [KEPT[0]!, { ...KEPT[0]!, number: 2, from: toMonth("2027-04") }];
    const numbers = ["2026-01", "2027-03", "2027-04", "2028-01"].map(month => rulesFor(toMonth(month), rows).number);
    expect(numbers).toEqual([1, 1, 2, 2]);
    expect(() => rulesFor(toMonth("2025-12"))).toThrow(RangeError);
  });
});
