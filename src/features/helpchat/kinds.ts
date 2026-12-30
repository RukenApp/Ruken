/** Why a person took over. The names are the database's `RukenChatWhy`. */
export type Why =
  "asked" | "money" | "account" | "danger" | "young" | "legal" | "unsure" | "down" | "limit" | "off" | "report";
export type ChatState = "helper" | "waiting" | "answered" | "done";

export interface ChatMessage {
  id: string;
  from: "member" | "helper" | "person";
  words: string;
  at: string;
  /** Who at Ruken wrote it, by first name. Null once they have left. */
  name: string | null;
  /** The page the helper read it from. */
  page: { href: string; title: string } | null;
  reported: boolean;
}
export interface Chat {
  id: string;
  state: ChatState;
  /** The helper hasn't answered the last message yet, so the page asks it to. */
  asks: boolean;
  /** Who at Ruken has it, by first name. */
  has: string | null;
  /** They may be in danger, so the page says who to call. */
  danger: boolean;
  /** Where they live, which says whose help line that is. */
  country: string | null;
  /** A person at Ruken ended it, and nobody said it was fixed. */
  closed: boolean;
  messages: ChatMessage[];
}

/** The most letters in one message, theirs or ours. */
export const WORDS_MOST = 1000;
/** The most messages one person sends in a day. */
export const A_DAY = 40;
export const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? "";
