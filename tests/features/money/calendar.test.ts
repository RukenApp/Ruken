import { describe, expect, it } from "bun:test";
import {
  addDays,
  addMonths,
  closesOn,
  finalFrom,
  isMonth,
  isWorkingDay,
  lastPaydayBy,
  longUntil,
  monthOf,
  monthOfDay,
  paydayOf,
  startOf,
  toMonth,
  waysFixedAt,
} from "../../../src/features/money/calendar.ts";

const at = (iso: string) => new Date(iso);

describe("months and days", () => {
  it.each(["2026-11", "2027-01", "2099-12"])("takes %s as a month", text => {
    expect(isMonth(text)).toBe(true);
    expect(String(toMonth(text))).toBe(text);
  });

  it.each(["2026-13", "2026-00", "2026-1", "26-11", "2026-11-01", ""])('refuses "%s" as a month', text => {
    expect(isMonth(text)).toBe(false);
    expect(() => toMonth(text)).toThrow(RangeError);
  });

  it("counts months and days across the end of a year and through a leap February", () => {
    expect([0, 2, 11, -11].map(months => String(addMonths(toMonth("2026-11"), months)))).toEqual([
      "2026-11",
      "2027-01",
      "2027-10",
      "2025-12",
    ]);
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2027-03-01", -1)).toBe("2027-02-28");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
    expect(() => addDays("2027-02-29", 1)).toThrow(RangeError);
  });

  it("knows the month of a moment on both sides of a Chicago midnight", () => {
    // 23:59:59 on 30 November there, which is already December in UTC.
    expect(String(monthOf(Date.parse("2026-12-01T05:59:59Z")))).toBe("2026-11");
    expect(String(monthOf(Date.parse("2026-12-01T06:00:00Z")))).toBe("2026-12");
    expect(String(monthOf(startOf("2027-07-01").getTime() - 1))).toBe("2027-06");
    expect(String(monthOfDay("2028-02-29"))).toBe("2028-02");
  });

  it("starts a day at its own midnight, so a day is 23 or 25 hours long when the clocks change", () => {
    expect(startOf("2026-12-10")).toEqual(at("2026-12-10T06:00:00Z"));
    expect(startOf("2027-07-10")).toEqual(at("2027-07-10T05:00:00Z"));
    const hours = (day: string) => (startOf(addDays(day, 1)).getTime() - startOf(day).getTime()) / 3_600_000;
    expect(["2027-03-14", "2027-11-07", "2026-12-10"].map(hours)).toEqual([23, 25, 24]);
    expect(() => startOf("2027-02-29")).toThrow(RangeError);
  });
});

describe("US bank holidays", () => {
  // Written out by hand. One on a Saturday is kept on the Friday, and one on a Sunday on the Monday.
  it.each([
    [2026, ["01-01", "01-19", "02-16", "05-25", "06-19", "07-03", "09-07", "10-12", "11-11", "11-26", "12-25"]],
    [
      2027,
      ["01-01", "01-18", "02-15", "05-31", "06-18", "07-05", "09-06", "10-11", "11-11", "11-25", "12-24", "12-31"],
    ],
    [2028, ["01-17", "02-21", "05-29", "06-19", "07-04", "09-04", "10-09", "11-10", "11-23", "12-25"]],
  ])("are the only weekdays of %s nobody works", (year, holidays) => {
    const off: string[] = [];
    for (let day = `${year}-01-01`; day <= `${year}-12-31`; day = addDays(day, 1)) {
      const weekday = new Date(day).getUTCDay(),
        weekend = weekday === 0 || weekday === 6;
      if (weekend) expect(isWorkingDay(day), day).toBe(false);
      else if (!isWorkingDay(day)) off.push(day.slice(5));
    }
    expect(off).toEqual(holidays);
  });
});

