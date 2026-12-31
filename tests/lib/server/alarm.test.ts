// What went wrong where nobody looks (src/lib/server/alarm.ts): told to Sentry, once in a while, and grouped.
import { afterAll, beforeEach, expect, it, spyOn } from "bun:test";
import * as sentry from "@sentry/sveltekit";
import { alarm } from "../../../src/lib/server/alarm.ts";
import { TestClock } from "../../support/test-clock.ts";

const report = spyOn(sentry, "captureException").mockReturnValue("");
const line = spyOn(console, "error").mockImplementation(() => {});
// All test files run in one process, so what is quiet here is heard again after.
afterAll(() => {
  report.mockRestore();
  line.mockRestore();
});
// Other test files say lines of their own before these begin.
beforeEach(() => {
  report.mockClear();
  line.mockClear();
});
const said = () =>
  report.mock.calls.map(([error, hint]) => [
    (error as Error).message,
    (hint as { fingerprint: string[] }).fingerprint.join(),
  ]);

it("tells of a line, and of the same line again only after a while", () => {
  const clock = new TestClock("2026-12-31T00:00:00Z");
  alarm("The test's own line: NoAnswer", clock);
  clock.advance(14 * 60_000);
  alarm("The test's own line: NoAnswer", clock);
  expect(said()).toEqual([["The test's own line: NoAnswer", "The test's own line: NoAnswer"]]);
  clock.advance(2 * 60_000);
  alarm("The test's own line: NoAnswer", clock);
  expect(report).toHaveBeenCalledTimes(2);
  expect(line).toHaveBeenCalledTimes(3);
});

it("sends no id, and puts lines that differ in a number in one report", () => {
  alarm("Payout 1b4e28ba-2fa1-41d2-883f-0016d3cca427 stopped: Error");
  alarm("Payout cma1x2y3z stopped: Error");
  alarm("Payouts nobody can explain: 3");
  expect(said()).toEqual([
    ["Payout # stopped: Error", "Payout # stopped: Error"],
    ["Payout # stopped: Error", "Payout # stopped: Error"],
    ["Payouts nobody can explain: 3", "Payouts nobody can explain: #"],
  ]);
});
