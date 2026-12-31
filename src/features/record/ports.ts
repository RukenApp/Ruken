/** One account's job. The names are the database's `StaffJob`. */
export type StaffJob = "owner" | "lead" | "checker" | "help" | "money" | "read_only";

/** Who pressed, as plain data from `locals.staff`. A feature that decides takes one and spreads it into its line. */
export type Press = { actorId: string; job: StaffJob; why?: string; doneAlone: boolean };

type Actor =
  // A sign-in line can come before the person has a job.
  { actor: "person"; actorId: string; job: StaffJob | null } | { actor: "ai" | "system"; actorId?: never; job?: never };

/** `subjectId` is an opaque id: never a name, a number or an address. */
type Subject = { subjectKind: string; subjectId: string } | { subjectKind?: never; subjectId?: never };

/**
 * Codes, ids, counts and yes or no. `lines.ts` refuses anything else, and any number of 1,000,000,000 or more, which could
 * be a phone number. Put money in **cents**, never micros: a limit of $1,000 is 100,000.
 */
export type Detail = Record<string, string | number | boolean>;

/**
 * `action` is a dotted name, such as `report.page.take_down`. Two groups of names decide a chip in the Record room:
 * `sign_in` and `sign_in.*` are sign-ins, and `account.open`, `account.miss`, `account.details`, `account.whose` and `report.post.open` are look-ups.
 * `child_safety.look_change` and `child_safety.look_keep` are for the Owner alone: they say that someone asked. So is a
 * `child_safety.lock` that no person made.
 */
export type NewLine = Actor &
  Subject & {
    at: Date;
    action: string;
    room: string;
    why?: string;
    doneAlone?: boolean;
    aiCallId?: string;
    detail?: Detail;
  };

type Finding = { verdict: "fine" | "no" | "unsure"; sure: number };
/** One call through a port. Only the writer is asked a question: a member's words sent to a checker are never kept. */
type OneAiCall = Subject & { at: Date; adapter: string; purpose: string; answer?: string } & (
    | ({ port: "decisions" | "pictures" | "links" } & Finding)
    // One that gave no answer we could use. It may have cost something all the same.
    | { port: "decisions"; verdict?: never; sure?: never }
    | { port: "writer"; askedById?: string; question?: string }
  );
/** One that costs nothing. One with a cost doesn't fit here, so it can't be written as free. */
export type FreeAiCall = OneAiCall & { costMicros?: never };
/** One that can cost money, in micros (a millionth of a dollar). Only `settle` takes it, so none is made with nothing set aside. */
export type NewAiCall = OneAiCall & { costMicros: number };

type AppealKind = "appeal_changed" | "appeal_kept";
export type NoticeKind =
  | "page_report_left_up"
  | "page_report_taken_down"
  | "page_taken_down"
  | "page_back"
  | "picture_refused"
  | "picture_back"
  | "link_refused"
  | "link_back"
  | "post_hidden"
  | "post_back"
  | "message_taken_down"
  | "strike"
  | "hold"
  | "hold_lifted"
  | "message_report_left_up"
  | "message_report_taken_down"
  | AppealKind;

/** `reason` is a code the inbox has words for. There is no field for a reporter or for what was reported. */
export type NewNotice = { userId: string; at: Date; reason?: string } & (
  { kind: Exclude<NoticeKind, AppealKind> } | { kind: AppealKind; aboutGame: boolean }
);

/**
 * Whose lines a person may see: the Owner sees all of them, Leads and Read only everyone's but the ones for the Owner alone, and
 * anyone else their own.
 */
export type See = "owner" | "every" | { own: string };
export type RecordShow = "presses" | "ai" | "look_ups" | "sign_ins";
type About = { kind: string; id: string };
/**
 * What to look for: a line matches when it has one of these. Each has an index. `ai` in `RecordShow` has none, so asking for
 * Ruken AI's lines can read the whole record.
 */
export type Sought = { actions?: string[]; kinds?: string[]; actors?: string[]; subjects?: About[] };
/** `about` is one subject, matched exactly, and `ids` are lines to read again. */
export type LineAsk = {
  see: See;
  cursor?: string | null;
  show?: RecordShow;
  about?: About;
  any?: Sought;
  ids?: string[];
};

/** A line as a screen reads it. A name is null when the id is no member's, or is someone's who left. */
export type RecordLine = {
  id: string;
  at: string;
  actor: "person" | "ai" | "system";
  actorId: string | null;
  actorName: string | null;
  job: StaffJob | null;
  action: string;
  room: string;
  subjectKind: string | null;
  subjectId: string | null;
  subjectName: string | null;
  why: string | null;
  doneAlone: boolean;
  aiCallId: string | null;
  detail: Detail | null;
};

export type AiCallLine = {
  id: string;
  at: string;
  port: "decisions" | "writer" | "pictures" | "links";
  adapter: string;
  purpose: string;
  subjectKind: string | null;
  subjectId: string | null;
  subjectName: string | null;
  verdict: string | null;
  sure: number | null;
  costMicros: number;
  askedById: string | null;
  askedByName: string | null;
  question: string | null;
  answer: string | null;
};

/** What one of the AI's quick calls answered. `saw` is a short code, or nothing. */
export type AiFinding = {
  callId: string;
  at: Date;
  kind: string;
  id: string;
  purpose: string;
  verdict: Finding["verdict"];
  sure: number;
  saw: string;
};
/** What a call was about, and what it was asked: a game can be both waiting and reported. */
export type AiAbout = Pick<AiFinding, "kind" | "id" | "purpose">;

/** `agreed` is null until someone has checked the call. */
export type SpotCheck = AiCallLine & { agreed: boolean | null };
export type AiBudget = { limitMicros: number; spentMicros: number };

/** What a call is for. `words` and `pictures` look at what people put on Ruken, `staff` is the staff AI's own work, and `languages` writes makers' pages in other languages. */
export type AiLane = "words" | "pictures" | "staff" | "help" | "languages";
/**
 * Why no money was set aside: this day's share of the limit, the words' share of it, or all of it is used up. `over` is a lane
 * that stopped itself, because a call of its kind cost more than was set aside for it.
 */
export type AiStop = "day" | "words" | "month" | "over";
/**
 * What stopped itself, and waits until the Owner starts it again: a lane, or the paid looks at what people post, which rest when
 * the company's credit is used up or it turns our key away.
 */
export type Stopped = AiLane | "rest_money" | "rest_key";
/** Money set aside for one call, until `settle` counts what the call cost. `month` is the one it counts in, by its first day. */
export type AiHold = { id: string; micros: number; lane: AiLane; month: string };

/**
 * Somewhere in a game that a clip or a picture was, with all its row had. `up` is one that players had. A banner has no row, and neither has
 * the picture of news, of an extra in the store, or of what its maker works on for the store (`extra_draft`).
 */
export type GamePlace = { up: boolean } & (
  | { as: "clip"; shape: "upright" | "wide"; position: number; contentType: string; bytes: number }
  | {
      as: "picture";
      position: number;
      contentType: string;
      bytes: number;
      width: number | null;
      height: number | null;
      alt: string;
    }
  | { as: "banner" }
  | { as: "update"; id: string }
  | { as: "extra"; id: string }
  | { as: "extra_draft"; id: string }
);
/** The game a clip or a picture was taken out of, and each place it was in. */
export type GameFrom = { gameId: string; places: GamePlace[] };
