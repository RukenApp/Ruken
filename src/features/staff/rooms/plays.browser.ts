import { WAIT_BUDGET_MS } from "../../../lib/machines/budget.ts";
import type { StaffWords } from "../../../lib/words/staff/index.ts";
import { send } from "../../actions/actions.browser.ts";
import type { HoldReason, HoldSharer } from "../../money/money.browser.ts";
import { MONEY_WAIT_MS } from "./asks.browser.ts";
import type { Why } from "./find.browser.ts";

export { default as HeldPlays } from "../money/HeldPlays.svelte";

/** One game's share of a month. */
export interface PlaysRow {
  id: string;
  name: string | null;
  studio: string | null;
  cents: number;
}
/** A studio's month as a hold sees it. `people` are those it is shared with, in the order that a hold shares in, with what each is still owed. */
export interface PlaysStudio {
  id: string;
  name: string | null;
  owed: number;
  people: HoldSharer[];
}
/**
 * An account that played it, with the day it was made and no name: whose it is comes only after a why. `id` is
 * a key of this game and month, and not the account's. `gone`: nobody has it any more, so it has no name to say. Its `weight` and the game's are in
 * billionths of a cent, written out because they are too long for a number. `held` is what other holds have of what it brought, in cents, and null when none names it.
 */
export interface PlaysAccount {
  id: string;
  gone: boolean;
  made: string;
  seconds: number;
  weight: string;
  held: number | null;
}
export interface PlaysGame {
  id: string;
  name: string | null;
  cents: number;
  weight: string;
  /** What of it no other hold has. */
  left: number;
  /** Null when nobody can say any more what each account brought. `more`: these aren't all of them. */
  accounts: PlaysAccount[] | null;
  more: boolean;
}
export interface PlaysView {
  creators?: { id: string; name: string | null }[];
  creator?: {
    id: string;
    source: string | null;
    players: { id: string; made: string; came: string | null; cents: number }[];
  };
  /** May pick "The law" as a why. */
  law: boolean;
  /** The newest months that are final, as 2027-03, and the one that is shown. */
  months: string[];
  month: string | null;
  /** The address that was typed, and whether nobody has it. */
  at: string;
  missing: boolean;
  games: PlaysRow[];
  /** The one at that address, or the one of the game. Null too when it made nothing that month. */
  studio: PlaysStudio | null;
  game: PlaysGame | null;
  /** Letting this money go takes two people whoever asks, so the page may say so. */
  two: boolean;
  /** Some of what this studio made is the reader's own and somebody else can look, so the page says nothing of it. */
  own: boolean;
}
/** How many of the biggest shares show while no studio is picked. */
export const MOST_GAMES = 50;
/** How many more accounts each Show more brings, and the most there can be on the page. */
export const MORE_ACCOUNTS = 100,
  MOST_ACCOUNTS = 1000;

/** What the page's address holds. */
export const playsQuery = (asked: { month: string; at?: string; creator?: string; game?: string; show?: number }) =>
  String(new URLSearchParams(Object.entries(asked).flatMap(([name, value]) => (value ? [[name, String(value)]] : []))));

/** Whose an account is, and where it opens. */
export interface Whose {
  name: string;
  href: string | null;
}
/** Says why, and answers whose account it is or what stopped it. */
export async function whoseIs(
  body: { studio: string; month: string; game: string; account: string; why: Why },
  { shell, failed }: StaffWords,
): Promise<Whose | { says: string }> {
  try {
    const response = await send("/api/staff/money/plays", { method: "POST", body }, ((url, init) =>
      fetch(url, { ...init, signal: AbortSignal.timeout(WAIT_BUDGET_MS) })) as typeof fetch);
    if (response.ok || response.status === 409) return (await response.json()) as Whose | { says: string };
    return { says: response.status === 429 ? shell.limited : response.status === 404 ? shell.changed : failed };
  } catch {
    return { says: failed };
  }
}

/** Holds money. `cents` is what was held. `late`: no answer came back, and it may have been held. */
export async function holdIt(
  body: {
    studio: string;
    month: string;
    creator?: string;
    game?: string;
    people?: string[];
    reason: HoldReason;
    note: string;
    owed: number;
  },
  { shell, failed }: StaffWords,
): Promise<{ cents?: number; says?: string; late?: true }> {
  try {
    const response = await send("/api/staff/money/holds", { method: "POST", body }, ((url, init) =>
      fetch(url, { ...init, signal: AbortSignal.timeout(MONEY_WAIT_MS) })) as typeof fetch);
    if (response.ok || response.status === 409) return (await response.json()) as { cents?: number; says?: string };
    const { status } = response;
    return status >= 500
      ? { says: failed, late: true }
      : { says: status === 429 ? shell.limited : status === 404 ? shell.changed : shell.nogo };
  } catch {
    return { says: failed, late: true };
  }
}
