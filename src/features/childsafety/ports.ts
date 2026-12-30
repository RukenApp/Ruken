import type { GameFrom } from "../record/record.browser.ts";

/**
 * What a locked thing was. `words` is what somebody wrote in a post, kept as a text file. `clip` and `game_picture` are a game's, whose
 * maker put them there. Slice 10a's fan clips add theirs here.
 */
export type SafetyKind = "photo" | "banner" | "words" | "fan_clip" | "clip" | "game_picture";

/** Where a lock was pressed, for its line. Our AI presses nowhere, so its line is in the Owner's own room. */
export type LockRoom = "held" | "find" | "reports" | "games" | "child_safety";
/** Our AI, when it is what locks a file, with the call it goes by. */
export type AiLock = { aiCallId: string | null };

/** Where a post was when our AI looked, or a person locked it: its game's name, its address on Ruken, and the words it answers, if it answers any. A game's clip has the game's own address. */
export type PostFacts = { game: string; address: string; answers: string | null };

/** What a report needs that we hold, copied when the thing is locked, because the account may go later. */
export type SafetyFacts = {
  name: string;
  handle: string | null;
  phone: string | null;
  /** Missing in a case from before people could sign in with one. */ email?: string | null;
  paidWith: string | null;
  /** The day they turn 18, as a date alone. Null when their age isn't known. */
  adultOn: string | null;
  country: string | null;
  region: string | null;
  joined: string;
  signIns: { ip: string | null; from: string; at: string; seen: string }[];
  /** Only for words and for a game's files, and not for a case from before this was kept. */
  post?: PostFacts;
  /** For a game's file: where a wrong call puts it back. */
  from?: GameFrom;
  /**
   * Its owner took it away before it was locked, while our AI looked at it, so a wrong call never puts it back. `lost` is one whose file was
   * gone by then too, with nothing of it left to keep: the Owner reads who and when, and has nothing to open.
   */
  taken?: "kept" | "lost";
};

/** What our AI found possible harm in and its owner took away before it could be locked. */
export type Taken = {
  kind: Exclude<SafetyKind, "words">;
  key: string;
  subjectId: string;
  uploaderId: string;
  sentAt: Date | null;
  wasUp: boolean;
  post?: PostFacts;
};

/** One row of the list. Nothing in it is personal but the name the held queue shows too, which is null once it was cleared. */
export type CaseRow = {
  id: string;
  kind: SafetyKind;
  stream?: true;
  name: string | null;
  lockedAt: string;
  reportedAt: string | null;
  notHarmAt: string | null;
};

export type SafetyCase = CaseRow & {
  uploaderId: string;
  /** Null for one put up before anything was checked. */
  sentAt: string | null;
  /**
   * It was on their page when it was locked, so others could have seen it. False for words is a post that was changed or deleted
   * between our AI's look and the hide: the case has the copy, and holds nothing. Saying those words again gets a case that does.
   */
  wasUp: boolean;
  /** Null once they were cleared. */
  facts: SafetyFacts | null;
  /** When a wrong call may be cleared. Null for one from before they were, which keeps everything. */
  clearsAt: string | null;
  /** Their page went with their account, the game is gone or full, or they took it away themselves, so a wrong call has nowhere to put the file back. */
  pageGone: boolean;
  /** The type of file, such as `jpg`. `stills` is what our AI was sent of a clip that was gone (`unpackStills`). */
  type: string;
  /** The move of its file isn't finished. It is tried again each time the case is opened, and every hour. */
  moving: boolean;
  /** Our AI locked it, and nobody on staff did. */
  byAi: boolean;
  lockedBy: string | null;
  reportedBy: string | null;
  reportNumber: string | null;
};
