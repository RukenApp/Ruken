import type { RefundAsk } from "./asks.browser.ts";

/** What waits on the Desk beside the rooms: the refunds this person can answer. Unit J brings the rest. */
export interface DeskView { now: number; asks: RefundAsk[] }
