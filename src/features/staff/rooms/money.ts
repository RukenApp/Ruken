import { chicagoDayOf, systemClock, type Clock } from "../../../lib/clock.ts";
import {
  addMonths,
  anyPaid,
  booksOf,
  monthOf,
  monthsAt,
  paydayOf,
  rulesFor,
  wentOf,
  type BookParts,
  type Month,
} from "../../money/money.ts";
import type { MoneySpan, MoneyView } from "./money.browser.ts";

/** Ruken's money: last month, this month and the year so far, each added up from the books. */
export async function rukenMoney(clock: Clock = systemClock): Promise<MoneyView> {
  if (!(await anyPaid())) return { spans: [] };
  const now = clock.epochMs(),
    today = chicagoDayOf(now),
    month = monthOf(now),
    before = addMonths(month, -1);
  const year = Array.from({ length: Number(month.slice(5)) }, (_, at) => addMonths(month, -at));
  const [{ parts, owedCents, disputed }, stands] = await Promise.all([
    booksOf([...new Set([...year, before])]),
    monthsAt([before, month]),
  ]);
  /** Months go from the newest to the first. */
  const read = (months: readonly Month[]) => {
    const went = wentOf(months.map((one): BookParts => parts.get(one) ?? {})),
      first = months.at(-1)!;
    return {
      ...went,
      owed: went.makers - went.onward + went.brought,
      percent: 100 - rulesFor(months[0]!).extraPercent,
      earlier: disputed.reduce((all, { month: began, cents }) => (began < first ? all + cents : all), 0),
    };
  };
  const monthly = (one: Month): MoneySpan[] => {
    const at = stands.find(row => row.month === one),
      payday = paydayOf(one);
    if (!at && one !== month) return [];
    const went = read([one]);
    return [
      {
        ...went,
        month: one,
        state: at?.state ?? "open",
        finalOn: at?.finalAt ? chicagoDayOf(at.finalAt.getTime()) : null,
        paidOn: went.owed > 0 ? (at?.paidOn ?? (today <= payday ? payday : null)) : null,
      },
    ];
  };
  const all = read(year);
  // Makers can be paid in January for December, so what they were owed in a year isn't only what its months gave them.
  return {
    spans: [
      ...monthly(before),
      ...monthly(month),
      { ...all, owed: all.paid + owedCents, still: owedCents, from: year.at(-1)!, to: month },
    ],
  };
}
