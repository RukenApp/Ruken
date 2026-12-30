import { describe, expect, it } from "bun:test";
import { toMonth } from "../../../src/features/money/calendar.ts";
import {
  allAgreed,
  askFor,
  sharesFor,
  splitStarts,
  type Share,
  type Split,
} from "../../../src/features/money/split.ts";

const shares = (all: Record<string, number>): Share[] =>
  Object.entries(all).map(([userId, percent]) => ({ userId, percent }));
const split = (from: string, all: Record<string, number>, more: Partial<Split> = {}): Split => ({
  id: from,
  from: toMonth(from),
  at: new Date(`${from}-01T12:00:00Z`),
  shares: shares(all),
  ...more,
});

describe("who shares a month", () => {
  const splits = [split("2027-05", { fern: 60, leo: 40 }), split("2027-02", { fern: 85, leo: 15 })];
  const at = (month: string, ...more: Parameters<typeof sharesFor>[3][]) =>
    sharesFor("fern", toMonth(month), splits, ...more);

  it("is all the maker's until a split begins, then the newest that has begun", () => {
    expect(at("2027-01")).toEqual(shares({ fern: 100 }));
    expect([at("2027-02"), at("2027-04")]).toEqual([shares({ fern: 85, leo: 15 }), shares({ fern: 85, leo: 15 })]);
    expect(at("2027-05")).toEqual(shares({ fern: 60, leo: 40 }));
  });

  it("is the last one agreed, when two begin in the same month", () => {
    const later = split("2027-05", { fern: 50, ada: 50 }, { id: "a", at: new Date("2027-05-02T12:00:00Z") });
    for (const both of [
      [...splits, later],
      [later, ...splits],
    ])
      expect(sharesFor("fern", toMonth("2027-06"), both)).toEqual(shares({ ada: 50, fern: 50 }));
  });

  it("gives a leaver's part to the maker from the month after their last day", () => {
    const left = [{ userId: "leo", lastDay: "2027-02-28" }];
    expect(at("2027-02", left)).toEqual(shares({ fern: 85, leo: 15 }));
    expect(at("2027-03", left)).toEqual(shares({ fern: 100 }));
    expect(sharesFor("fern", toMonth("2027-03"), [split("2027-02", { ada: 70, leo: 30 })], left)).toEqual(
      shares({ ada: 70, fern: 30 }),
    );
  });
});

describe("a change", () => {
  const old = shares({ fern: 85, leo: 15 });

  it("asks everyone old and new, someone losing their share too, and asking is the maker's own yes", () => {
    expect(askFor("fern", old, shares({ fern: 90, ada: 10 }))).toEqual({
      parts: [
        { userId: "ada", had: 0, percent: 10, answer: null },
        { userId: "fern", had: 85, percent: 90, answer: "yes" },
        { userId: "leo", had: 15, percent: 0, answer: null },
      ],
    });
  });

  it("is agreed only when everyone has said yes", () => {
    expect(allAgreed([{ answer: "yes" }, { answer: "yes" }])).toBe(true);
    for (const answer of ["no", null] as const) expect(allAgreed([{ answer: "yes" }, { answer }])).toBe(false);
    expect(allAgreed([])).toBe(false);
  });

  it("starts the month after, in Chicago", () => {
    // 23:59 on 31 December there, then midnight.
    expect(String(splitStarts(Date.parse("2028-01-01T05:59:00Z")))).toBe("2028-01");
    expect(String(splitStarts(Date.parse("2028-01-01T06:00:00Z")))).toBe("2028-02");
  });

  it("takes ten people and whole percents that add up to 100, and nothing else", () => {
    const tens = (count: number) =>
      shares(Object.fromEntries(Array.from({ length: count }, (_, at) => [`p${at}`, 10])));
    expect(askFor("p0", old, tens(10))).toHaveProperty("parts");
    const refused: [Share[], string][] = [
      [[], "nobody"],
      [tens(11), "too-many"],
      [[...shares({ fern: 50 }), ...shares({ fern: 50 })], "twice"],
      [shares({ fern: 100, leo: 0 }), "percent"],
      [shares({ fern: 99.5, leo: 0.5 }), "percent"],
      [shares({ fern: 101, leo: -1 }), "percent"],
      [shares({ fern: 85, leo: 14 }), "sum"],
      [shares({ fern: 86, leo: 15 }), "sum"],
      [shares({ leo: 15, fern: 85 }), "same"],
    ];
    for (const [next, problem] of refused)
      expect(askFor("fern", old, next)).toEqual({ problem } as ReturnType<typeof askFor>);
  });
});
