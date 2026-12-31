import type { Kind, Outcome } from "../../letters/letters.browser.ts";

export interface LetterRow {
  id: string;
  kind: Kind;
  at: string;
  /** When a private picture has to be down by, or something has to be back up. */
  dueAt: string | null;
  answeredAt: string | null;
  outcome: Outcome | null;
}
export interface LetterList {
  now: number;
  rows: LetterRow[];
}
export interface LetterView extends LetterRow {
  now: number;
  /** The number the writer was given. */
  number: string;
  name: string | null;
  email: string;
  /** What the page they wrote on was in, as `en`. */
  language: string;
  where: string | null;
  words: string | null;
  work: string | null;
  address: string | null;
  phone: string | null;
  /** They ticked everything their kind asks for, and signed it with their name. */
  signed: boolean;
  answer: string | null;
  /** The last thing staff asked them, while it still waits. */
  asked: string | null;
  askedAt: string | null;
  /** Whether the email with the last answer or question went. */
  told: boolean;
}
/** The longest answer. */
export const REPLY_LONGEST = 4000;

const OURS = /(?<![\w.@-])(?:https?:\/\/)?(?:www\.)?ruken\.io(\/(?!\/)[\w@./-]*)/gi;
/** The pages on Ruken that they point to, each once. Only an address of ours becomes a link, as anyone can write anything. */
export const pagesIn = (where: string | null) => [
  ...new Set([...(where ?? "").matchAll(OURS)].map(([, path]) => path!.replace(/[./]+$/, "")).filter(Boolean)),
];
