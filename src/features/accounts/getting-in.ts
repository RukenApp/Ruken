import { code } from "../../lib/machines/code.ts";
import type { WordsShape } from "../../lib/words/index.ts";
import { regionSetsAge, textsReach, type CountryEntry } from "./countries.ts";
import { validHandle } from "./handle.ts";

// The rules of signing up and in, with no screen: what a card still needs, what it sends, and what each answer means.
// GettingInSheets.svelte draws the cards and holds what the person typed.

export type Sheet = keyof WordsShape["gettingIn"]["title"];
/** What they sign in with. Both go through the same cards and the same checks. */
export type Way = "phone" | "email";

/** Whether the card asks for an account that is there already, or for a parent's number, so its country says nothing about where they live. */
export const dials = (at: Sheet) =>
  at === "signin" || at === "forgot" || at === "newpw" || at === "parent" || at === "parentsent";

/** What a card holds when its button is pressed. */
export interface Filled {
  sheet: Sheet;
  way: Way;
  /** Where the number in a card that `dials` is from, and where someone who joins lives. */
  dial: CountryEntry;
  selected: CountryEntry;
  subdivision: string;
  asksRegion: boolean;
  day: string;
  month: string;
  year: string;
  password: string;
  name: string;
  handle: string;
  phone: string;
  email: string;
  digits: string;
  /** The invite they came with, when it counts. */
  invite?: string | null;
}

const looksRight = ({ way, email, phone }: Filled) =>
  way === "email"
    ? /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
    : /^\+?\d{6,16}$/.test(phone.replace(/[\s\-.()]/g, ""));

/** Why the card can't go yet, by the code its field shows, or null. Asking for another code sends no new password. */
export function missingIn(at: Filled, resend = false): string | null {
  const { sheet, way, dial, password, handle } = at,
    joins = sheet === "signup";
  if (dials(sheet) && way === "phone" && !textsReach(dial))
    return sheet === "parent" || dial.emailOnly ? "notexts" : "nophone";
  // The server reads it properly. This only spares someone the wait to hear of a slip.
  if (!resend && (joins || dials(sheet)) && !looksRight(at)) return "badphone";
  if (joins && !(at.day && at.year && at.month)) return "nobday";
  if (joins && at.asksRegion && !at.subdivision) return "noprovince";
  if (!resend && (joins || sheet === "newpw") && (password.length < 8 || password.length > 128)) return "short";
  if (sheet === "name" && (!validHandle(handle) || handle.includes("-"))) return "badaddr";
  return null;
}

/** The step the server is asked for. Another code goes out for the card before this one. */
export function stepOf(sheet: Sheet, resend: boolean): Sheet {
  if (!resend) return sheet;
  return sheet === "newpw" ? "forgot" : sheet === "code" ? "signup" : "parent";
}

const ROUTES: Partial<Record<Sheet, string>> = { nocountry: "country-waitlist", parent: "parent-ask" };
export const routeOf = (step: Sheet) => "/api/accounts/" + (ROUTES[step] ?? "getting-in");

/** What a step sends. */
export function payloadOf(step: Sheet, at: Filled) {
  const { way, selected, subdivision, password, digits, invite } = at,
    country = (dials(at.sheet) ? at.dial : selected).code,
    fields = way === "email" ? { country, email: at.email } : { country, phone: at.phone };
  switch (step) {
    case "name":
      return { step, name: at.name, handle: at.handle };
    case "about":
      return { step, country: selected.code, region: subdivision };
    case "nocountry":
      return way === "email"
        ? fields
        : { country: selected.code, phone: dialedNumber(selected.dialing, at.phone).replace(/[^+0-9]/g, "") };
    case "signup": {
      const { day, month, year } = at;
      return { step, ...fields, ...(regionSetsAge(selected) && { region: subdivision }), password, day, month, year };
    }
    case "signin":
    case "newpw":
      return { step, ...fields, password, code: digits };
    case "code":
      return { step, ...fields, code: digits, ...(invite && { invite }) };
    default:
      return { step, ...fields };
  }
}

/** What the server says about a step. */
export interface Outcome {
  outcome: string;
  told?: boolean;
  says?: string;
  waits?: boolean;
  addsEmail?: boolean;
  removed?: boolean;
  adult?: boolean;
  suggestions?: string[];
}

/** The answer in one word. `asked` is whether a parent's text to this number was asked for before, and no answer came. */
export async function outcomeOf(response: Response, asked: boolean): Promise<Outcome> {
  if (!response.ok)
    return { outcome: response.status === 429 ? "many" : response.status === 400 ? "badphone" : "failed" };
  const result: Outcome = await response.json();
  if (result.told) return { ...result, outcome: "told" };
  return result.outcome === "waiting" && asked ? { ...result, outcome: "texted" } : result;
}

/** What the card's form becomes: `form.ts`. */
export function formAfter(outcome: string) {
  if (outcome === "locked") return "locked";
  return ["signed-in", "sent", "saved", "texted", "told"].includes(outcome) ? "yes" : "wrong";
}

const REASONS: Record<string, string> = {
  "bad-phone": "badphone",
  "too-many": "many",
  waiting: "failed",
  "not-sent": "failed",
};
/** The code of what the card then says is wrong. */
export const reasonOf = (outcome: string) => (Object.hasOwn(REASONS, outcome) ? REASONS[outcome]! : outcome);

export function dialedNumber(dialing: string, phone: string) {
  const trimmed = phone.trim();
  return trimmed.startsWith("+") ? trimmed : dialing + " " + trimmed;
}

export function rejectedCode(
  challenge: ReturnType<typeof code.create>,
  digits: string,
  tries: number,
  outcome: string,
) {
  if (outcome === "failed" || outcome === "short" || outcome === "easy") {
    return { challenge: code.create(), digits, tries, reason: outcome };
  }
  if (outcome === "wrong") tries++;
  const exhausted = outcome === "many" || tries >= 3;
  challenge.send(exhausted ? "tooMany" : outcome === "old" ? "tooOld" : "wrong");
  return { challenge, digits: "", tries, reason: exhausted ? "many" : outcome };
}
