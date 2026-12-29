import { wordsIn, type Wanted } from "../index.ts";
import { words as en } from "./en.ts";
import type { TalkWords } from "./shape.ts";

export type { TalkWords };

export function pickTalkWords(wanted: Wanted = []): TalkWords {
  return wordsIn("talks", en, wanted);
}
