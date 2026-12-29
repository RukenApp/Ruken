import type { Wanted } from "../index.ts";
import { together } from "../together.ts";
import { pickInviteWords } from "./index.ts";

/** What the public pages and the opening screen say while Ruken is invite only. The server sends it with the page, so while Ruken is open nobody downloads any of it. */
export function betaWords(wanted: Wanted) {
  const { beta: label, join, sent, home, waiting: { title, few } } = pickInviteWords(wanted);
  return { label, join, home: { ...home, line: together(home.line, sent) }, waiting: { title, line: few } };
}
export type BetaWords = ReturnType<typeof betaWords>;
