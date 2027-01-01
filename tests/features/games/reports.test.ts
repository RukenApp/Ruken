import { describe, expect, it } from "bun:test";
import { isUrgent, NOTE_MAX, readReport, REASON_WORDS, REPORT_REASONS } from "../../../src/features/games/games.ts";

// What a report sends is never believed (report-a-game spec): only a known reason, and a note of 500 characters at most.

describe("readReport", () => {
  it.each(REPORT_REASONS)("reads the reason %s, with words for it", reason => {
    expect(readReport({ reason })).toEqual({ reason, note: null });
    expect(REASON_WORDS[reason]).not.toBe("");
  });

  it("puts what can't wait first, then the owner's three rules", () => {
    expect(REPORT_REASONS.filter(reason => isUrgent([{ reason }]))).toEqual(REPORT_REASONS.slice(0, 3));
    expect(REPORT_REASONS.slice(3, 6)).toEqual(["sexual", "gambling", "ads"]);
  });

  it("shows the twelve reasons in order, in plain words", () => {
    expect(REPORT_REASONS.map(reason => REASON_WORDS[reason])).toEqual([
      "Harm to a child",
      "A private picture shared without a yes",
      "Someone could get hurt",
      "Sexual content",
      "Gambling",
      "Ads",
      "Graphic violence",
      "Hate or bullying",
      "A scam or steals your info",
      "Copied from someone else",
      "It doesn't work",
      "Something else",
    ]);
  });

  it("keeps the note, trimmed, and an empty one as none", () => {
    expect(readReport({ reason: "ads", note: "  Ads every level. " })).toEqual({
      reason: "ads",
      note: "Ads every level.",
    });
    expect(readReport({ reason: "ads", note: "   " })).toEqual({ reason: "ads", note: null });
  });

  it("asks for a reason when there is none it knows", () => {
    for (const body of [null, "text", [], {}, { reason: "boring" }, { reason: 3 }, { note: "x" }])
      expect(readReport(body)).toEqual({ problem: "Pick what's wrong." });
  });

  it("refuses a note that is not text, or longer than the most it keeps", () => {
    expect(readReport({ reason: "ads", note: 7 })).toHaveProperty("problem");
    expect(readReport({ reason: "ads", note: "x".repeat(NOTE_MAX) })).toHaveProperty("reason");
    expect(readReport({ reason: "ads", note: "x".repeat(NOTE_MAX + 1) })).toHaveProperty("problem");
  });
});

it("counts Unicode code points and rejects a NUL before it reaches Postgres", () => {
  const note = "🌱".repeat(NOTE_MAX);
  expect(readReport({ reason: "broken", note })).toEqual({ reason: "broken", note });
  expect(readReport({ reason: "broken", note: "\0" })).toHaveProperty("problem");
});
