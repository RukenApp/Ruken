import { toMonth, type Month } from "./month-text.ts";

/** The rates of a month. Each is a promise to makers or members, so it is the owner's to change. */
export interface Rules {
  /** What a payment keeps, so it is always split by the rates of the month it was paid in. */
  number: number;
  /** The first month it counts for. */
  from: Month;
  /** The maker's percent of an extra, after tax and the fee. */
  extraPercent: number;
  /** The makers' pool's percent of a membership, after tax and the fee. */
  poolPercent: number;
  /** The percent of a fan's part of the pool that goes to the maker who brought them. */
  fanPercent: number;
  /** For how many months from the fan's first payment. */
  fanMonths: number;
  /** The most play that counts for one member, one game and one day. */
  mostSecondsADay: number;
  /** The least a person is paid. A smaller amount waits. */
  leastCents: bigint;
}

/**
 * Oldest first. A new rate is a new row that starts in a later month. A row whose month has begun never changes, because
 * payments were split by it: tests/features/money/rules.test.ts keeps each one a second time.
 */
export const RULES: readonly Rules[] = [
  {
    number: 1,
    from: toMonth("2026-01"),
    extraPercent: 70,
    poolPercent: 50,
    fanPercent: 50,
    fanMonths: 12,
    mostSecondsADay: 3 * 3600,
    leastCents: 2500n,
  },
];

export function rulesFor(month: Month, rows = RULES): Rules {
  const rules = rows.findLast(row => row.from <= month);
  if (!rules) throw new RangeError(`No rates were set for ${month}`);
  return rules;
}
