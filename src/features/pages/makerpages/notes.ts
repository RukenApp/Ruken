import { makerWords } from "../../checks/checks.browser.ts";

/** The send-back reasons the public pages show, each with the part of a game it is about. */
const shown = {
  not_good_enough: "files",
  breaks: "files",
  wont_start: "files",
  ads: "files",
  not_listed: "other_websites",
} as const;

export type SentBackNotes = Readonly<Record<keyof typeof shown, string>>;

/** What a maker reads for each reason, word for word, with `name` as the game's name. The server asks for them, so a
 *  reader's browser never loads Studio's words. */
export function sentBackNotes(name: string): SentBackNotes {
  return Object.fromEntries(
    Object.entries(shown).map(([code, part]) => [code, makerWords(part, code, null, name)]),
  ) as SentBackNotes;
}
