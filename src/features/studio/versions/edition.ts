import type { Age, ContentAnswers } from "../../games/games.browser.ts";

/** A version players pick, beside the one for everyone, as its maker reads it. The code says edition (games/editions.ts). */
export interface MyEdition {
  code: string;
  name: string;
  line: string;
  /** Only for grown-ups who have shown their age. */
  adults: boolean;
  /** How it stands with a check. One that players have is `live` until its maker changes it. */
  state: "draft" | "waiting" | "sent_back" | "live";
  /** Whether players can pick it, as it was before any change. */
  out: boolean;
  /** "This happened today", in whole days: since players got it, and since it was sent. */
  outDays: number | null;
  sentDays: number | null;
  files: { repo: string | null; branch: string | null; folder: string; zip: string | null; size: string | null };
  /** The age its answers come to. Null before they are given. */
  age: Age | null;
  content: ContentAnswers | null;
  note: string;
  /** What stands between it and a check. */
  needs: ("files" | "ages" | "live")[];
  /** Why a person at Ruken sent it back. */
  why: string | null;
}

/** The questions about one, each on a page of its own. */
export const EDITION_STEPS = ["words", "files", "ages"] as const;
export type EditionStep = (typeof EDITION_STEPS)[number];

/** The look of each state, as the state pill has it. */
export const EDITION_LOOKS = { draft: "retired", waiting: "waiting", sent_back: "sentBack", live: "live" } as const;
