import { describe, expect, it } from "bun:test";
import {
  doubtsPaid,
  lastSaid,
  mayGoAgain,
  mayHaveArrived,
  movesWritten,
  notFound,
  stillWritten,
  type Asked,
  type Call,
  type Written,
} from "../../../src/features/money/looks.ts";

// A payout the provider doesn't find, by what it was asked and answered before. `15.5` is half past three in the afternoon of the first day.

const BEGAN = new Date("2027-04-15T00:00:00Z"),
  at = (hours: number) => new Date(BEGAN.getTime() + hours * 3_600_000);
const calls = (...rows: [hours: number, what: Call["what"], answer: string][]): Call[] =>
  rows.map(([hours, what, answer]) => ({ what, answer, at: at(hours) }));
const FIRST = [0, "send", "asking"] as const,
  first = (...more: [number, Call["what"], string][]) => calls([...FIRST], ...more);

describe("a payout the provider doesn't find", () => {
  it.each<[name: string, asked: Call[], hours: number, mayTry: boolean, lost: string | null]>([
    ["waits half an hour before a second try", first(), 0.49, false, null],
    ["may go again after that", first([0, "send", "unsure"]), 0.5, true, null],
    ["waits as long after each try", first([1, "send", "asking"]), 1.4, false, null],
    ["may go again until 23 hours after the first try", first([1, "send", "asking"]), 22.9, true, null],
    ["may not after that, however short ago the last one was", first([22, "send", "asking"]), 23, false, null],
    [
      "isn't lost until a day after the last one",
      first([23, "send", "asking"], [23, "send", "unsure"]),
      46.9,
      false,
      null,
    ],
    ["is lost then", first([23, "send", "asking"], [23, "send", "unsure"]), 47, false, "not-sent"],
    [
      "is lost after a day in which there was no answer to a look, once there is one",
      first([1, "find", "down"], [23, "find", "down"]),
      24,
      false,
      "not-sent",
    ],
    [
      "isn't tried again after a second try was told no",
      first([1, "send", "asking"], [1, "send", "short"]),
      3,
      false,
      null,
    ],
    ["keeps that as the reason", first([1, "send", "asking"], [1, "send", "short"]), 25, false, "short"],
    ["keeps whose fault it was", first([1, "send", "asking"], [1, "send", "refused:bank"]), 25, false, "bank"],
    ["is never lost once its key was seen", first([1, "send", "asking"], [1, "send", "seen"]), 500, false, null],
    ["is never lost once a send had a number, also another payout's", first([0, "send", "sent:co"]), 500, false, null],
    ["is never lost once a look found something", first([1, "find", "another:co"]), 500, false, null],
    ["is left alone when nobody wrote down a try", [], 500, false, null],
  ])("%s", (_, asked, hours, mayTry, lost) => {
    expect(notFound(asked, at(hours))).toEqual({ mayTry, lost });
  });

  it("may still go again while it only waits for the half hour, and never once anything ended that", () => {
    expect(mayGoAgain(first(), at(0.1))).toBe(true);
    for (const [hours, ...more] of [
      [23],
      [1, [1, "send", "seen"]],
      [1, [1, "send", "short"]],
      [1, [1, "find", "another:co"]],
    ] as [number, ...[number, Call["what"], string][]][])
      expect(mayGoAgain(first(...more), at(hours))).toBe(false);
    expect(mayGoAgain([], at(1))).toBe(false);
  });
});

