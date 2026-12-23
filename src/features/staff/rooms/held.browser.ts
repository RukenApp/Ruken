import type { Own } from "../../actions/actions.browser.ts";
import type { AiView } from "../finding.ts";
import type { PostKind } from "../views.ts";
import type { StaffWords } from "../../../lib/words/staff/shape.ts";

export { default as Held } from "../Held.svelte";
export { default as HiddenPosts } from "../HiddenPosts.svelte";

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
/** A post the AI hid until a person looks. `own` is why this person can't be that one. */
export interface HiddenPost {
  id: string; kind: PostKind; name: string; game: string; title: string | null; words: string | null; since: string;
  ai?: AiView; own: Own;
}
export interface HeldQueue {
  /** The person looking is the Owner, who is told what to do rather than whom to tell. */
  owner: boolean;
  /** Shown whole, before the first page of the rest. */
  posts: HiddenPost[];
  now: number; show: HeldShow; rows: HeldRow[]; next: string | null;
}
