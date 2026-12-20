import { MIN_AGE, ADULT_AGE } from "../../lib/account-rules.ts";
import { Temporal } from "@js-temporal/polyfill";
import { chicagoDayOf, type Clock } from "../../lib/clock.ts";

/**
 * Age at sign-up. Ruken is for 13 and up. The birth date is used once and never stored: the only
 * fact kept is the date of the 18th birthday (`User.adultOn`), as an ISO `YYYY-MM-DD` string here.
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
  /** No date is returned: nothing about an under-13 visitor may be stored. */
  | { kind: "under13" }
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
  if (
    birth.month === 2 &&
    birth.day === 29 &&
    !Temporal.PlainDate.from({ year, month: 1, day: 1 }).inLeapYear
  ) {
    return Temporal.PlainDate.from({ year, month: 3, day: 1 });
  }
  return Temporal.PlainDate.from({ year, month: birth.month, day: birth.day });
}

/** Sorts a birth date into what sign-up does with it. A date that does not exist, or is after today, is `invalid`. */
export function ageCheck(date: BirthDate, clock: Clock): AgeCheck {
  let birth: Temporal.PlainDate;
  try {
    // `reject` refuses 30 February or month 13 instead of quietly moving them to a real day.
    birth = Temporal.PlainDate.from(date, { overflow: "reject" });
  } catch {
    return { kind: "invalid" };
  }
  const today = todayInChicago(clock);
  if (Temporal.PlainDate.compare(birth, today) > 0) return { kind: "invalid" };
  if (Temporal.PlainDate.compare(today, birthdayAt(birth, MIN_AGE)) < 0) return { kind: "under13" };
  const adultOn = birthdayAt(birth, ADULT_AGE);
  return {
    kind: Temporal.PlainDate.compare(today, adultOn) < 0 ? "minor" : "adult",
    adultOn: adultOn.toString(),
  };
}

/**
 * Whether a person with this stored 18th birthday is 18 or over today, in Chicago. An unknown age (`null`) is not:
 * every under-18 rule applies to it, as the schema says.
 */
export function isAdultOn(adultOn: Date | null, clock: Clock): boolean {
  if (adultOn === null) return false;
  // The DATE column reads back as UTC midnight of that day, so its ISO date is the day itself.
  const eighteenth = Temporal.PlainDate.from(adultOn.toISOString().slice(0, 10));
  return Temporal.PlainDate.compare(todayInChicago(clock), eighteenth) >= 0;
}

export function ageBand(adultOn: Date | null, clock: Clock) {
  if (!adultOn) return "under16";
  if (isAdultOn(adultOn, clock)) return "adult";
  const sixteen = Temporal.PlainDate.from(adultOn.toISOString().slice(0, 10)).subtract({ years: 2 });
  return Temporal.PlainDate.compare(todayInChicago(clock), sixteen) >= 0 ? "under18" : "under16";
}
