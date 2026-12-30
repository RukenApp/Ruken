import type { Month } from "./calendar.ts";
import type { StatementPage, WayEnd } from "./month.ts";

// What the Studio inbox tells someone about money: their own pay, the statements they may read, and shares they are asked about.

/** How many days the Studio inbox tells something that needs nothing from them. The rest stays until it is put right. */
export const NEWS_DAYS = 90;
export const newsSince = (now: number) => new Date(now - NEWS_DAYS * 86_400_000);

/** What a question was about: a line of a statement, someone's part of it, or money that was held. */
export type AskedAbout = { line: StatementPage["lines"][number] } | { name: string | null; percent: number } | "held";

type Told =
  | { kind: "pool"; name: string | null }
  | { kind: "earned"; month: Month; cents: number }
  | { kind: "creator-answer"; month: Month }
  | { kind: "final"; statement: string; month: Month; studio: string | null; cents: number }
  | { kind: "paid"; cents: number; way: WayEnd | null }
  /** Their bank or wallet said no, and `cents` is what they are owed: 0 for nothing, and below that when they owe it. */
  | { kind: "no"; cents: number; way: WayEnd["kind"] }
  /** Where their money goes. `now` is null for one that another took the place of since. */
  | { kind: "changed"; now: WayEnd | null }
  | { kind: "confirm" }
  | { kind: "tax" }
  /** Their part of money a person looks at, and what came of it. */
  | { kind: "held" | "held-paid" | "held-fake"; cents: number; creator?: true }
  | { kind: "shares"; ask: string; name: string | null }
  | { kind: "agreed"; ask: string; studio: string | null; from: Month }
  | { kind: "answer"; statement: string; month: Month; about: AskedAbout };
/**
 * `id` is the row's own, so nothing is told twice. `at` is null for a tax form: only when it was last looked at is known, and that is no news.
 * `fresh`: it came since they last opened the Studio inbox.
 */
export type MoneyNews = { id: string; at: Date | null; fresh: boolean } & Told;
/** What there is to tell, and why some of it couldn't be read, for whoever keeps the errors. The rest is told all the same. */
export interface MoneyTold {
  news: MoneyNews[];
  missed: unknown[];
}
