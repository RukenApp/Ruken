// What a line in another language may be, whoever wrote it.
import { inAsked } from "../../lib/words/asked.ts";
import { pickLanguagesWords } from "../../lib/words/gamelanguages/index.ts";
import { GameError, text } from "../games/games.ts";
import type { MyLine, Part } from "./lines.ts";

const w = inAsked(language => pickLanguagesWords(language).wrong);
type Rule = Pick<MyLine, "part" | "most">;

/** What may have more than one line, as in English. */
const LONG = new Set<Part>(["about", "update", "extra_says"]);
/** A line as it is kept. Broken letters are refused, and so are control characters, except a new line in what may have one. */
export function written(value: unknown, { part, most }: Rule) {
  const plain = text(value).replaceAll("\r\n", "\n").trim(),
    said = LONG.has(part) ? plain : plain.replace(/\s+/g, " ");
  if (!said || !said.isWellFormed() || /[^\P{Cc}\n]/u.test(said)) throw new GameError(w.words);
  if ([...said].length > most) throw new GameError(w.long(most));
  return said;
}

/** What our AI answered, held to the same rules as a maker's own words, or null. */
export function usable(value: unknown, line: Rule) {
  try {
    return written(value, line);
  } catch {
    return null;
  }
}
