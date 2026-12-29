import { wordsIn, type Wanted } from "../index.ts";
import { words as en } from "./en.ts";
import type { CreatorDeskWords } from "./shape.ts";

export type { CreatorDeskWords };

export function pickCreatorDeskWords(wanted: Wanted = []): CreatorDeskWords {
  return wordsIn("creatordesk", en, wanted);
}
