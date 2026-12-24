import type { Own } from "../../actions/actions.browser.ts";
import type { AiView } from "../finding.ts";
import type { Beside, LabelKind, PostKind } from "../views.ts";
import type { StaffWords } from "../../../lib/words/staff/shape.ts";

export { default as Held } from "../Held.svelte";
export { default as HiddenPosts } from "../HiddenPosts.svelte";
export { default as FlaggedPosts } from "../FlaggedPosts.svelte";
export { default as LabelCard } from "../LabelCard.svelte";

export type HeldShow = "everything" | "pictures" | "links" | "posts";
/** What a check answered, as far as there are words for it. */
export type HeldSaid = keyof StaffWords["held"]["checks"] | "unsafe";

export interface HeldRow {
  id: string; kind: "photo" | "banner" | "link"; name: string; handle: string | null; since: string;
  /** Where a picture or banner is served to staff. Null for a link. */
  picture: string | null;
  link: { title: string; url: string } | null;
  said: HeldSaid | null;
  /** What the AI that looks at pictures found. A link is checked by rules, so it has none. */
  ai?: AiView;
  /** Set on this person's own: `other` waits for someone else, and `alone` is theirs because nobody else could decide it. */
  own: "other" | "alone" | null;
}
/**
 * A post the AI hid until a person looks. `own` is why this person can't be that one, `postId` is the post, as `id` is its row in Held,
 * and `version` is when its words last changed. `reported` is whether anybody is told that it stays hidden, beside its writer.
 */
export interface HiddenPost {
  id: string; postId: string; version: string; kind: PostKind; name: string; game: string; title: string | null; words: string | null; since: string;
  ai?: AiView; reported: boolean; own: Own;
}
/** A post that is still up, and that our AI wants a person to look at. `to` is what it answers, and `version` the words it is about. */
export interface FlaggedPost {
  id: string; kind: PostKind; name: string; game: string; title: string | null; words: string | null; to: string | null;
  since: string; version: string; ai: AiView; own: Own;
}
/**
 * A name, a line, a link or a page's address that our AI wants a person to look at. `id` is its card, `thingId` is what a lock of it goes
 * by, and `hidden` is one that our AI hid until then. A page's address is never hidden.
 */
export interface FlaggedLabel {
  id: string; kind: LabelKind; thingId: string; words: string; hidden: boolean; account: string | null;
  since: string; version: string; ai: AiView; own: Own;
}
/**
 * What a post's card asks over the whole page: why it comes down, with the reason it opens with and what it stands beside, or whether to
 * lock it, with whose it is. A link has the reasons of a link.
 */
export type PostAsk = { why: string; beside?: Beside } | { lock: string };
/** Asks that. The answer is null when it was closed. */
export type OnPostAsk = (about: PostAsk, answer: (reason: string | null) => void) => void;
/**
 * Someone who posted more in a day than our AI looks at in full. `account` is where theirs opens. Whoever may open Held may look one up,
 * so null is an account that is gone.
 */
export interface Flood { id: string; name: string; account: string | null; n: number; since: string; own: Own }
/** What our AI asks a person, shown before the first page of the rest too. `more`: there are more than fit. */
export interface Flagged { posts: FlaggedPost[]; labels: FlaggedLabel[]; floods: Flood[]; more: boolean }
export interface HeldQueue {
  /** The person looking is the Owner, who is told what to do rather than whom to tell. */
  owner: boolean;
  /** Staff can lock a post that could harm a child. */
  locks: boolean;
  flagged: Flagged;
  /** Shown whole, before the first page of the rest. */
  posts: HiddenPost[];
  now: number; show: HeldShow; rows: HeldRow[]; next: string | null;
}
