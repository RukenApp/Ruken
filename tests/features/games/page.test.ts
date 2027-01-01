import { expect, it } from "bun:test";
import { achievement, duration, gameSize, visibleAges } from "../../../src/features/games/page.ts";
import { words } from "../../../src/lib/words/gamepage/en.ts";

it("keeps adult links for adults and hides 16+ from younger teens", () => {
  expect(visibleAges(null)).toEqual(["age_3", "age_7", "age_12", "age_16"]);
  expect(visibleAges({ ageBand: "under16" })).toEqual(["age_3", "age_7", "age_12"]);
  expect(visibleAges({ ageBand: "under18" })).toEqual(visibleAges(null));
  expect(visibleAges({ ageBand: "adult" })).toEqual([...visibleAges(null), "age_18"]);
});
it("withholds hidden words until earned, and rarity until the 50th player and the tenth who has it", () => {
  const row = { hidden: true, retired: false, title: "Secret", description: "Find a star." };
  expect(achievement(row, false, 3, 49)).toEqual({
    title: null,
    description: null,
    percent: null,
    earned: false,
    retired: false,
    secret: true,
  });
  expect(achievement(row, true, 3, 50)).toEqual({
    title: row.title,
    description: row.description,
    percent: "few",
    earned: true,
    retired: false,
    secret: true,
  });
  // Nobody can work a small group out of a percent, however many play. Nobody at all reads the same.
  const percent = (count: number, players: number) => achievement(row, false, count, players).percent;
  expect([
    percent(10, 49),
    percent(0, 50),
    percent(9, 100),
    percent(9, 5000),
    percent(10, 50),
    percent(50, 5000),
  ]).toEqual([null, "few", "few", "few", 20, 1]);
});
it("labels the entire clip in minutes and seconds", () => {
  expect(duration(61500)).toBe("1:02");
});
it.each([
  [300, "Under 1 MB", "Under 1 megabyte"],
  [1_000_000, "1 MB", "1 megabyte"],
  [87_530_000, "88 MB", "88 megabytes"],
  [500_000_000, "500 MB", "500 megabytes"],
])("gives the size of %d bytes, on screen and aloud", (bytes, shown, spoken) => {
  expect(gameSize(bytes, "en", words.under, "short")).toBe(shown);
  expect(gameSize(bytes, "en", words.under, "long")).toBe(spoken);
});
