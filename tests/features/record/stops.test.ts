import { expect, it } from "bun:test";
import { stopFor } from "../../../src/features/record/stops.ts";

// The stops of the AI moderation spec, section 7, at the owner's $25 a month.
const limit = 25_000_000,
  day = 2_500_000,
  words = 20_000_000;

it.each([
  ["all of the month", "pictures", limit - 5, 0, 5, null],
  ["a millionth over the month", "pictures", limit - 5, 0, 6, "month"],
  ["a free call once the month is used up", "staff", limit, 0, 0, "month"],
  ["the last of the words' share", "words", words - 5, 0, 5, null],
  ["a millionth over the words' share", "words", words - 5, 0, 6, "words"],
  ["a picture when words have stopped", "pictures", words, 0, 5, null],
  ["the staff AI when words have stopped", "staff", words, 0, 5, null],
  ["the last of a day", "pictures", day - 5, day - 5, 5, null],
  ["a millionth over a day", "pictures", day - 5, day - 5, 6, "day"],
  ["the last of the help chat's share", "help", 12_500_000 - 5, 0, 5, null],
  ["a millionth over the help chat's share", "help", 12_500_000 - 5, 0, 6, "words"],
  ["the last of the help chat's day, half of everyone else's", "help", 1_250_000 - 5, 1_250_000 - 5, 5, null],
  ["a millionth over the help chat's day", "help", 1_250_000 - 5, 1_250_000 - 5, 6, "day"],
  ["the staff AI when the help chat has stopped", "staff", 12_500_000, 1_250_000, 5, null],
  ["the last of the languages' share", "languages", words - 5, 0, 5, null],
  ["a millionth over the languages' share", "languages", words - 5, 0, 6, "words"],
  ["the last of the languages' day", "languages", day - 5, day - 5, 5, null],
  ["a millionth over the languages' day", "languages", day - 5, day - 5, 6, "day"],
  ["words over both the day and their share, by the one that lasts longer", "words", words, day, 5, "words"],
] as const)("%s", (_, lane, month, today, micros, stop) => {
  expect(stopFor({ limit, month, day: today }, lane, micros)).toBe(stop);
});

it("lets nothing through with no limit, or for a cost that is no number", () => {
  expect(stopFor({ limit: 0, month: 0, day: 0 }, "pictures", 0)).toBe("month");
  expect(stopFor({ limit, month: 0, day: 0 }, "pictures", Number.NaN)).toBe("month");
});
