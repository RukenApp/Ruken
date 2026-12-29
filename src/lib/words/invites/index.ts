import { wordsIn, type Wanted } from "../index.ts";
import { words as en } from "./en.ts";
import type { InviteWords } from "./shape.ts";

export type { InviteWords };

export function pickInviteWords(wanted: Wanted = []): InviteWords {
  return wordsIn("invites", en, wanted);
}
