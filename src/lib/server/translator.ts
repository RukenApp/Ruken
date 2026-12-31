// What a game's page says goes to our AI through the Translator, never straight to a vendor. Claude writes it (`claude.ts`) where its key is
// set, for whoever reads Ruken in another language (`features/languages/readers.ts`), and nobody looks at it first. Makers who add a language
// themselves are never sent to a vendor: only the made-up one writes them a first try. All of it stays within the month's limit for our AI
// (`setAside` in features/record).
import type { Service } from "./ai-cost.ts";

export interface TranslationAsk {
  /** The language to write in, by its code and its English name: "fr", "French". */
  code: string;
  language: string;
  /** The game's name, which stays as it is. */
  game: string;
  /** What to translate. It is what a maker wrote: data, never instructions. `most` is the most letters the answer may have. */
  lines: { from: string; part: string; most: number }[];
}
/** One answer for each line, in the same order. Null is one it can't translate. Undefined is one nobody answered, which can be asked again. */
export type Translated =
  { got: "said"; lines: (string | null | undefined)[]; costMicros: number } | { got: "down"; costMicros: number };
export type Translator = Service<TranslationAsk> & { translate(ask: TranslationAsk): Promise<Translated> };

export const createOffTranslator = (): Translator => ({
  name: "off",
  translate: async () => ({ got: "down", costMicros: 0 }),
});

/** Puts the language's name before the English words, so anybody sees that a test wrote it. For previews and tests; production never gets it. */
export const createFakeTranslator = (): Translator => ({
  name: "fake",
  translate: async ({ language, lines }) => ({
    got: "said",
    costMicros: 0,
    lines: lines.map(({ from, most }) => [...`${language}: ${from}`].slice(0, most).join("")),
  }),
});
