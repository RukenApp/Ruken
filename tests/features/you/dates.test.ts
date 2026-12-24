import { expect, it } from "bun:test";
import { boughtDay, playedDay, releaseTime } from "../../../src/features/you/dates.ts";
import { words } from "../../../src/lib/words/you/en.ts";

it("shows minutes when the viewer's local release is between hours", () => {
  const date = new Date("2027-01-30T15:00:00Z");
  expect(releaseTime(date, "en", "Asia/Kolkata")).toMatch(/^8:30\sPM/);
  expect(releaseTime(date, "en", "UTC")).toMatch(/^3\sPM/);
});

it("says the local day something was bought, and the year only when it isn't this one", () => {
  const day = (date: string) => boughtDay(new Date(date), new Date("2027-01-02T12:00Z"), "en", "Asia/Kolkata");
  expect(day("2026-12-31T20:00Z")).toBe("January 1");
  expect(day("2026-12-31T12:00Z")).toBe("December 31, 2026");
});

it("uses local calendar days for Played", () => {
  const day = (date: string) => playedDay(new Date(date), new Date("2026-12-19T20:00Z"), "en", "Asia/Kolkata", words);
  expect(day("2026-12-19T17:00Z")).toBe("Yesterday");
  expect(day("2026-12-13")).toBe("Last week");
  expect(day("2026-12-05")).toBe("2 weeks ago");
  expect(day("2026-10-01")).toBe("In October");
});
