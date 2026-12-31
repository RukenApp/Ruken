import type { MoneyPageWords } from "../../../lib/words/moneypages/index.ts";
import { localeOf } from "../../../lib/words/format.ts";
import type { PayPage, ShareAskView } from "../../money/money.browser.ts";
import { fetchWithin } from "../../../lib/machines/budget.ts";

/** What a press about someone's money was answered. `offline` never got there, `gone` is someone who is signed out by now, and `missing` isn't there for them. */
export interface Said {
  outcome: string;
  proof?: string;
  /** The end of the phone number a code went to. */
  end?: string;
  /** The form to open. */
  url?: string;
  /** The bank or the wallet that was saved, or that wasn't, and the first payday that uses it. */
  kind?: "bank" | "usdc";
  last4?: string;
  way?: string;
  /** That payday, or the day someone can be asked for shares again. */
  from?: string;
  /** The Studio inbox says it too. */
  told?: boolean;
  /** Who said no to shares, and can't be asked again yet. */
  names?: (string | null)[];
  /** The ask that was made, or the one to look at first. */
  id?: string | null;
  /** The ask for shares, as it is after the press. */
  ask?: ShareAskView;
}

/** What someone asks about: a line of a statement, or money that is held, which counts to its month's statement. */
export interface About {
  earnedMonth?: string;
  statement: string;
  line: string;
  /** It in words. */ title: string;
  /** What the line says it is. */ amount?: string;
  held?: boolean;
}

/** Money, where these pages go back to for whoever it opens for. */
export const HOME = "/studio/money";
/** Where someone signs in again, to come back to this page of theirs. */
export const signInTo = (path: string) => "/sign-in?next=" + encodeURIComponent(path);

/** A change to the books takes its turn after others, which can be a month going final (`inLedger`). */
const BOOKS_MS = 75_000;

export async function ask(method: "POST" | "PUT", path: string, body: object): Promise<Said> {
  let response: Response;
  try {
    response = await fetchWithin(BOOKS_MS)("/api/money/" + path, {
      method,
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    return { outcome: "offline" };
  }
  // Their account went on hold while the page was open. Its own page says so, and this one stays busy until that has come.
  if (response.status === 403) {
    location.assign("/held");
    return new Promise(() => {});
  }
  if (response.status === 429) return { outcome: "many" };
  if (!response.ok)
    return { outcome: response.status === 401 ? "gone" : response.status === 404 ? "missing" : "failed" };
  return response.json().catch(() => ({ outcome: "failed" }));
}

/** Why something wasn't saved, in words. */
export const reasonOf = ({ outcome }: Said, w: MoneyPageWords) =>
  outcome === "many" ? w.limited : outcome === "gone" ? w.add.gone : outcome === "missing" ? w.missing : w.ways.failed;

/** A payday is a day already, so no time zone may move it: "January 15". */
export const payday = (day: string, language: string) =>
  new Intl.DateTimeFormat(localeOf({ language, country: "US" }), {
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  }).format(new Date(day));

export type Standing = Pick<PayPage, "state" | "check" | "tax">;
/** What still stands in the way of a pay, once there is a bank or a wallet for it. */
export function inTheWay(
  { state, check, tax }: Standing,
  { pay }: MoneyPageWords,
  first = false,
): { title: string; line: string; go?: string } | null {
  const { confirm, checking, "check-no": no } = pay;
  switch (state) {
    case "under-18":
      return pay["under-18"];
    case "confirm":
      return { title: confirm.title, line: first ? confirm.firstLine : confirm.line };
    case "checking":
      return checking;
    // Nobody said no to someone who was never checked.
    case "check-no":
      return check === "none"
        ? { title: no.first, line: no.firstLine, go: no.firstGo }
        : { title: no.title, line: no.line, go: no.go };
    case "tax":
      return tax === "fix"
        ? { title: pay.tax.fix, line: pay.tax.fixLine, go: pay.tax.fixGo }
        : { title: pay.tax.title, line: pay.tax.line, go: pay.tax.go };
    default:
      return null;
  }
}
