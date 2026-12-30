import { WAIT_BUDGET_MS } from "../../../lib/machines/budget.ts";
import type { StaffWords } from "../../../lib/words/staff/index.ts";
import { send } from "../../actions/actions.browser.ts";
import type { Shut } from "../../looks/looks.browser.ts";
import type { Stopped } from "../../record/record.browser.ts";
import type { Rest } from "../finding.ts";
import type { Room } from "../jobs.ts";
import type {
  CashOutAsk,
  FinalAsk,
  FixAsk,
  GiveBackAsk,
  HoldAsk,
  PaydayAsk,
  RefundAsk,
  SaidAsk,
  SwitchAsk,
  WayAsk,
} from "./asks.browser.ts";
import type { Looks } from "./owner.browser.ts";

/** One line of Waiting now: how many things wait in a room, and since when the oldest has. `of` is what the AI's count is out of. */
export interface DeskRow {
  id: keyof StaffWords["desk"]["rows"];
  href: string;
  n: number;
  since: string | null;
  of?: number;
}
export interface DeskView {
  now: number;
  /** What waits, for the rooms this person may open. One with nothing in it is left out. */
  rows: DeskRow[];
  /** What this person can say yes or no to: new sign-ups back on, and refunds, which Money has no other room for. */
  asks: (
    RefundAsk | SwitchAsk | FinalAsk | GiveBackAsk | FixAsk | PaydayAsk | HoldAsk | SaidAsk | CashOutAsk | WayAsk
  )[];
  /** Why the Ask box waits, or null while it answers. */
  rest: Rest | null;
  /** The Owner is away, as the person looking has to know it: it is them, they cover, or they ask who does. */
  away: { who: "own" | "cover" | "other"; owner: string; until: string; cover: string | null } | null;
  /** What only the Owner is told: every staff sign-in of the last day, who got locked out, who looks at a lot of personal details, and which AI work stopped itself. `refused` is breaks of 10 minutes, and `hiding` that it hides no new post any more. `shut` is why nothing looks at new posts, or null while something does. `purge` is an account that couldn't be deleted for over a day. */
  watch: {
    shut: Shut | null;
    stopped: (Stopped | "refused" | "hiding" | "purge")[];
    signIns: { name: string | null; at: string[] }[];
    locked: { name: string | null; at: string }[];
    looks: Looks[];
  } | null;
  /** Nobody else on staff is an Owner or a Lead. */
  solo: boolean;
}

export type { Sample as AskAiSample } from "../AskAi.svelte";

export const QUESTION_LONGEST = 500;
/** What one question came to. One that is `no-role` was never sent anywhere. */
export type AskAnswer =
  | { state: "answered"; words: string; looked: string[] }
  | { state: "none" }
  | { state: "no-role"; room: Room }
  | { state: Rest };

/** The server gives the AI two of these, and what it does round that has one. */
const ASK_BUDGET_MS = 3 * WAIT_BUDGET_MS;
/** Asks the staff AI one question. `says` is why there is no answer. */
export async function askAi(
  question: string,
  { shell, ask }: StaffWords,
): Promise<{ answer?: AskAnswer; says?: string }> {
  try {
    const response = await send("/api/staff/ai/ask", { method: "POST", body: { question } }, ((url, init) =>
      fetch(url, { ...init, signal: AbortSignal.timeout(ASK_BUDGET_MS) })) as typeof fetch);
    if (response.ok) return { answer: (await response.json()) as AskAnswer };
    return { says: response.status === 429 ? shell.limited : response.status >= 500 ? ask.failed : shell.nogo };
  } catch {
    return { says: ask.failed };
  }
}
