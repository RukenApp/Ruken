import { ADULT_AGE } from "../../lib/account-rules.ts";
import { Temporal } from "@js-temporal/polyfill";
import { chicagoDayOf, type Clock } from "../../lib/clock.ts";
import { strictestAgeIn } from "./countries.ts";

/**
 * Age at sign-up. How old someone must be depends on where they live (`minAgeIn`). The birth date is
 * used once and never stored: the only fact kept is the date of the 18th birthday
 * (`User.adultOn`), as an ISO `YYYY-MM-DD` string here.
 * Every date is a calendar day in America/Chicago, the product's time zone, so a birthday starts at
 * Chicago midnight whatever the server's zone.
 */

export interface BirthDate {
  year: number;
  month: number;
  day: number;
}

export type AgeCheck =
  | { kind: "invalid" }
  /** No date is returned: nothing about a visitor who is too young may be stored. */
  | { kind: "too-young" }
  | { kind: "minor" | "adult"; adultOn: string };

function todayInChicago(clock: Clock): Temporal.PlainDate {
  return Temporal.PlainDate.from(chicagoDayOf(clock.epochMs()));
}

/**
 * The day someone born on `birth` turns `years` old. A 29 February birthday falls on 1 March in
 * a year without one (the common legal reading). Temporal's default would pick 28 February, so
 * the case is handled by hand.
 */
function birthdayAt(birth: Temporal.PlainDate, years: number): Temporal.PlainDate {
  const year = birth.year + years;
  if (birth.month === 2 && birth.day === 29 && !Temporal.PlainDate.from({ year, month: 1, day: 1 }).inLeapYear) {
    return Temporal.PlainDate.from({ year, month: 3, day: 1 });
  }
  return Temporal.PlainDate.from({ year, month: birth.month, day: birth.day });
}

/** Sorts a birth date into what sign-up does with it. A date that does not exist, or is after today, is `invalid`. */
export function ageCheck(date: BirthDate, clock: Clock, minAge: number): AgeCheck {
  let birth: Temporal.PlainDate;
  try {
    // `reject` refuses 30 February or month 13 instead of quietly moving them to a real day.
    birth = Temporal.PlainDate.from(date, { overflow: "reject" });
  } catch {
    return { kind: "invalid" };
  }
  const today = todayInChicago(clock);
  if (Temporal.PlainDate.compare(birth, today) > 0) return { kind: "invalid" };
  if (Temporal.PlainDate.compare(today, birthdayAt(birth, minAge)) < 0) return { kind: "too-young" };
  const adultOn = birthdayAt(birth, ADULT_AGE);
  return {
    kind: Temporal.PlainDate.compare(today, adultOn) < 0 ? "minor" : "adult",
    adultOn: adultOn.toString(),
  };
}

/**
 * Whether a person with this stored 18th birthday has had their birthday at `years`, today in Chicago. For someone born
 * on 29 February the stored day is 1 March, and so are their 13th and 14th birthdays.
 */
export function hasTurned(years: number, adultOn: Date, clock: Clock): boolean {
  // The DATE column reads back as UTC midnight of that day, so its ISO date is the day itself.
  const eighteenth = Temporal.PlainDate.from(adultOn.toISOString().slice(0, 10));
  return Temporal.PlainDate.compare(todayInChicago(clock), eighteenth.subtract({ years: ADULT_AGE - years })) >= 0;
}

/**
 * Whether a person with this stored 18th birthday is 18 or over today, in Chicago. An unknown age (`null`) is not:
 * every under-18 rule applies to it, as the schema says.
 */
export function isAdultOn(adultOn: Date | null, clock: Clock): boolean {
  return adultOn !== null && hasTurned(ADULT_AGE, adultOn, clock);
}

/** Whether someone has reached the lowest age to have an account where they live. One whose age isn't known hasn't. */
export function isOldEnough(
  person: { adultOn: Date | null; countryCode: string | null; regionCode: string | null },
  clock: Clock,
): boolean {
  return (
    person.adultOn !== null && hasTurned(strictestAgeIn(person.countryCode, person.regionCode), person.adultOn, clock)
  );
}

export function ageBand(adultOn: Date | null, clock: Clock) {
  if (!adultOn) return "under16";
  if (isAdultOn(adultOn, clock)) return "adult";
  return hasTurned(16, adultOn, clock) ? "under18" : "under16";
}
