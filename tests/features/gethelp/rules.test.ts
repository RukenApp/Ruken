import { expect, it } from "bun:test";
import {
  readCursor,
  studioCursor,
  studioQuery,
  fiveInRow,
  offered,
  readWords,
  threadState,
} from "../../../src/features/gethelp/rules.ts";
import { TestClock } from "../../support/test-clock.ts";

it("offers only the three player topics and measures trimmed code points", () => {
  for (const topic of ["save", "other", "wont_start"] as const) expect(offered(topic)).toBe(topic);
  for (const topic of ["bought", "unknown", null]) expect(offered(topic)).toBeUndefined();
  for (const char of ["a", "🎮"]) {
    expect(readWords(" " + char.repeat(1000) + "\n")).toBe(char.repeat(1000));
    expect(readWords(char.repeat(1001))).toBeNull();
  }
  for (const invalid of [null, 1, "\t", "", "\0"]) expect(readWords(invalid)).toBeNull();
});

it("waits exactly 48 hours for a reply unless answered or fixed", () => {
  const clock = new TestClock("2026-12-20T00:00Z");
  const last = { madeAt: new Date(clock.epochMs()), fromMaker: false };
  clock.advance(48 * 3600_000 - 1);
  expect(threadState("open", last, clock)).toBe("sent");
  clock.advance(1);
  expect(threadState("open", last, clock)).toBe("waiting");
  last.fromMaker = true;
  expect(threadState("open", last, clock)).toBe("answered");
  expect(threadState("fixed", last, clock)).toBe("fixed");
});

it("only counts the trailing run since the last answer", () => {
  const member = { fromMaker: false },
    answer = { fromMaker: true };
  const four = Array.from({ length: 4 }, () => member);
  expect(fiveInRow(four)).toBe(false);
  expect(fiveInRow([...four, member])).toBe(true);
  expect(fiveInRow([...four, answer, ...four])).toBe(false);
  expect(fiveInRow([answer, ...four, ...four])).toBe(true);
});

it("requires canonical Studio cursor dates, ids and filters", () => {
  const row = { at: "2026-12-20T12:00:00.000Z", id: "a".repeat(24) };
  const value = studioCursor(row);
  expect(readCursor(value)).toEqual(row);
  expect(studioQuery(new URLSearchParams({ show: "needs", before: value }))).toEqual({ show: "needs", cursor: row });
  expect(studioQuery(new URLSearchParams("show=other"))).toBeNull();
  for (const bad of [
    "",
    "!",
    "a".repeat(201),
    value + "=",
    studioCursor({ ...row, id: "bad" }),
    studioCursor({ ...row, at: row.at.replace("12-20", "02-30") }),
  ])
    expect(readCursor(bad)).toBeNull();
});
