import { expect, it } from "bun:test";
import { asksUntil } from "../../../src/features/money/calendar.ts";
import { askable, heldId, heldKey, QUESTION_LONGEST, questionIn } from "../../../src/features/money/questions.ts";

it("keeps what was typed without the space round it, and nothing that is empty, too long or can't be kept", () => {
  expect(questionIn("  Why so few?\nIt was 9.  ")).toBe("Why so few?\nIt was 9.");
  expect(questionIn(" " + "a".repeat(QUESTION_LONGEST) + " ")).toHaveLength(QUESTION_LONGEST);
  for (const wrong of ["", " \n ", "a".repeat(QUESTION_LONGEST + 1), "a\0b", "a\ud800", 5, null, undefined, ["Why?"]])
    expect(questionIn(wrong)).toBeNull();
  // Both halves of an emoji are one letter to Postgres.
  expect(questionIn("Why? 🦎")).toBe("Why? 🦎");
});

it("takes questions for 90 days, over a leap day and a change of the clocks", () => {
  expect([asksUntil("2026-12-10"), asksUntil("2027-12-10")]).toEqual(["2027-03-10", "2028-03-09"]);
});

it("has a key for each line and each person", () => {
  expect(
    askable({
      lines: [
        { key: "fans", cents: 5 },
        { key: "sales:one", cents: 1 },
      ],
      people: [
        { userId: "a", percent: 60, cents: 4 },
        { userId: "b", percent: 40, cents: 2 },
      ],
    }),
  ).toEqual(["fans", "sales:one", "person:0", "person:1"]);
  expect([heldKey("abc"), heldId("held:abc"), heldId("fans")]).toEqual(["held:abc", "abc", null]);
});
