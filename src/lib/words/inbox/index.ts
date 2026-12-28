import { languagesFrom, pickLanguage } from "../index.ts";
import { words as en } from "./en.ts";
import type { InboxWordsShape } from "./shape.ts";

export type { InboxWordsShape };

function folder(): Record<string, InboxWordsShape> {
  try {
    // Vite turns this into one import per file at build time.
    return import.meta.glob<InboxWordsShape>(["./*.ts", "!./index.ts", "!./shape.ts"], {
      eager: true,
      import: "words",
    });
  } catch {
    // Outside Vite (bun's unit tests) there is no glob: English alone.
    return { "./en.ts": en };
  }
}

export const languages: ReadonlyMap<string, InboxWordsShape> = languagesFrom(folder());

/** The message to someone who may want to hurt themselves, as they and the person who sends it read it. */
export const careLines = (words: InboxWordsShape, country: string | null) =>
  [...words.care.lines, helpIn(words, country).line, ...country === "CA" ? [words.care.canada] : [], ...words.care.more];

/** Who to call where they live. */
export const helpIn = ({ care: { help } }: InboxWordsShape, country: string | null) =>
  country && Object.hasOwn(help, country) ? help[country as keyof typeof help] : help.US;

export function pickInboxWords(wanted: string | readonly string[] = []): InboxWordsShape {
  return pickLanguage(languages, en, wanted);
}
