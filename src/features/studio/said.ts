// What a maker said about a game, written out part by part, for the lists in Studio and for an Owner who looks at what changed.
import type { ChangesWords } from "../../lib/words/changes/index.ts";
import { pickKindWords } from "../../lib/words/kinds/index.ts";
import type { MakerWordsShape } from "../../lib/words/maker/index.ts";
import type { WordsShape } from "../../lib/words/shape.ts";
import { languageNames, type Part } from "../games/games.browser.ts";
import { release, type Summary } from "./rooms.ts";

const labels = (keys: string[], names: Record<string, string>) => keys.map(key => names[key] ?? key).join(", ");

export function saidOf(
  a: Summary,
  words: WordsShape,
  { content, checks, questions: q, rooms: r, studio: w, locale }: MakerWordsShape,
): [Part, string, string][] {
  const choices: Record<string, string> = content.choices;
  const topics = Object.values(a.contentAnswers ?? {})
    .filter(value => value !== "none")
    .map(value => choices[String(value)]);
  return [
    ["name", checks.parts.name[0], a.name],
    ["one_line", checks.parts.one_line[0], a.oneLine],
    ["files", checks.parts.files[0], a.repoFullName || (a.zip?.name ?? "")],
    ["pictures", r.clips, r.clipCount(a.clips, a.pictures)],
    ["about", checks.parts.about[0], a.about],
    ["kind", checks.parts.kind[0], labels(a.kind, pickKindWords(locale))],
    [
      "facts",
      checks.parts.facts[0],
      [
        labels(a.controls, w.controls),
        labels(a.playerModes, q.playerModes),
        labels(a.languages, languageNames(words.locale)),
        labels(a.serverAreas, w.areas),
        labels(a.goodToKnow, w.good),
        a.playsOffline === null ? "" : a.playsOffline ? r.offline : r.online,
      ]
        .filter(Boolean)
        .join(" · "),
    ],
    [
      "age_rating",
      checks.parts.age_rating[0],
      [a.age && words.gamePage.ages[a.age], ...topics, a.contentNote].filter(Boolean).join(" · "),
    ],
    ["release", checks.parts.release[0], a.releasedAt ? release(a.releasedAt, words.locale) : q.now],
    ["other_websites", r.sites, a.hosts.replaceAll("\n", ", ")],
  ];
}

/** One part of a game as it was and as it would be. `before` is null in a game that was never out, where all of it is new. */
export interface Change {
  part: Part;
  label: string;
  before: string | null;
  after: string;
}
/** What an Owner looks at, in the order of the game's page: each part that changed, or every one of a game that was never out. */
export function changesIn(
  { live, parts, before, after }: { live: boolean; parts: readonly Part[]; before: Summary; after: Summary },
  words: WordsShape,
  maker: MakerWordsShape,
): Change[] {
  const old = new Map(saidOf(before, words, maker).map(([part, , said]) => [part, said]));
  return saidOf(after, words, maker).flatMap(([part, label, said]) =>
    part === "pictures" || (live && !parts.includes(part))
      ? []
      : [{ part, label, before: live ? old.get(part)! : null, after: said }],
  );
}

/** What an Owner is asked, or only what is new once nobody asks. */
export const changeTitle = (
  ask: { by: string | null; back: unknown } | null,
  live: boolean,
  game: string,
  w: ChangesWords,
) => (!ask || ask.back ? w.title.new(game) : (live ? w.title.page : w.title.first)(ask.by, game));

/** Where words were put in: what comes before and after them, and whether any were taken out. Whole words only. */
export function putIn(before: string, after: string) {
  const old = before.split(/(\s+)/),
    now = after.split(/(\s+)/);
  let start = 0,
    end = 0;
  while (start < old.length && start < now.length && old[start] === now[start]) start++;
  while (end < old.length - start && end < now.length - start && old.at(-1 - end) === now.at(-1 - end)) end++;
  const added = now.slice(start, now.length - end).join("");
  return {
    head: now.slice(0, start).join(""),
    added,
    tail: now.slice(now.length - end).join(""),
    taken:
      old
        .slice(start, old.length - end)
        .join("")
        .trim() !== "",
  };
}