describe("the dates of a month", () => {
  it("closes on the 8th, goes final from the 10th and is paid on the 15th of the next month", () => {
    const dates = (month: string) => [closesOn, finalFrom, paydayOf].map(dateOf => dateOf(toMonth(month)));
    expect(dates("2026-11")).toEqual(["2026-12-08", "2026-12-10", "2026-12-15"]);
    expect(dates("2026-12")).toEqual(["2027-01-08", "2027-01-10", "2027-01-15"]);
  });

  it.each([
    ["2027-04", "2027-05-17", "the 15th is a Saturday"],
    ["2027-07", "2027-08-16", "the 15th is a Sunday"],
    ["2027-01", "2027-02-16", "the 15th is Presidents' Day"],
    ["2027-12", "2028-01-18", "the 15th is a Saturday and that Monday is Martin Luther King Jr. Day"],
    ["2028-01", "2028-02-15", "the 15th is a Tuesday in a leap February"],
  ])("pays %s on %s, as %s", (month, day) => expect(paydayOf(toMonth(month))).toBe(day));

  it.each([
    ["2027-05-16", "2027-04-15"],
    ["2027-05-17", "2027-05-17"],
    ["2027-06-14", "2027-05-17"],
    ["2027-06-15", "2027-06-15"],
    ["2027-01-14", "2026-12-15"],
  ])("finds the last payday by %s: %s", (day, payday) => expect(lastPaydayBy(day)).toBe(payday));

  it("fixes ways to be paid at midnight as the 10th begins, in winter and in summer", () => {
    expect(waysFixedAt(toMonth("2026-11"))).toEqual(at("2026-12-10T06:00:00Z"));
    expect(waysFixedAt(toMonth("2027-06"))).toEqual(at("2027-07-10T05:00:00Z"));
  });
});

describe("a payment for longer than a month", () => {
  it("lasts until the day it ends, when it is for more than 31 days", () => {
    expect(longUntil(at("2027-03-05T18:00:00Z"), at("2028-03-05T18:00:00Z"))).toBe("2028-03-05");
    expect(longUntil(at("2027-03-05T18:00:00Z"), at("2027-04-06T17:00:00Z"))).toBe("2027-04-06");
  });

  it("is an ordinary one at 31 days, though 5 March to 5 April touches 32 dates", () => {
    expect(longUntil(at("2027-03-05T18:00:00Z"), at("2027-04-05T17:00:00Z"))).toBeNull();
  });

  it("counts days and not hours when the clocks change inside it", () => {
    // 31 days and one hour long, from midnight to midnight, as the clocks go back on 7 November.
    const [starts, ends] = [startOf("2027-10-10"), startOf("2027-11-10")];
    expect(ends.getTime() - starts.getTime()).toBe((31 * 24 + 1) * 3_600_000);
    expect(longUntil(starts, ends)).toBeNull();
    // 32 days less one hour, as they go forward on 14 March.
    expect(longUntil(startOf("2027-03-01"), startOf("2027-04-02"))).toBe("2027-04-02");
  });

  it("is an ordinary one at exactly 31 times 24 hours, though the clocks going forward end it a day later", () => {
    // From 23:30 on 4 March there to 00:30 on 5 April, which are 32 days apart.
    const starts = at("2027-03-05T05:30:00Z"),
      ends = at("2027-04-05T05:30:00Z");
    expect(ends.getTime() - starts.getTime()).toBe(31 * 24 * 3_600_000);
    expect(longUntil(starts, ends)).toBeNull();
    expect(longUntil(starts, new Date(ends.getTime() + 60_000))).toBe("2027-04-05");
  });

  it("reads both days in Chicago", () => {
    // Both are the evening before there: 1 March to 1 April.
    expect(longUntil(at("2027-03-02T03:00:00Z"), at("2027-04-02T03:00:00Z"))).toBeNull();
    // From the evening of 28 February to the morning of 1 April.
    expect(longUntil(at("2027-03-01T03:00:00Z"), at("2027-04-01T15:00:00Z"))).toBe("2027-04-01");
  });
});
