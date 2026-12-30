export { default as MoneyQuestions } from "../money/MoneyQuestions.svelte";

/** One line of a statement, or one person's part of it, with its amount. */
export interface StatementRow {
  says: string;
  more?: string;
  cents: string;
  /** It is what the question is about. */ asked?: true;
}
/** A question about someone's money that waits for its answer. */
export interface QuestionRow {
  posting?: boolean;
  id: string;
  /** Who asks. Null for someone who left. */
  name: string | null;
  /** Whose statement it is, when it isn't whoever asks. */
  studio: string | null;
  /** The month, and the line they ask about with its game, in words. */
  month: string;
  about: string;
  says: string;
  askedAt: string;
  /** For held money: how much, and why. */
  held: string | null;
  statement: { studio: string; lines: StatementRow[]; total: StatementRow; people: StatementRow[] };
  /** It is about this person's own money, and somebody else can answer. */
  own: boolean;
}
export interface QuestionsView {
  now: number;
  /** Whether this person may answer. */
  can: boolean;
  /** The most letters in an answer. */
  most: number;
  /** How many wait, which can be more than are shown. */
  n: number;
  /** How many of them aren't here, because their statement isn't as it was written. */
  missing: number;
  rows: QuestionRow[];
}
