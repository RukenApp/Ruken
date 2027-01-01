import type { Hidden } from "../../lib/hidden.ts";

/**
 * What a maker can be emailed about, in the order the page lists it (studio.html#notify). A new kind starts on, also for someone who stopped
 * all of these from an email: the change that adds one must leave it off for whoever has every other one off.
 */
export const NOTICE_KINDS = [
  "help",
  "reports",
  "checks",
  "oks",
  "playtesters",
  "reviews",
  "sales",
  "team",
  "talks",
] as const;
export type NoticeKind = (typeof NOTICE_KINDS)[number];

/** What isn't told while a feature is out of sight (src/lib/hidden.ts). What was picked for it is kept. */
const KIND_OF = {
  help: "help",
  early: "playtesters",
  reviews: "reviews",
  talks: "talks",
  store: "sales",
} as const satisfies Partial<Record<Hidden, NoticeKind>>;
export const quietKinds = (hides?: ReadonlySet<Hidden>): NoticeKind[] =>
  (Object.keys(KIND_OF) as (keyof typeof KIND_OF)[]).filter(what => hides?.has(what)).map(what => KIND_OF[what]);

/** Told by the next hourly job. The rest is told once a day. */
export const SOON = ["help", "reports", "checks", "oks"] as const satisfies NoticeKind[];
export const isSoon = (kind: NoticeKind) => (SOON as readonly NoticeKind[]).includes(kind);

/** `email` is as Settings shows it, and null for someone who has none we may write to. `offered` leaves out what can't happen to them. */
export interface NoticeChoices {
  on: Record<NoticeKind, boolean>;
  offered: NoticeKind[];
  email: string | null;
}
