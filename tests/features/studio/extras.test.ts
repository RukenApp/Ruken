import { expect, it } from "bun:test";
import {
  lastDays,
  partsOf,
  rowOf,
  STEPS,
  tally,
  unanswered,
  workOn,
  type MyExtra,
} from "../../../src/features/studio/extras.ts";
import { words as w } from "../../../src/lib/words/selling/en.ts";
import { ids } from "../../../src/params/extrastep.ts";

const pass: MyExtra = {
  id: "pass",
  code: "moss-pass",
  codeFixed: true,
  kind: "pass",
  name: "Moss Pass",
  says: "Every level.",
  priceCents: 499,
  youGetCents: 318,
  picture: null,
  lastDay: "2027-03-31",
  state: "in_store",
  words: "In the store",
  sold: 31,
  change: null,
  why: null,
};

it("has an address for each question", () => {
  expect([...ids]).toEqual([...STEPS]);
});

it("asks the first question that has no answer, and nothing about a picture", () => {
  expect(unanswered(pass)).toBeNull();
  const blank = { ...pass, name: null, says: null, priceCents: null, lastDay: null };
  expect(unanswered(blank)).toBe("kind");
  expect(unanswered({ ...blank, kind: "keep" })).toBe("name");
  expect(unanswered({ ...blank, kind: "keep", name: "Hats" })).toBe("says");
  expect(unanswered({ ...blank, kind: "keep", name: "Hats", says: "Six hats." })).toBe("price");
});

it("works on the change beside an accepted extra, or on a new one, and on nothing else", () => {
  const change = { ...pass, state: "waiting" as const };
  expect(workOn(pass)).toBeNull();
  expect(workOn({ ...pass, state: "off", change })).toBe(change);
  const fresh = { ...pass, state: "sent_back" as const };
  expect(workOn(fresh)).toBe(fresh);
});

it("says the last day as it is, whatever the time zone, and a price with what its maker gets", () => {
  expect(rowOf(pass, w, "en")).toEqual({
    title: "Moss Pass",
    price: "$4.99",
    line: "A season pass · until March 31, 2027 · 31 sold",
  });
  expect(rowOf(pass, w, "en", 9858).line).toBe(
    "A season pass · until March 31, 2027 · 31 sold · $98.58 to you after fees",
  );
  // Its only sale went back, which is not the same as one whose money isn't counted yet.
  expect(rowOf({ ...pass, sold: 1 }, w, "en", 0).line).toEndWith("1 sold · $0.00 to you after fees");
  expect(rowOf({ ...pass, name: null, priceCents: null, lastDay: null, state: "draft", sold: 0 }, w, "en")).toEqual({
    title: "No name yet",
    price: undefined,
    line: "A season pass · go on from question 1",
  });
  expect(rowOf({ ...pass, state: "draft", sold: 0 }, w, "en").line).toBe(
    "A season pass · until March 31, 2027 · go on from question 5",
  );
  expect(partsOf(pass, w, "en").map(({ part, value }) => [part, value])).toEqual([
    ["kind", "A season pass"],
    ["lastDay", "March 31, 2027"],
    ["name", "Moss Pass"],
    ["says", "Every level."],
    ["picture", null],
    ["priceCents", "$4.99 · You get about $3.18"],
  ]);
});

it("offers the next of each day a season can end, today too, never one that is over or past a year", () => {
  expect(lastDays("2026-12-23")).toEqual(["2027-01-31", "2027-03-31", "2027-06-30"]);
  expect(lastDays("2027-03-31")).toEqual(["2027-03-31", "2027-06-30", "2028-01-31"]);
  expect(lastDays("2027-04-01")).toEqual(["2027-06-30", "2028-01-31", "2028-03-31"]);
});

it("counts what players can buy and what waits, for the tile on the game's home", () => {
  const change = { ...pass, state: "waiting" as const };
  expect(
    tally([
      pass,
      { ...pass, change },
      { ...pass, state: "off" },
      { ...pass, state: "waiting" },
      { ...pass, state: "draft" },
    ]),
  ).toEqual({ selling: 2, waiting: 2 });
});
