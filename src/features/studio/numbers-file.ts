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

/** What Numbers shows, as a file any spreadsheet opens. A group that is too small to say has the same words here. */
export function numbersFile(
  {
    game,
    figures,
    earned,
    made,
    scored,
    reported,
  }: {
    game: { name: string; slug: string };
    figures: Figures;
    earned: Earned;
    made: Made;
    scored: Scored;
    reported: Reported | "failed" | null;
  },
  { maker: { numbers: w }, selling, deep }: { maker: MakerWordsShape; selling: SellingWords; deep: NumbersWords },
): { name: string; body: string } {
  const { sheet } = deep,
    { numbers: said, achievements } = selling;
  const rows: string[][] = [
    [sheet.columns.part, sheet.columns.what, sheet.columns.number, sheet.columns.unit].map(csvCell),
  ];
  const row = (part: string, what: string, value: Figure, unit: string) =>
    rows.push([
      csvCell(part),
      csvCell(what),
      typeof value === "number" ? String(value) : csvCell(value),
      csvCell(unit),
    ]);
  if (figures.state === "ready") {
    row(sheet.all, w.played, figures.peoplePlayed, sheet.people);
    row(sheet.all, w.newPlayers, figures.newPlayers, sheet.people);
    row(sheet.all, w.cameBack, figures.cameBack, sheet.people);
    row(
      sheet.all,
      w.time,
      typeof figures.timePerPlayerMs === "number"
        ? Math.round(figures.timePerPlayerMs / 6000) / 10
        : figures.timePerPlayerMs,
      sheet.minutes,
    );
    row(sheet.all, w.wishlists, figures.newWishlists, sheet.people);
    if (earned && earned !== "failed") row(sheet.all, said.earned, earned.cents / 100, sheet.dollars);
    for (const { day, people } of figures.daily) row(w.daily, day, people, sheet.people);
    for (const [key, name] of [
      ["nextDay", w.nextDay],
      ["afterWeek", w.week],
      ["afterMonth", w.month],
    ] as const)
      row(w.retention, name, figures.retention[key], sheet.percent);
    if (figures.alike) row(w.retention, sheet.alike, figures.alike, sheet.percent);
    if (figures.deeper?.since) row(deep.feed.title, sheet.since, figures.deeper.since, "");
    if (figures.deeper) {
      const { feed, clips, sources, devices, places } = deeperRows(figures.deeper, deep, deep.locale);
      for (const { label, value } of feed) row(deep.feed.title, label, value, sheet.times);
      for (const { name, shown, tapped } of clips) {
        row(deep.clips.title, name, shown, sheet.times);
        row(deep.clips.title, name, tapped ?? w.few, sheet.percentPlayed);
      }
      for (const [title, groups] of [
        [deep.sources.title, sources],
        [deep.devices.title, devices],
        [deep.places.title, places],
      ] as const)
        for (const { key, share } of groups) row(title, key, share, sheet.percent);
    }
    if (made && made !== "failed")
      for (const { name, cents, sold } of moneyRows(made, deep)) {
        row(deep.money.title, name, cents / 100, sheet.dollars);
        if (sold !== null) row(deep.money.title, name, sold, sheet.sold);
      }
    if (scored && scored !== "failed") {
      if (scored.score !== null) row(deep.reviews.title, deep.reviews.score, scored.score, sheet.stars);
      if (scored.before !== null) row(deep.reviews.title, sheet.before, scored.before, sheet.stars);
      if (scored.fresh !== null) row(deep.reviews.title, deep.reviews.fresh, scored.fresh, sheet.reviews);
      row(deep.reviews.title, deep.reviews.all, scored.all, sheet.reviews);
    }
    if (reported && reported !== "failed") {
      for (const [label, award] of [
        [said.most, reported.most],
        [said.rarest, reported.rarest],
      ] as const)
        if (award)
          row(
            achievements.title,
            label + ": " + (typeof award === "string" ? award : award.name),
            typeof award === "string" ? w.few : (award.percent ?? ""),
            sheet.percent,
          );
      for (const { name, people, middle } of reported.stats) {
        row(said.stats, name, people, sheet.people);
        if (middle !== null) row(said.stats, name, middle, sheet.middle);
      }
      for (const { name, people, times } of reported.events) {
        row(said.events, name, people, sheet.people);
        if (times !== null) row(said.events, name, times, sheet.times);
      }
    }
  }
  return { name: sheet.name(game.slug, figures.period), body: csvFile(rows) };
}
