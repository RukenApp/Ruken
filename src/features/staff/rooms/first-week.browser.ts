import type { RoomLine } from "../record-lines.ts";
import type { PostKind } from "../views.ts";
import type { PersonView } from "./people.browser.ts";

export { default as FirstWeek } from "../FirstWeek.svelte";
export { default as Practice } from "../Practice.svelte";

export const PRACTICE_CALLS = { game: ["accept", "send_back"], post: ["leave", "take_down"] } as const;
export type PracticeCall = (typeof PRACTICE_CALLS)[keyof typeof PRACTICE_CALLS][number];

/** How far someone is with practice. `of` is 0 when their job has no past cases to practise on. */
export interface PracticeScore {
  done: number;
  of: number;
  same: number;
}

/** One call of a first week, newest first in a list. */
export interface WeekCall {
  id: string;
  line: RoomLine;
  /** What the call was about, for whoever looks it over, when it is only words and they are still as they were. */
  post?: CallWords;
  /** The page a picture is still on, for whoever looks over the call that let it show. */
  page?: string;
  /** Where the case still opens. */
  href: string | null;
  /** What the person who looked it over said, or null while it waits. */
  look: { by: string | null; agreed: boolean; why: string | null } | null;
}
/** A first week, for the person whose week it is and for whoever runs it. */
export interface WeekView {
  person: PersonView;
  practice: PracticeScore;
  /** What they answered in practice, for whoever runs their week. */
  answers: { id: string; about: RoomLine["about"]; call: string; team: string }[];
  /** Empty once they work alone. */
  calls: WeekCall[];
  /** The pages of How we do it about their rooms, for the person whose week it is. */
  pages: { slug: string; title: string }[];
}

export interface PracticePost {
  kind: PostKind;
  game: string;
  words: string;
  title?: string;
  stars?: number;
}
export interface PracticeGame {
  kind: "game";
  game: string;
  maker: string;
  picture: string | null;
  rows: { title: string; value: string }[];
}
/** What a call was about, when it is something written. A link has no game. `note` is what staff told an extra's, an achievement's, a language's or a version's maker. */
export type CallWords = Omit<PracticePost, "kind" | "game"> & {
  kind: PostKind | "message" | "link" | "extra" | "achievement" | "language" | "edition";
  game?: string;
  note?: string;
};
/** A past case. Nothing in it says what the team did. */
export type PracticeCase = { id: string } & (PracticePost | PracticeGame);
export interface PracticeView extends PracticeScore {
  now: PracticeCase | null;
}
/** What the team did, once the person has made their own call, and the next case. */
export interface PracticeAnswer {
  call: string;
  team: PracticeCall;
  line: RoomLine;
  next: PracticeView;
}
