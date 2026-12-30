import { describe, expect, it } from "bun:test";
import { ageCheck, hasTurned, isAdultOn } from "../../../src/features/accounts/age.ts";
import { minAgeIn } from "../../../src/features/accounts/countries.ts";
import { MIN_AGE } from "../../../src/lib/account-rules.ts";
import { TestClock } from "../../support/test-clock.ts";

// Ages are worked out once, at sign-up, in America/Chicago, from the injected Clock.
// October 2026 is daylight time there (UTC-5), so local midnight on Oct 14 is 05:00Z.
const justBeforeMidnight = new TestClock("2026-10-14T04:59:59Z"); // Oct 13, 23:59:59 in Chicago
const atMidnight = new TestClock("2026-10-14T05:00:00Z"); // Oct 14, 00:00:00 in Chicago

describe("ageCheck", () => {
  it("turns 18 at Chicago midnight on the birthday, not at UTC midnight", () => {
    const born = { year: 2008, month: 10, day: 14 };
    expect(ageCheck(born, justBeforeMidnight, MIN_AGE)).toEqual({ kind: "minor", adultOn: "2026-10-14" });
    expect(ageCheck(born, atMidnight, MIN_AGE)).toEqual({ kind: "adult", adultOn: "2026-10-14" });
  });

  it("refuses under 13 until Chicago midnight on the 13th birthday, and returns no date to store", () => {
    const born = { year: 2013, month: 10, day: 14 };
    expect(ageCheck(born, justBeforeMidnight, MIN_AGE)).toEqual({ kind: "too-young" });
    expect(ageCheck(born, atMidnight, MIN_AGE)).toEqual({ kind: "minor", adultOn: "2031-10-14" });
  });

  it("asks for 14 in Quebec, from Chicago midnight on the 14th birthday", () => {
    const born = { year: 2012, month: 10, day: 14 },
      quebec = minAgeIn("CA", "QC");
    expect(ageCheck(born, justBeforeMidnight, quebec)).toEqual({ kind: "too-young" });
    expect(ageCheck(born, justBeforeMidnight, minAgeIn("CA", "ON"))).toEqual({ kind: "minor", adultOn: "2030-10-14" });
    expect(ageCheck(born, atMidnight, quebec)).toEqual({ kind: "minor", adultOn: "2030-10-14" });
    // Born 29 February 2012: the 14th birthday in 2026 is 1 March.
    const leap = { year: 2012, month: 2, day: 29 };
    expect(ageCheck(leap, new TestClock("2026-02-28T18:00:00Z"), quebec)).toEqual({ kind: "too-young" });
    expect(ageCheck(leap, new TestClock("2026-03-01T18:00:00Z"), quebec)).toEqual({
      kind: "minor",
      adultOn: "2030-03-01",
    });
  });

  it("puts a 29 February birthday on 1 March in a year without one", () => {
    const born = { year: 2008, month: 2, day: 29 };
    expect(ageCheck(born, new TestClock("2026-02-28T18:00:00Z"), MIN_AGE)).toEqual({
      kind: "minor",
      adultOn: "2026-03-01",
    });
    expect(ageCheck(born, new TestClock("2026-03-01T18:00:00Z"), MIN_AGE)).toEqual({
      kind: "adult",
      adultOn: "2026-03-01",
    });
    // Born 29 Feb 2012: the 13th birthday in 2025 is 1 March too.
    expect(ageCheck({ year: 2012, month: 2, day: 29 }, new TestClock("2025-02-28T18:00:00Z"), MIN_AGE)).toEqual({
      kind: "too-young",
    });
  });

  it("always puts a 29 February 18th birthday on 1 March, since birth year + 18 is never a leap year", () => {
    expect(ageCheck({ year: 2000, month: 2, day: 29 }, atMidnight, MIN_AGE)).toEqual({
      kind: "adult",
      adultOn: "2018-03-01",
    });
    expect(ageCheck({ year: 2004, month: 2, day: 29 }, new TestClock("2021-06-01T12:00:00Z"), MIN_AGE)).toEqual({
      kind: "minor",
      adultOn: "2022-03-01",
    });
  });

  it("leaves other birthdays alone", () => {
    expect(ageCheck({ year: 2010, month: 2, day: 28 }, atMidnight, MIN_AGE)).toEqual({
      kind: "minor",
      adultOn: "2028-02-28",
    });
    expect(ageCheck({ year: 2010, month: 3, day: 1 }, atMidnight, MIN_AGE)).toEqual({
      kind: "minor",
      adultOn: "2028-03-01",
    });
  });

  it("calls an impossible date invalid", () => {
    expect(ageCheck({ year: 2010, month: 2, day: 30 }, atMidnight, MIN_AGE)).toEqual({ kind: "invalid" });
    expect(ageCheck({ year: 2010, month: 4, day: 31 }, atMidnight, MIN_AGE)).toEqual({ kind: "invalid" });
    expect(ageCheck({ year: 2010, month: 13, day: 1 }, atMidnight, MIN_AGE)).toEqual({ kind: "invalid" });
    expect(ageCheck({ year: 2010, month: 0, day: 1 }, atMidnight, MIN_AGE)).toEqual({ kind: "invalid" });
    // 2010 had no 29 February.
    expect(ageCheck({ year: 2010, month: 2, day: 29 }, atMidnight, MIN_AGE)).toEqual({ kind: "invalid" });
  });

  it("calls a date after today invalid, and today itself under 13", () => {
    expect(ageCheck({ year: 2026, month: 10, day: 15 }, atMidnight, MIN_AGE)).toEqual({ kind: "invalid" });
    expect(ageCheck({ year: 2026, month: 10, day: 14 }, atMidnight, MIN_AGE)).toEqual({ kind: "too-young" });
  });
});

describe("hasTurned", () => {
  it("finds the same 13th and 14th birthdays from the stored 18th as sign-up finds from the birth date", () => {
    for (const years of [13, 14]) {
      for (const born of [
        { year: 2012, month: 2, day: 28 },
        { year: 2012, month: 2, day: 29 },
        { year: 2012, month: 3, day: 1 },
      ]) {
        for (const day of ["02-27", "02-28", "03-01"]) {
          const clock = new TestClock(`${2012 + years}-${day}T18:00:00Z`);
          const { adultOn } = ageCheck(born, clock, 0) as { adultOn: string };
          expect(hasTurned(years, new Date(adultOn), clock), `${years}, ${JSON.stringify(born)}, ${day}`).toBe(
            ageCheck(born, clock, years).kind !== "too-young",
          );
        }
      }
    }
  });
});

describe("isAdultOn", () => {
  // adultOn is stored as a DATE, which Prisma reads as UTC midnight of that day.
  const eighteenOn = (day: string) => new Date(`${day}T00:00:00Z`);

  it("counts a person as an adult from Chicago midnight on their 18th birthday", () => {
    expect(isAdultOn(eighteenOn("2026-10-14"), justBeforeMidnight)).toBe(false);
    expect(isAdultOn(eighteenOn("2026-10-14"), atMidnight)).toBe(true);
  });

  it("counts a later 18th birthday as not yet, and an earlier one as an adult", () => {
    expect(isAdultOn(eighteenOn("2031-10-14"), atMidnight)).toBe(false);
    expect(isAdultOn(eighteenOn("1990-01-01"), atMidnight)).toBe(true);
  });

  it("counts an unknown age as not an adult", () => {
    expect(isAdultOn(null, atMidnight)).toBe(false);
  });
});
