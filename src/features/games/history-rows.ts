// A maker's history as a page shows it (history-read.ts).

/** What a line is about: a part of a game's page, something on it, or what was done with the game. */
export type ChangeKind =
  | "name"
  | "one_line"
  | "about"
  | "kind"
  | "facts"
  | "other_websites"
  | "files"
  | "age_rating"
  | "release"
  | "page_look"
  | "banner"
  | "clips"
  | "pictures"
  | "updates"
  | "extra"
  | "achievement"
  | "sent"
  | "used"
  | "state";

export interface Actor {
  name: string;
  photo: string | null;
  me: boolean;
}
/** One line. `by` is null for someone who left the team, and `helper` is the key that did it for them. */
export interface HistoryRow {
  id: number;
  at: Date;
  by: Actor | null;
  helper: string | null;
  game: { slug: string; name: string; /** False once it was deleted. */ there: boolean };
  what: ChangeKind;
  subjectId: string | null;
  subject: string | null;
  before: unknown;
  after: unknown;
  okBy: Actor | null;
  checked: boolean;
  /** Players don't have it yet. Null for a clip or a picture, where nothing says so. */
  waits: boolean | null;
  undone: boolean;
  /** For an undo: the change it undid. Null when that line is gone. */
  undid: {
    by: Actor | null;
    helper: string | null;
    what: ChangeKind;
    subject: string | null;
    before: unknown;
    after: unknown;
  } | null;
  isUndo: boolean;
  /** For an Owner, what undoing it does: it shows at once, players never got it, or it waits for a check. */
  undo: "now" | "unsent" | "check" | null;
}
/** Someone who came onto the team. */
export interface Joined {
  at: Date;
  by: Actor;
  role: "owner" | "edit" | "numbers";
}
export interface HistoryList {
  rows: HistoryRow[];
  joined: Joined[];
  /** The line to go on from, when there are more. */ more: number | null;
}
