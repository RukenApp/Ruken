import type { HelpDeskWordsShape } from "../../../lib/words/helpdesk/index.ts";

export { default as Chats } from "../Chats.svelte";
export { default as StaffChat } from "../StaffChat.svelte";

export type ChatWhy = keyof HelpDeskWordsShape["why"];
export type ChatListName = keyof HelpDeskWordsShape["lists"];
/** Who has a chat: the person looking, someone else at work by name, or nobody. */
export type Taker = "you" | { name: string } | null;
export interface ChatRow {
  id: string;
  name: string | null;
  why: ChatWhy;
  /** The AI's one sentence, or the start of what they wrote. */
  says: string;
  /** Since when it waits, or null once it doesn't. */
  since: string | null;
  taker: Taker;
  /** `back`: a person answered before, and they wrote again. */
  state: "waiting" | "back" | "answered" | "fixed" | "closed";
  at: string;
}
export interface ChatsView {
  now: number;
  list: ChatListName;
  counts: { nobody: number; mine: number };
  rows: ChatRow[];
}
export interface StaffChatView extends Omit<ChatRow, "says"> {
  now: number;
  /** Why someone else has to look at it: the reader asked it, or wrote an answer in it that was reported. Null when it's theirs to answer. */
  own: keyof HelpDeskWordsShape["own"] | null;
  /** Their account, for someone who may open one. */
  account: string | null;
  gist: string | null;
  draft: string | null;
  messages: {
    id: string;
    from: "member" | "helper" | "person";
    name: string | null;
    words: string;
    at: string;
    reported: { reason: "hateful" | "scam" | "spam" | "other"; note: string | null } | null;
  }[];
  money: { id: string; name: string }[];
  /** What Help says, to start an answer from. */
  saved: { title: string; words: string }[];
  /** The chat that waits longest besides this one. */
  next: string | null;
  most: number;
}
