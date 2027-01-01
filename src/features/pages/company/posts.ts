import type { Hidden } from "../../../lib/hidden.ts";
import { ids } from "../../../params/story.ts";
import type { MenuLink } from "../frame/menu.ts";

export { ids as newestFirst };
export type PostId = (typeof ids)[number];

interface Post {
  /** The day it was written, as 2026-12-20. */
  on: string;
  /** Where its blue button goes, and its last link. Their words are the post's own `main` and `more`. */
  main: MenuLink["href"];
  more?: MenuLink["href"];
  pictured?: boolean;
}

export const posts: Readonly<Record<PostId, Post>> = {
  friends: { on: "2026-12-21", main: "/make/page" },
  open: { on: "2026-12-20", main: "/feed", more: "/how-we-choose", pictured: true },
  studio: { on: "2026-12-20", main: "/make", more: "/help/get-your-game-on-ruken" },
};

/** What there is to read, newest first. The post about friends goes while they are out of sight. */
export const postsOf = (off: (what: Hidden) => boolean = () => false) =>
  ids.filter(id => id !== "friends" || !off("friends"));

/** A day such as 2026-12-20, written the reader's way, and the same day wherever they are. In French the first of a month is "1er". */
export function longDay(on: string, language: string): string {
  const day = new Intl.DateTimeFormat(language, { dateStyle: "long", timeZone: "UTC" }).format(new Date(on));
  return language === "fr" ? day.replace(/^1 /, "1er ") : day;
}

/** A post's day. */
export const dayOf = (id: PostId, language: string) => longDay(posts[id].on, language);
