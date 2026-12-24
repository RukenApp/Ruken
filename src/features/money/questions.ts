import { addDays, type Month, type Day } from "./calendar.ts";
import type { HoldReason } from "./holds.ts";
import type { StatementDocument, StatementPage } from "./month.ts";

// Questions about a statement. Someone who may read one asks about one of its lines, and a person at Ruken answers once.

/** The most letters in a question and in its answer. The table has the same. */
export const QUESTION_LONGEST = 500, ANSWER_LONGEST = 1000;
/** How many days after a statement is final someone may ask about it, and how many questions they may ask in one day. */
export const QUESTION_DAYS = 90, QUESTIONS_A_DAY = 10;
/** What was typed as it is kept, or null for no words, too many, and what Postgres can't keep. */
export function questionIn(typed: unknown): string | null {
  const says = typeof typed === "string" && !/[\0\p{Surrogate}]/u.test(typed) ? typed.trim() : "";
  return says && says.length <= QUESTION_LONGEST ? says : null;
}
/** The last day to ask about a statement. */
export const asksUntil = (finalOn: Day): Day => addDays(finalOn, QUESTION_DAYS);

/** What someone's own part of a statement is called in a question. The lines have a key of their own, and this is the person's place in what was written, which never changes. */
export const personKey = (at: number) => `person:${at}`;
/** What money that is held is called in a question, on the statement of its studio and month. */
export const heldKey = (holdId: string) => `held:${holdId}`;
export const heldId = (key: string) => key.startsWith("held:") ? key.slice(5) : null;
/** Every line and every part on a statement that can be asked about. */
export const askable = ({ lines, people }: Pick<StatementDocument, "lines" | "people">) => [...lines.map(({ key }) => key), ...people.map((_, at) => personKey(at))];

/** What became of a question. `asked`: another one about that line waits for its answer. `late`: the days are over. `many`: that was all for today. */
export type AskedLine = "sent" | "asked" | "late" | "many";
/** One of the reader's own questions about a statement. Nobody else who shares it sees them. */
export interface LineQuestion { line: string; says: string; answer: string | null; answeredOn: Day | null }

/** What the reader may ask, and asked, about money that is held, once its month has a statement. */
export interface HeldAsk { statement: string; mayAsk: boolean; questions: LineQuestion[] }

/** One that waits for an answer, as staff read it. `whose` has everyone whose money it is about. */
export interface WaitingQuestion {
  earned?: EarnedLine[];
  id: string; userId: string; name: string | null;
  line: string; says: string; askedAt: Date;
  whose: string[];
  /** Whoever asks is the one whose statement it is. */
  theirs: boolean;
  /** The hold it is about: the reason its people read, and all of it. */
  held: { says: HoldReason; cents: number } | null;
  statement: Pick<StatementPage, "month" | "studio" | "cents" | "lines"> & { people: { key: string; name: string | null; percent: number; cents: number }[] };
}

export interface EarnedLine {
  key: string; cents: number; players: number | "few";
  source: "clips" | "streams" | "players-back" | "players-again";
  game?: string; studio?: string;
}
export interface EarnedHold { key: string; cents: number; reason: HoldReason }
export interface EarnedSummary { month: Month; cents: number; paid: Day | null }
export interface EarnedMonth extends EarnedSummary {
  id: string; finalOn: Day; lines: EarnedLine[]; holds: EarnedHold[]; questions: LineQuestion[]; mayAsk: boolean;
}
export interface EarnedPage {
  month: Month; players: number | "few"; under18: boolean; paid: number; payments: number; shared: boolean;
  coming: { cents: number; on: Day } | null; waits: number;
  months: EarnedSummary[]; latest: EarnedLine[]; held: (EarnedHold & { month: Month })[];
}
