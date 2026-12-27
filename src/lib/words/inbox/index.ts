import { wordsIn, type Wanted } from "../index.ts";
import { words as en } from "./en.ts";
import type { InboxWordsShape } from "./shape.ts";

export type { InboxWordsShape };

/** The message to someone who may want to hurt themselves, as they and the person who sends it read it. */
export const careLines = ({ care: { lines, canada, more } }: InboxWordsShape, inCanada: boolean) => [...lines, ...inCanada ? [canada] : [], ...more];

export function pickInboxWords(wanted: Wanted = []): InboxWordsShape {
  return wordsIn("inbox", en, wanted);
}
