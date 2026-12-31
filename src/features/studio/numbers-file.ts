import type { Hidden } from "../../lib/hidden.ts";
import { csvCell, csvFile } from "../../lib/csv.ts";
import type { MakerWordsShape } from "../../lib/words/maker/index.ts";
import type { NumbersWords } from "../../lib/words/numbers/index.ts";
import type { SellingWords } from "../../lib/words/selling/index.ts";
import {
  deeperRows,
  moneyRows,
  type Earned,
  type Figure,
  type Figures,
  type Made,
  type Reported,
  type Scored,
} from "./numbers.ts";

interface Shown {
  game: { name: string; slug: string };
  figures: Figures;
  earned: Earned;
  made: Made;
  scored: Scored;
  reported: Reported | "failed" | null;
}
/** What Ruken keeps out of sight: the page leaves it out too. */
type Hides = ReadonlySet<Hidden>;
interface Words {
  maker: MakerWordsShape;
  selling: SellingWords;
  deep: NumbersWords;
}
/** The part of Numbers it is in, what it counts, how many, and of what. */
type Row = [part: string, what: string, value: Figure, unit: string];
type Ready = Extract<Figures, { state: "ready" }>;

/** The figures at the top, and those for each day. */
function mainRows(figures: Ready, earned: Earned, { maker, selling, deep: { sheet } }: Words, hides?: Hides): Row[] {
  const { numbers: w } = maker,
    { timePerPlayerMs: time, retention } = figures;
  return [
    [sheet.all, w.played, figures.peoplePlayed, sheet.people],
    [sheet.all, w.newPlayers, figures.newPlayers, sheet.people],
    [sheet.all, w.cameBack, figures.cameBack, sheet.people],
    [sheet.all, w.time, typeof time === "number" ? Math.round(time / 6000) / 10 : time, sheet.minutes],
    ...(hides?.has("early") ? [] : [[sheet.all, w.wishlists, figures.newWishlists, sheet.people] satisfies Row]),
    ...(earned && earned !== "failed"
      ? [[sheet.all, selling.numbers.earned, earned.cents / 100, sheet.dollars] satisfies Row]
      : []),
    ...figures.daily.map(({ day, people }): Row => [w.daily, day, people, sheet.people]),
    [w.retention, w.nextDay, retention.nextDay, sheet.percent],
    [w.retention, w.week, retention.afterWeek, sheet.percent],
    [w.retention, w.month, retention.afterMonth, sheet.percent],
    ...(figures.alike ? [[w.retention, sheet.alike, figures.alike, sheet.percent] satisfies Row] : []),
  ];
}

/** How people found the game, and what they play it on. */
function foundRows(deeper: NonNullable<Ready["deeper"]>, { maker, deep }: Words): Row[] {
  const { sheet } = deep,
    { feed, clips, sources, devices, places } = deeperRows(deeper, deep, deep.locale),
    shares = (title: string, groups: typeof sources): Row[] =>
      groups.map(({ key, share }) => [title, key, share, sheet.percent]);
  return [
    ...(deeper.since ? [[deep.feed.title, sheet.since, deeper.since, ""] satisfies Row] : []),
    ...feed.map(({ label, value }): Row => [deep.feed.title, label, value, sheet.times]),
    ...clips.flatMap(({ name, shown, tapped }): Row[] => [
      [deep.clips.title, name, shown, sheet.times],
      [deep.clips.title, name, tapped ?? maker.numbers.few, sheet.percentPlayed],
    ]),
    ...shares(deep.sources.title, sources),
    ...shares(deep.devices.title, devices),
    ...shares(deep.places.title, places),
  ];
}

const soldRows = (made: Exclude<NonNullable<Made>, "failed">, { deep }: Words): Row[] =>
  moneyRows(made, deep).flatMap(({ name, cents, sold }): Row[] => [
    [deep.money.title, name, cents / 100, deep.sheet.dollars],
    ...(sold === null ? [] : [[deep.money.title, name, sold, deep.sheet.sold] satisfies Row]),
  ]);

function reviewRows(scored: Exclude<NonNullable<Scored>, "failed">, { deep: { sheet, reviews } }: Words): Row[] {
  const rows: [what: string, value: number | null, unit: string][] = [
    [reviews.score, scored.score, sheet.stars],
    [sheet.before, scored.before, sheet.stars],
    [reviews.fresh, scored.fresh, sheet.reviews],
    [reviews.all, scored.all, sheet.reviews],
  ];
  return rows.flatMap(([what, value, unit]): Row[] => (value === null ? [] : [[reviews.title, what, value, unit]]));
}

/** Achievements, and what the game itself counts. */
function gameRows(
  { most, rarest, stats, events }: Reported,
  { maker, selling, deep: { sheet } }: Words,
  hides?: Hides,
): Row[] {
  const { numbers: said, achievements } = selling;
  const award = (label: string, one: typeof most): Row[] => {
    if (!one || hides?.has("store")) return [];
    const [name, percent] = typeof one === "string" ? [one, maker.numbers.few] : [one.name, one.percent ?? ""];
    return [[achievements.title, label + ": " + name, percent, sheet.percent]];
  };
  return [
    ...award(said.most, most),
    ...award(said.rarest, rarest),
    ...stats.flatMap(({ name, people, middle }): Row[] => [
      [said.stats, name, people, sheet.people],
      ...(middle === null ? [] : [[said.stats, name, middle, sheet.middle] satisfies Row]),
    ]),
    ...events.flatMap(({ name, people, times }): Row[] => [
      [said.events, name, people, sheet.people],
      ...(times === null ? [] : [[said.events, name, times, sheet.times] satisfies Row]),
    ]),
  ];
}

/** What Numbers shows, as a file any spreadsheet opens. A group that is too small to say has the same words here. */
export function numbersFile(
  { game, figures, earned, made, scored, reported }: Shown,
  words: Words,
  hides?: Hides,
): { name: string; body: string } {
  const { sheet } = words.deep;
  const rows =
    figures.state === "ready"
      ? [
          ...mainRows(figures, earned, words, hides),
          ...(figures.deeper ? foundRows(figures.deeper, words) : []),
          ...(made && made !== "failed" ? soldRows(made, words) : []),
          ...(scored && scored !== "failed" ? reviewRows(scored, words) : []),
          ...(reported && reported !== "failed" ? gameRows(reported, words, hides) : []),
        ]
      : [];
  return {
    name: sheet.name(game.slug, figures.period),
    body: csvFile([
      [sheet.columns.part, sheet.columns.what, sheet.columns.number, sheet.columns.unit].map(csvCell),
      ...rows.map(([part, what, value, unit]) => [
        csvCell(part),
        csvCell(what),
        typeof value === "number" ? String(value) : csvCell(value),
        csvCell(unit),
      ]),
    ]),
  };
}