describe("a written answer", () => {
  const written = (...more: [number, Call["what"], string][]) =>
    first([1, "find", "paid"], [2, "find", "sent"], [2, "written", "never-sent sent"], ...more);
  it.each<[name: string, calls: Call[], says: string, stands: boolean]>([
    ["isn't there", first([2, "find", "sent"]), "sent", false],
    ["counts while the search says the same", written([3, "find", "sent"]), "sent", true],
    ["ends when the search says something else", written([3, "find", "sent"]), "paid", false],
    ["doesn't begin again when the search goes back to that", written([3, "find", "stuck"]), "sent", false],
    [
      "isn't ended by a look with no answer, or another number",
      written([3, "find", "down"], [4, "find", "number:co"]),
      "sent",
      true,
    ],
    [
      "counts while the search answers about the same other payout",
      first(
        [1, "find", "another:co"],
        [2, "written", "never-sent another:co"],
        [3, "find", "another:co"],
        [4, "find", "down"],
      ),
      "another:co",
      true,
    ],
    [
      "ends when that is about one more",
      first([1, "find", "another:co"], [2, "written", "never-sent another:co"]),
      "another:co-2",
      false,
    ],
    ["is the last one", written([3, "find", "stuck"], [3, "written", "came-back stuck co"]), "stuck", true],
  ])("%s", (_, calls, says, stands) => {
    expect(stillWritten(calls, says)).toBe(stands);
  });

  // Where each answer takes it, by what Coinflow's search says: something about this payout, or about another one.
  it.each<[state: Asked, said: Written, moves: readonly Asked[] | null, odd: readonly Asked[] | null]>([
    ["sending", "never-sent", ["failed"], ["failed"]],
    ["sent", "arrived", ["paid"], ["paid"]],
    ["paid", "arrived", [], []],
    ["paid", "never-sent", null, null],
    ["paid", "came-back", ["returned"], ["returned"]],
    ["failed", "arrived", null, ["sent", "paid"]],
    ["failed", "never-sent", null, []],
    ["failed", "came-back", null, []],
    ["returned", "arrived", null, ["sent", "paid"]],
    ["returned", "never-sent", null, []],
    ["returned", "came-back", null, []],
  ])("for one that is %s and %s", (state, said, moves, odd) => {
    expect([movesWritten(state, said), movesWritten(state, said, true)]).toEqual([moves, odd]);
  });

  it("can be followed by one that says it arrived, for one that is back and only while the search answers about another payout", () => {
    const wrote = first([1, "find", "another:co"], [2, "written", "never-sent another:co"], [3, "find", "another:co"]);
    expect(
      (["sending", "sent", "paid", "failed", "returned"] as const).filter(state => mayHaveArrived(state, wrote)),
    ).toEqual(["failed", "returned"]);
    expect([
      mayHaveArrived("failed", [...wrote, ...calls([4, "find", "down"])]),
      mayHaveArrived("failed", [...wrote, ...calls([4, "find", "failed"])]),
      mayHaveArrived("failed", first()),
    ]).toEqual([true, false, false]);
  });

  it("is held against the last thing the search said, and never against whose number that was", () => {
    expect(lastSaid(first([1, "find", "sent"], [2, "find", "another:co"], [3, "find", "down"]))).toBe("another");
    expect(lastSaid(first([1, "find", "another:co"], [2, "find", "number:co"], [2, "find", "paid"]))).toBe("paid");
    expect(lastSaid(first([1, "find", "down"]))).toBeNull();
  });
});

describe("one that is paid", () => {
  const DAY = 24,
    stuck = (...more: [number, Call["what"], string][]) => first([1, "find", "paid"], [2, "find", "stuck"], ...more),
    arrived: [number, Call["what"], string] = [15 * DAY, "written", "arrived stuck co"];
  it.each<[name: string, calls: Call[], hours: number, doubted: boolean]>([
    ["is fine without a look", first(), 90 * DAY, false],
    ["is fine when it was stuck for no longer than 14 days", stuck([3, "find", "down"]), 14 * DAY + 2, false],
    ["is in doubt after that", stuck([3, "find", "down"], [4, "find", "number:co"]), 14 * DAY + 3, true],
    [
      "is counted from the last other answer",
      stuck([DAY, "find", "sent"], [2 * DAY, "find", "stuck"]),
      15 * DAY,
      false,
    ],
    ["is fine once it was written that it arrived", stuck(arrived), 60 * DAY, false],
    [
      "is in doubt when that was written before it was stuck",
      first([1, "find", "sent"], [15 * DAY, "written", "arrived sent co"], [16 * DAY, "find", "stuck"]),
      16 * DAY,
      true,
    ],
    [
      "stays so while the search goes on as it did",
      stuck(arrived, [16 * DAY, "find", "stuck"], [17 * DAY, "find", "down"]),
      60 * DAY,
      false,
    ],
    [
      "is in doubt again when the search says something else",
      stuck(arrived, [16 * DAY, "find", "sent"]),
      16 * DAY,
      true,
    ],
    [
      "and also when that is stuck once more",
      stuck(arrived, [16 * DAY, "find", "sent"], [17 * DAY, "find", "stuck"]),
      17 * DAY,
      true,
    ],
    ["is fine when the search agrees after all", stuck(arrived, [16 * DAY, "find", "paid"]), 60 * DAY, false],
    [
      "is fine once that was written again",
      stuck(arrived, [16 * DAY, "find", "sent"], [17 * DAY, "written", "arrived sent co"], [18 * DAY, "find", "sent"]),
      60 * DAY,
      false,
    ],
  ])("%s", (_, calls, hours, doubted) => {
    expect(doubtsPaid(calls, at(hours))).toBe(doubted);
  });
});
