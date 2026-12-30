import type { ids } from "../../../params/story.ts";
import type { MenuLink } from "../frame/menu.ts";

export { ids as newestFirst } from "../../../params/story.ts";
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

/** A post's day, written the reader's way, and the same day wherever they are. */
export function dayOf(id: PostId, language: string): string {
  return new Intl.DateTimeFormat(language, { dateStyle: "long", timeZone: "UTC" }).format(new Date(posts[id].on));
}
