import { expect, it } from "bun:test";
import { POST as review } from "../../../src/routes/jobs/review/+server.ts";
import { POST as owner } from "../../../src/routes/jobs/first-owner/+server.ts";
import { POST as day } from "../../../src/routes/jobs/decision-day/+server.ts";
import { POST as money } from "../../../src/routes/jobs/money/+server.ts";
import { POST as payouts } from "../../../src/routes/jobs/payouts/+server.ts";
import { POST as staffAi } from "../../../src/routes/jobs/staff-ai/+server.ts";
import { POST as creators } from "../../../src/routes/jobs/creators/+server.ts";
import { POST as lookPosts } from "../../../src/routes/jobs/look-posts/+server.ts";
import {
  mayCheck,
  mayReadReports,
  ownerPhone,
  readReviewOrder,
  partsProblem,
  noteProblem,
} from "../../../src/features/checks/checks.ts";

it("every job here hides itself before reading the command or database", async () => {
  for (const handler of [review, owner, day, staffAi, lookPosts, creators, money, payouts]) {
    for (const [secret, token] of [
      [undefined, "undefined"],
      ["", ""],
      ["  ", "  "],
      ["example", ""],
      ["example", "other"],
    ]) {
      const request = new Request("https://example.test/", {
        method: "POST",
        headers: token ? { authorization: "Bearer " + token } : {},
      });
      expect((await handler({ request, locals: { root: { jobs: { secret } } } } as never)).status).toBe(404);
    }
  }
});

it("only game staff check games, moderators also see reports", () => {
  for (const role of ["owner", "head_curator", "curator"]) {
    expect(mayCheck([role])).toBe(true);
    expect(mayReadReports([role])).toBe(true);
  }
  for (const roles of [[], ["support", "finance"], ["moderator"]]) {
    expect(mayCheck(roles)).toBe(false);
    expect(mayReadReports(roles)).toBe(roles.includes("moderator"));
  }
});

it("accepts the first owner's formatted phone and international prefixes", () => {
  expect(ownerPhone("(312) 555-0100")).toBe("+13125550100");
  expect(ownerPhone("011 44 7700 900000")).toBe("+447700900000");
  expect(ownerPhone("00 44 7700 900000")).toBe("+447700900000");
  expect(ownerPhone("no number")).toBeNull();
});

it("rejects incomplete commands, foreign parts and repeated or incompatible reasons", () => {
  for (const bad of [
    null,
    {},
    { do: "drop" },
    { do: "look" },
    { do: "accept", game: "  " },
    ...[[], [null], [{ part: "bad", words: "No" }], [{ part: "name" }]].map(parts => ({
      do: "send-back",
      game: "abc",
      parts,
    })),
  ])
    expect(readReviewOrder(bad)).toHaveProperty("problem");
  const fix = { part: "about", reason: "rude" } as const;
  expect(partsProblem([fix, fix])).toBeTruthy();
  expect(partsProblem([{ ...fix, reason: "sideways" }])).toBeTruthy();
  for (const note of ["  ", "a\0", "Half a wave \ud83c", "x".repeat(501)]) {
    expect(noteProblem(note)).toBeTruthy();
    expect(partsProblem([{ part: "files", reason: "something_else", note }])).toBeTruthy();
  }
  expect(noteProblem("🌊".repeat(500))).toBeUndefined();
});

it("checks staff's words in a browser that has no isWellFormed", () => {
  const { isWellFormed } = String.prototype;
  Reflect.deleteProperty(String.prototype, "isWellFormed");
  try {
    expect(noteProblem("Half a wave \ud83c")).toBeTruthy();
    expect(noteProblem("A whole 🌊")).toBeUndefined();
  } finally {
    Object.defineProperty(String.prototype, "isWellFormed", {
      value: isWellFormed,
      writable: true,
      configurable: true,
    });
  }
});
