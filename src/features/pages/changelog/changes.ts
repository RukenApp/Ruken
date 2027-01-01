import type { ChangelogWordsShape } from "../../../lib/words/changelog/index.ts";
import type { MenuLink } from "../frame/menu.ts";

export type ChangeId = keyof ChangelogWordsShape["changes"];

export interface Change {
  id: ChangeId;
  /** The day it went live on ruken.io, as 2026-12-20. */
  on: string;
  kind: keyof ChangelogWordsShape["kinds"];
  /** Where the link under it goes, if it has one, and which words it shows. */
  way?: { to: MenuLink["href"]; says: keyof ChangelogWordsShape["ways"] };
}

/** What changed on ruken.io, newest first. Its words are in src/lib/words/changelog. */
export const changes: readonly Change[] = [
  { id: "wishlist", on: "2027-01-02", kind: "new" },
  { id: "early", on: "2027-01-02", kind: "new" },
  { id: "release", on: "2027-01-02", kind: "new" },
  { id: "useas", on: "2027-01-02", kind: "new" },
  { id: "search", on: "2027-01-01", kind: "changed" },
  { id: "followed", on: "2027-01-01", kind: "new" },
  { id: "preview", on: "2027-01-01", kind: "new" },
  { id: "taps", on: "2027-01-01", kind: "new" },
  { id: "signins", on: "2027-01-01", kind: "new" },
  { id: "rules", on: "2027-01-01", kind: "new", way: { to: "/rules", says: "rules" } },
  { id: "terms", on: "2027-01-01", kind: "changed" },
  { id: "contact", on: "2026-12-31", kind: "new", way: { to: "/contact", says: "contact" } },
  { id: "gamepads", on: "2026-12-31", kind: "new" },
  { id: "loading", on: "2026-12-31", kind: "changed" },
  { id: "typing", on: "2026-12-31", kind: "changed" },
  { id: "adults", on: "2026-12-31", kind: "changed" },
  { id: "beta", on: "2026-12-30", kind: "changed" },
  { id: "japan", on: "2026-12-30", kind: "new" },
  { id: "command", on: "2026-12-30", kind: "new" },
  { id: "animations", on: "2026-12-30", kind: "new" },
  { id: "iphone", on: "2026-12-30", kind: "fixed" },
  { id: "languages", on: "2026-12-29", kind: "new" },
  { id: "editions", on: "2026-12-29", kind: "new" },
  { id: "teams", on: "2026-12-28", kind: "new" },
  { id: "zip", on: "2026-12-28", kind: "new" },
  { id: "trylink", on: "2026-12-28", kind: "new" },
  { id: "numbers", on: "2026-12-28", kind: "new" },
  { id: "oceania", on: "2026-12-28", kind: "new" },
  { id: "email", on: "2026-12-27", kind: "new" },
  { id: "faster", on: "2026-12-24", kind: "changed" },
  { id: "page", on: "2026-12-21", kind: "new" },
  { id: "open", on: "2026-12-20", kind: "new" },
  { id: "studio", on: "2026-12-20", kind: "new", way: { to: "/help/get-your-game-on-ruken", says: "studio" } },
];

/** The changes in their days, newest first. */
export const days = [...Map.groupBy(changes, ({ on }) => on)].map(([on, those]) => ({ on, changes: those }));

/** The day Ruken opened, which the Press kit says too. */
export const OPENED = "2026-12-20";

/** A day, written the reader's way, and the same day wherever they are. In French the first of a month is "1er". */
export function dayText(on: string, language: string): string {
  const day = new Intl.DateTimeFormat(language, { dateStyle: "long", timeZone: "UTC" }).format(new Date(on));
  return language === "fr" ? day.replace(/^1 /, "1er ") : day;
}

/** Where each post of the old News page is told now. People may have kept a link to one. */
export const OLD_POSTS: Readonly<Record<string, ChangeId>> = { friends: "page", open: "open", studio: "studio" };
