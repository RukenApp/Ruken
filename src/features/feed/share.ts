import { rememberPress, takePress } from "../../lib/sign-in-press.ts";
export { rememberPress, takePress } from "../../lib/sign-in-press.ts";

export { shareTargets, shareVia } from "./ways.ts";

/** `by` says that the feed brought them, for a sign-in that stands in between. */
export function destination(fallback: string, by = false) {
  const press = takePress();
  if (!press || press.address !== fallback) return fallback;
  if (["like", "save", "repost", "follow", "wishlist", "more"].includes(press.kind)) {
    const back = press.post ? "/c/" + press.post : fallback;
    rememberPress(press.game, press.kind, back, press.post);
    return back;
  }
  if (press.kind === "you") return "/me";
  return press.kind === "play" && press.game ? playPath(press.game, press.post, by) : press.address;
}

export const playPath = (game: string, post?: string, by = false) =>
  "/play/" + encodeURIComponent(game) + fromPost(post) + (by ? (post ? "&" : "?") + "by=feed" : "");

export const fromPost = (post?: string) => (post ? "?from=" + encodeURIComponent(post) : "");
