import { wordsIn, type Wanted } from "../index.ts";
import { words as en } from "./en.ts";
import type { InboxWordsShape } from "./shape.ts";

export type { InboxWordsShape };

/** The message to someone who may want to hurt themselves, as they and the person who sends it read it. */
export const careLines = (words: InboxWordsShape, country: string | null) =>
  [...words.care.lines, helpIn(words, country).line, ...country === "CA" ? [words.care.canada] : [], ...words.care.more];

/** Who to call where they live. */
export const helpIn = ({ care: { help } }: InboxWordsShape, country: string | null) =>
  country && Object.hasOwn(help, country) ? help[country as keyof typeof help] : help.US;

export function pickInboxWords(wanted: Wanted = []): InboxWordsShape {
  return wordsIn("inbox", en, wanted);
}
