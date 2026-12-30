import { Temporal } from "@js-temporal/polyfill";
import { chicagoStartOf } from "../../lib/chicago-day.ts";
import { chicagoDayOf } from "../../lib/clock.ts";
import { monthOfDay, toMonth, type Day, type Month } from "./month-text.ts";
import { QUESTION_DAYS } from "./questions.ts";
export * from "./month-text.ts";

// The money calendar: Chicago days and months, US bank holidays, and the dates of a month. Days and months are text that sorts
// in time order, so `<` compares them.

const date = (day: Day) => Temporal.PlainDate.from(day);

export const addDays = (day: Day, days: number): Day => date(day).add({ days }).toString();
export const addMonths = (month: Month, months: number) =>
  toMonth(Temporal.PlainYearMonth.from(month).add({ months }).toString());

/** The last day to ask about a statement. */
export const asksUntil = (finalOn: Day): Day => addDays(finalOn, QUESTION_DAYS);

/** The month a moment is in, in Chicago. The last hours of a month there are already the next month in UTC. */
export const monthOf = (epochMs: number) => monthOfDay(chicagoDayOf(epochMs));

/** The moment a day begins. A day is 23 or 25 hours long when the clocks change, so it ends when the next one begins. */
export function startOf(day: Day): Date {
  const start = chicagoStartOf(day);
  if (!start) throw new RangeError(`"${day}" is not a day such as 2027-03-31`);
  return start;
}

/**
 * The maker a payment's fan part goes to, or null. Only the link a member's first membership ever started from counts, never
 * their own, and only for a payment less than `months` months after their first one, by Chicago days. `months` is the
 * `Rules.fanMonths` the payment keeps.
 */
export function bringerOf(
  member: { userId: string; starts: readonly { startedAt: Date; broughtBy: string | null }[]; firstPaidAt: Date },
  paidAt: Date,
  months: number,
): string | null {
  const [first] = member.starts.toSorted((a, b) => a.startedAt.getTime() - b.startedAt.getTime());
  if (!first?.broughtBy || first.broughtBy === member.userId) return null;
  const ends = Temporal.PlainDate.from(chicagoDayOf(member.firstPaidAt.getTime())).add({ months }).toString();
  return chicagoDayOf(paidAt.getTime()) < ends ? first.broughtBy : null;
}

const MONDAY = 1,
  THURSDAY = 4,
  SATURDAY = 6,
  SUNDAY = 7;

/** The nth of a weekday in a month. The 0th is the last one of the month before. */
function nth(n: number, weekday: number, year: number, month: number) {
  const first = Temporal.PlainDate.from({ year, month, day: 1 });
  return first.add({ days: ((weekday - first.dayOfWeek + 7) % 7) + 7 * (n - 1) });
}

/** A holiday on a Saturday is kept on the Friday before, and one on a Sunday on the Monday after. */
function kept(year: number, month: number, day: number) {
  const on = Temporal.PlainDate.from({ year, month, day });
  return on.add({ days: on.dayOfWeek === SATURDAY ? -1 : on.dayOfWeek === SUNDAY ? 1 : 0 });
}

const holidays = (year: number) => [
  kept(year, 1, 1), // New Year's Day
  nth(3, MONDAY, year, 1), // Martin Luther King Jr. Day
  nth(3, MONDAY, year, 2), // Presidents' Day
  nth(0, MONDAY, year, 6), // Memorial Day, the last Monday of May
  kept(year, 6, 19), // Juneteenth
  kept(year, 7, 4), // Independence Day
  nth(1, MONDAY, year, 9), // Labor Day
  nth(2, MONDAY, year, 10), // Columbus Day
  kept(year, 11, 11), // Veterans Day
  nth(4, THURSDAY, year, 11), // Thanksgiving
  kept(year, 12, 25), // Christmas Day
  kept(year + 1, 1, 1), // the next New Year's Day, which can be kept on 31 December
];

/** Monday to Friday, and no US bank holiday. */
export function isWorkingDay(day: Day) {
  const on = date(day);
  return on.dayOfWeek < SATURDAY && !holidays(on.year).some(holiday => holiday.equals(on));
}

const inNextMonth = (month: Month, day: string): Day => `${addMonths(month, 1)}-${day}`;

/** The first day a month may close: the 8th of the next one. */
export const closesOn = (month: Month) => inNextMonth(month, "08");
/** The first day a month's statements may go final: the 10th of the next one. */
export const finalFrom = (month: Month) => inNextMonth(month, "10");
/** The moment ways to be paid are fixed for a month's payday: midnight as that 10th begins. A way saved at or after it waits. */
export const waysFixedAt = (month: Month) => startOf(finalFrom(month));
/** The day a month is paid: the 15th of the next one, or the next working day. */
export function paydayOf(month: Month): Day {
  let day = inNextMonth(month, "15");
  while (!isWorkingDay(day)) day = addDays(day, 1);
  return day;
}
/** The last payday on or before a day. */
export function lastPaydayBy(day: Day): Day {
  let month = addMonths(monthOfDay(day), -1);
  while (paydayOf(month) > day) month = addMonths(month, -1);
  return paydayOf(month);
}

/** The month whose payday comes next, today's too: the last one until it was paid, and then this one. */
export function paidNext(epochMs: number): Month {
  const month = monthOf(epochMs),
    before = addMonths(month, -1);
  return chicagoDayOf(epochMs) <= paydayOf(before) ? before : month;
}

/**
 * The last day of a payment that is for more than 31 days, or null when it is for 31 or fewer. Such a payment is split only
 * once that day has passed. It is longer only when both its Chicago days and its hours are, because a clock change can add an
 * hour to 31 days, or carry their end past midnight into one more.
 */
export function longUntil(starts: Date, ends: Date): Day | null {
  const last = chicagoDayOf(ends.getTime());
  const days = date(chicagoDayOf(starts.getTime())).until(last).days;
  return days > 31 && ends.getTime() - starts.getTime() > 31 * 86_400_000 ? last : null;
}
