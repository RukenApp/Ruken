import type { Went } from "../../money/money.browser.ts";

export { default as RukenMoney } from "../money/RukenMoney.svelte";

/** One month, or the year so far. In cents. */
export type MoneySpan = Went & {
  /** What makers are owed for these months. For a year it is what they were paid in it and what they are owed now. */
  owed: number;
  /** Ruken's percent of what an extra leaves. */
  percent: number;
} & ({
  /** As 2026-11. */
  month: string; state: "open" | "closed" | "final";
  finalOn: string | null;
  /** The day it is paid. Null once that has passed and nobody agreed to it. */
  paidOn: string | null;
} | {
  /** The first month of the year and the one it is now. */
  from: string; to: string;
  /** What makers are owed now. */
  still: number;
});
/** The month before this one first, when it has any money, then this month and the year. Empty while nobody ever paid. */
export interface MoneyView { spans: MoneySpan[] }
