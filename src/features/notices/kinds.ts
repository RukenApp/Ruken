/** What a maker can be emailed about, in the order the page lists it (studio.html#notify). */
export const NOTICE_KINDS = ["help", "reports", "checks", "oks", "reviews", "sales", "team", "talks"] as const;
export type NoticeKind = (typeof NOTICE_KINDS)[number];

/** Told by the next hourly job. The rest is told once a day. */
export const SOON = ["help", "reports", "checks", "oks"] as const satisfies NoticeKind[];
export const isSoon = (kind: NoticeKind) => (SOON as readonly NoticeKind[]).includes(kind);

/** `email` is as Settings shows it, and null for someone who has none we may write to. `offered` leaves out what can't happen to them. */
export interface NoticeChoices {
  on: Record<NoticeKind, boolean>;
  offered: NoticeKind[];
  email: string | null;
}
