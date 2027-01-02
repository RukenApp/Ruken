import type { FeedClip } from "./service.ts";

// What a button or a key of the feed does, with no screen: FeedScreen.svelte asks here, and does it.

export const MARKS = ["like", "save", "repost", "follow", "wishlist"] as const;
export type Mark = (typeof MARKS)[number];
const isMark = (kind: string): kind is Mark => (MARKS as readonly string[]).includes(kind);

/** The places a button leaves the feed for. */
const PLACES = { studio: "/studio", inbox: "/inbox", you: "/me" } as const;

/** What the button is about: the clip on screen, if there is one, and whether it is the person's turn to answer a game sent to them. */
export interface PressedOn {
  signedIn: boolean;
  item?: Pick<FeedClip, "soon" | "earlyPlay">;
  turn: boolean;
}
export type Does =
  | { go: (typeof PLACES)[keyof typeof PLACES] }
  | { mark: Mark }
  | "game"
  | "maker"
  | "watch"
  | "share"
  | "remove"
  | "more"
  | "play"
  /** It needs an account, so it asks for one. */
  | "ask";

/** What a press does. Someone signed out is asked to sign in for all but the Studio, a game's page, its maker's page, sharing and where to watch. */
export function pressOf(kind: string, { signedIn, item, turn }: PressedOn): Does {
  if (kind === "studio" || (signedIn && (kind === "inbox" || kind === "you"))) return { go: PLACES[kind] };
  if (kind === "game" || kind === "maker" || kind === "watch" || kind === "share") return kind;
  if (kind === "send" && signedIn) return "share";
  if (!item) return "ask";
  if (signedIn) {
    if (turn && kind === "remove") return "remove";
    if (kind === "more") return "more";
    if (isMark(kind)) return { mark: kind };
  }
  return kind === "play" && (!item.soon || item.earlyPlay) ? "play" : "ask";
}

/** Whether a press leaves a tab that is on its way alone. A mark on the clip does. Anything else opens something that tab would take away. */
export const leavesTab = (kind: string, signedIn: boolean) => signedIn && (isMark(kind) || kind === "remove");

/** The key that was pressed, and what has the focus. */
export interface KeyAt {
  key: string;
  /** Not one that a gamepad's press stands for. */
  isTrusted: boolean;
  /** Whether this tab's clips can be paged through. */
  pages: boolean;
  hasItem: boolean;
  inTabs: boolean;
  onButton: boolean;
  onLink: boolean;
}
/** What a key does. Nothing for one that isn't the feed's, which the browser keeps. */
export function keyOf({ key, isTrusted, pages, hasItem, inTabs, onButton, onLink }: KeyAt) {
  if (inTabs && isTrusted && key.startsWith("arrow")) return null;
  if (key === "arrowright" || key === "arrowleft")
    return isTrusted ? (key === "arrowright" ? "focusNext" : "focusBack") : null;
  if (!pages) return null;
  if (key === "arrowdown" || key === "pagedown" || (key === " " && !onButton)) return "next";
  if (key === "arrowup" || key === "pageup") return "back";
  if (key === "m") return "sound";
  if (!hasItem) return null;
  if (key === "r") return "repost";
  if (key === "i") return "game";
  return key === "enter" && !onButton && !onLink ? "play" : null;
}
