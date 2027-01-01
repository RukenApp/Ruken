import type { Snippet } from "svelte";
import type { Section } from "./sections.ts";
import type { PageLook } from "../../lib/ui/PageColours.svelte";
import type { Viewer } from "../accounts/accounts.browser.ts";
import type { OwnState, Place } from "../creators/creators.browser.ts";
import type { LinkInput } from "./links.ts";
import type { SocialSite } from "./social.ts";

export type Visitor = (Pick<Viewer, "userId" | "ageBand"> & Partial<Pick<Viewer, "personId" | "personRole">>) | null;

export type PersonTab = "reposts" | "reviews";
export type PersonItem = {
  slug: string;
  name: string;
  poster: string | null;
  review?: { stars: number; text: string };
};
/** The lists only you see, on your own page. */
type OwnTab = { label: string; list: Snippet };
/** A studio has no Library, as nobody plays as one. */
export type OwnTabs = Record<"saved" | "liked", OwnTab> & { library?: OwnTab };
export type PersonList = { items: PersonItem[]; next: number | null };
export type ProfileClip = { id: string; name: string } & (
  { state: OwnState; poster: string | null } | { state: null; poster: string; watched: number }
);
export interface ProfileChannel {
  place: Place;
  name: string;
  href: string;
  live: { post: string; game: string } | null;
}
export interface FanClips {
  own: boolean;
  canPost: boolean;
  clips: ProfileClip[];
}

export type ActivityLine = Pick<PersonItem, "slug" | "name" | "poster"> &
  ({ kind: "playing" | "played" } | { kind: "earned"; title: string });

export type RefusalReason = "sexual" | "violence" | "hateful" | "copied" | "unsafe" | "scam" | "other";
/**
 * What came of a person's decision on something held. Only `done` changed anything. `gone`: it no longer waits.
 * `own`: it is their own, and nobody decides alone on their own unless the press is `doneAlone`; or who pressed was
 * taken off staff meanwhile. `no_file`: its upload never finished, so there is nothing to show; it can still be kept out.
 */
export type HeldResult = "done" | "gone" | "own" | "no_file";
/** Why something new isn't up, as its owner sees it. An older picture stays until the new one shows. */
export type HeldBack = { state: "held" } | { state: "refused"; reason: RefusalReason };
export type PictureChecks = { photo: HeldBack | null; banner: HeldBack | null };
/** What became of a name or a line that we hid: a person still looks, or one said that it stays down. Null is one that is up. */
export type HidWords = "waits" | "down" | null;

export interface MakerPage {
  activity?: ActivityLine[];
  fanClips?: FanClips;
  channels?: ProfileChannel[];
  sections: Section[];
  relation: "self" | "none" | "friend" | "blocked" | "muted";
  kinds: ("member" | "maker")[];
  restricted: boolean;
  privacy: "open" | "friends" | "hidden";
  /** Only on your own page, while Ruken has it down: why. */
  takenDown?: string;
  counts: { followers: number; following: number; reviews: number };
  noindex: boolean;
  state: "ready";
  name: string;
  handle: string;
  own: boolean;
  /** Your own page, and you may change it: a studio's is its Owners' to change. */
  edits: boolean;
  signedIn: boolean;
  look: PageLook | null;
  games: { slug: string; name: string; poster: string | null }[];
  details: {
    /** Only on your own page. `photo` and `banner` are then the new ones while they are being checked. */
    checks?: PictureChecks;
    banner: string | null;
    photo: string | null;
    oneLine: string;
    /** `check` is only on your own page, on a link nobody else sees. */
    links: { id: string; title: string; gameOn: string | null; check?: HeldBack }[];
    social: { id: string; title: string; site: SocialSite }[];
  } | null;
}

export type MakerScreen = MakerPage | { state: "loading" } | { state: "gone" } | { state: "failed" };
/** What a page can be taken down for. */
export type PageDownReason = "sexual" | "hateful" | "copied" | "scam" | "other";
export type PageReason = PageDownReason | "child_harm" | "private_picture" | "danger";
export interface PageReport {
  reason: PageReason;
  note: string | null;
}
/** What a person decides on a reported page. `why` is for staff and goes in the record. The owner is told `reason` alone. */
export type PageCall = { why?: string } & ({ do: "leave-up" } | { do: "take-down"; reason: PageDownReason });
/** Only `done` changed anything. `changed`: the page or its reports moved on. `missing`: there is no such page, or it is their own. */
export type PageResult = "done" | "changed" | "missing";

export type EditorRoom = "banner" | "sections" | "address" | "name" | "about" | "photo" | "colours" | "take-down";
export type EditorProblem = { problem: string; suggestions?: string[] };
/** The game at the top of a page, as its preview shows it. */
export type PreviewGame = MakerPage["games"][number];
export interface EditorPage {
  /** They have a game that is live. */ maker: boolean;
  /** They have a game, live or not, or it is a studio. They keep a photo and a banner while a player's are off. */ makes: boolean;
  /** It is a studio's page, not a person's. */ studio?: boolean;
  sections: Section[];
  checks: PictureChecks;
  /** Set while others stand in for the words they wrote. */
  hid: { name: HidWords; line: HidWords };
  banner: string | null;
  name: string;
  handle: string;
  oneLine: string;
  photo: string | null;
  themeId: number;
  /** The colours of `themeId`, or null for Ruken's own. */
  look: PageLook | null;
  listed: boolean;
  /** Why Ruken took the page down. Its owner can't put it back up while this is set. */
  takenDown: string | null;
  views: number;
  links: (LinkInput & { id: string; hidden: boolean; check: HeldBack | null })[];
}

export type FollowTab = "followers" | "following";
export type FollowCursor = { followedAt: Date; otherId: string };
export type FollowPerson = { handle: string; name: string; photo: string | null; following: boolean | null };
export type FollowPage = { people: FollowPerson[]; next: string | null };
