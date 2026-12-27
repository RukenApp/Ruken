import { pickVersionWords } from "../../../lib/words/versions/index.ts";

/** A version as its maker reads it. */
export interface VersionRow {
  number: number;
  /** "1.4" */
  label: string;
  name: string | null;
  state: "live" | "before" | "waiting" | "sentBack" | "unused";
  /** Whether players can have it again right now. */
  ready: boolean;
  size: string;
  /** Whole days since players got it, it was sent back, or it was sent. */
  days: number;
  /** Why it was sent back, one line for each thing to fix. */
  why: string[];
}

/** What a version is called where makers read it: its number, then what is new in it. */
export function called({ number, label, name }: Pick<VersionRow, "number" | "label" | "name">, locale: string) {
  const { list } = pickVersionWords(locale);
  return number === 0 ? list.first(label) : name ? list.named(label, name) : label;
}
