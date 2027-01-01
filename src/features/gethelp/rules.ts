import type { Clock } from "../../lib/clock.ts";
import type { MakerWordsShape } from "../../lib/words/maker/index.ts";
import type { InboxWordsShape } from "../../lib/words/inbox/index.ts";
import type { Own } from "../actions/actions.browser.ts";

export const topics = ["wont_start", "save", "other"] as const;
export type OfferedTopic = (typeof topics)[number];
export const offered = (value: unknown) => topics.find(topic => topic === value);

export function readWords(value: unknown) {
  const words = typeof value === "string" ? value.trim() : "";
  return words && !words.includes("\0") && [...words].length <= 1000 ? words : null;
}

/** What our AI checks messages for now, as far as the chat says it: scams too, or possible harm to a child alone. */
export type MessageChecks = "all" | "harm";

type Message = { fromMaker: boolean; madeAt: Date };
export function threadState(state: "open" | "fixed", last: Message | undefined, clock: Clock) {
  if (state === "fixed") return "fixed";
  if (last?.fromMaker) return "answered";
  return last && clock.epochMs() - last.madeAt.getTime() >= 48 * 3600_000 ? "waiting" : "sent";
}

export function fiveInRow(messages: readonly Pick<Message, "fromMaker">[]) {
  return messages.length >= 5 && messages.slice(-5).every(row => !row.fromMaker);
}

export interface Thread {
  id: string;
  game: { slug: string; name: string; picture?: string };
  maker: string;
  photo?: string;
  topic: OfferedTopic;
  state: ReturnType<typeof threadState>;
  waiting: boolean;
  /** Nobody can write in it any more. */
  shut?: true;
  /** `checking` is one that our AI hid, or that was locked, and that nobody has decided on yet. */
  messages: (Message & { id: string; hidden: boolean; checking?: true; words: string | null })[];
}

export type Show = "everything" | "needs" | "news";
export type StudioRow = {
  id: string;
  at: string;
  player: string;
  photo: string | null;
  game: string;
  quote: string | null;
};
/**
 * What Ruken decided about something they reported or asked. It never says who or what it was about. A studio has no inbox of its own but this
 * one, so what was decided about its page is here too, and who joined its team (`name`). The page writes those as `title`.
 */
export type StudioNotice = {
  id: string;
  at: string;
  kind: keyof MakerWordsShape["inbox"]["told"] | keyof InboxWordsShape["told"] | "joined";
  fresh: boolean;
  name?: string;
  title?: string;
};
/**
 * What a person at Ruken answered about an extra, an achievement or a language of theirs, and why it came back. It never says who answered.
 * `opens` is its screen under their game in Studio, such as `store/<id>`, or null when it isn't there any more.
 */
export type ListingNews = {
  id: string;
  at: string;
  kind: "listing";
  fresh: boolean;
  name: string;
  game: string;
  slug: string;
  opens: string | null;
  accepted: boolean;
  why: string | null;
};
export type StudioPage = {
  notices: (StudioNotice | ListingNews)[];
  rows: StudioRow[];
  next: string | null;
  asOf: string;
  studio: string;
};
export function studioCursor({ at, id }: Pick<StudioRow, "at" | "id">) {
  return btoa(at + "|" + id)
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
}

export function readCursor(value: string) {
  if (value.length > 200 || !/^[\w-]+$/.test(value)) return null;
  try {
    const [at, id] = atob(value.replaceAll("-", "+").replaceAll("_", "/")).split("|");
    if (
      !at ||
      !id ||
      !/^[a-z][a-z0-9]{23}$/.test(id) ||
      !/^[0-9]{4}-/.test(at) ||
      at.startsWith("0000") ||
      new Date(at).toISOString() !== at ||
      studioCursor({ at, id }) !== value
    )
      return null;
    return { at, id };
  } catch {
    return null;
  }
}

export function studioQuery(params: URLSearchParams) {
  const show = params.get("show") ?? "everything";
  const cursor = readCursor(params.get("before") ?? "");
  if ((show !== "everything" && show !== "news" && show !== "needs") || (params.has("before") && !cursor)) return null;
  return { show: show as Show, cursor };
}

export const reasons = ["hateful", "scam", "spam", "other"] as const;
export type HelpReportReason = (typeof reasons)[number];
const reasonOf = (input: unknown) => reasons.find(reason => reason === input);

export function readReport(fields: Record<string, unknown>) {
  const reason = reasonOf(fields.reason);
  if (!reason || Object.keys(fields).some(k => k !== "reason" && k !== "note")) return null;
  const raw = fields.note ?? "";
  if (typeof raw !== "string" || raw.includes("\0")) return null;
  const note = raw.trim() || null;
  return note && [...note].length > 500 ? null : { reason, note };
}

export function readDecision(fields: Record<string, unknown>) {
  const { decision } = fields;
  if (decision === "leave" && Object.keys(fields).length === 1) return { decision, reason: undefined } as const;
  const reason = reasonOf(fields.reason);
  return decision === "take_down" && reason && Object.keys(fields).length === 2
    ? ({ decision, reason } as const)
    : null;
}

export interface AnswerCase {
  id: string;
  /** Why this person may not decide it, or null when they may. */
  own: Own;
  game: { name: string; slug: string };
  /** Whose message it is, and their name. */
  from: "maker" | "player";
  by: string;
  /** Where their account opens, for someone who may look one up. */
  account: string | null;
  message: { words: string; madeAt: Date };
  before: Thread["messages"];
  reasons: Record<HelpReportReason, number>;
  notes: string[];
}
