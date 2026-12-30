import { expect, it } from "bun:test";
import { chartOf, deeperRows, type Figures } from "../../../src/features/studio/numbers.ts";
import { numbersFile } from "../../../src/features/studio/numbers-file.ts";
import { pickMakerWords } from "../../../src/lib/words/maker/index.ts";
import { pickNumbersWords } from "../../../src/lib/words/numbers/index.ts";
import { pickSellingWords } from "../../../src/lib/words/selling/index.ts";

const few = "Fewer than 10",
  deep = pickNumbersWords("en"),
  words = { maker: pickMakerWords("en"), selling: pickSellingWords("en"), deep };
const deeper = {
  since: null,
  feed: { shown: 18_400, watched: 9_900, played: 1_610, stayed: few, ofWatched: 16, ofPlayed: null },
  clips: [
    { shape: "upright" as const, n: 1, poster: "/a", shown: 8200, tapped: 12, best: true },
    { shape: "wide" as const, n: 1, poster: "/b", shown: few, tapped: null, best: false },
  ],
  sources: [
    { key: "feed", share: 100 },
    { key: "friend", share: few },
  ],
  devices: [{ key: "tablet", share: 100 }],
  places: [
    { key: "MX", share: 60 },
    { key: "other", share: 40 },
  ],
};
const figures: Figures = {
  state: "ready",
  period: "7d",
  showsPlayerCount: true,
  peoplePlayed: 1240,
  newPlayers: 812,
  cameBack: 428,
  timePerPlayerMs: 905_000,
  newWishlists: few,
  retention: { nextDay: 38, afterWeek: 21, afterMonth: few },
  change: { peoplePlayed: 18, newPlayers: 22, cameBack: null, timePerPlayerMs: 0, newWishlists: null },
  daily: [
    { day: "2027-02-27", people: 110 },
    { day: "2027-03-02", people: few },
  ],
  alike: 30,
  deeper,
};

it("draws a day nobody played on, and finds the best one", () => {
  expect(chartOf(figures.daily)).toEqual({
    most: 110,
    best: { day: "2027-02-27", people: 110 },
    days: [
      { day: "2027-02-27", people: 110 },
      { day: "2027-02-28", people: 0 },
      { day: "2027-03-01", people: 0 },
      { day: "2027-03-02", people: few },
    ],
  });
  expect(chartOf([{ day: "2027-03-02", people: few }])).toMatchObject({ best: null, most: 1 });
  expect(chartOf([])).toBeNull();
});

it("names clips, countries and groups, and has no part of a group that is too small", () => {
  const rows = deeperRows(deeper, deep, "en");
  expect(rows.clips.map(({ name, line }) => [name, line])).toEqual([
    ["Upright clip 1", "Shown 8,200 times · 12% tapped Play"],
    ["Wide clip 1", "Shown fewer than 10 times"],
  ]);
  expect([rows.sources, rows.places]).toEqual([
    [
      { key: "The feed", share: 100 },
      { key: "Sent by a friend", share: few },
    ],
    [
      { key: "Mexico", share: 60 },
      { key: "Other places", share: 40 },
    ],
  ]);
  expect(rows.feed.map(({ hint }) => hint)).toEqual([undefined, undefined, "16% of watchers", null]);
});

it("makes a spreadsheet with everything the page shows, and no name a spreadsheet would run", () => {
  const { name, body } = numbersFile(
    {
      game: { name: "Moss Runner", slug: "moss-runner" },
      figures,
      earned: { cents: -505, change: null },
      made: { extras: [{ id: "x", name: "Moss Pass", cents: 9858, sold: 31 }], pool: 5130 },
      scored: { score: 4.6, before: 4.5, fresh: 14, all: 128 },
      reported: {
        most: { name: "Coin Keeper", percent: 64 },
        rarest: few,
        stats: [],
        events: [{ id: "a", name: "=SUM(A1)", stopped: false, people: 31, times: 44 }],
      },
    },
    words,
  );
  expect(name).toBe("ruken-moss-runner-numbers-7d.csv");
  const lines = body.slice(1).trimEnd().split("\r\n");
  expect(lines[0]).toBe('"Part","What","Number","Counted in"');
  for (const line of [
    '"All of it","People played",1240,"people"',
    '"All of it","Time per player",15.1,"minutes"',
    '"All of it","New wishlists","Fewer than 10","people"',
    '"All of it","You earned",-5.05,"US dollars"',
    '"People played each day","2027-03-02","Fewer than 10","people"',
    '"Do they come back?","Next day",38,"percent"',
    '"From the feed to playing","Saw a clip",18400,"times"',
    '"Your clips","Upright clip 1",12,"percent who tapped Play"',
    '"Your clips","Wide clip 1","Fewer than 10","times"',
    '"Where they came from","Sent by a friend","Fewer than 10","percent"',
    '"Where they live","Mexico",60,"percent"',
    '"Achievements","Most earned: Coin Keeper",64,"percent"',
    '"Money","Moss Pass",98.58,"US dollars"',
    '"Money","Moss Pass",31,"sold"',
    '"Money","Play time from members",51.3,"US dollars"',
    '"Reviews","Score now",4.6,"stars"',
    '"Reviews","New reviews",14,"reviews"',
    '"Reviews","Score before",4.5,"stars"',
    '"Reviews","All reviews",128,"reviews"',
    `"What happens in your game","'=SUM(A1)",44,"times"`,
  ])
    expect(lines).toContain(line);
  const closed = numbersFile(
    {
      game: { name: "Moss Runner", slug: "moss-runner" },
      figures: { ...figures, deeper: null },
      earned: null,
      made: null,
      scored: null,
      reported: null,
    },
    words,
  ).body;
  expect(closed).not.toContain("Your clips");
});
