import { send, type Mark } from "../actions/actions.browser.ts";
import type { FeedClip, FeedPage, FeedPost } from "./service.ts";
import type { ListedItem } from "./item-list.ts";
import { timedFetch } from "../../lib/machines/budget.ts";
export { default as Info } from "./CreatorInfo.svelte";
export const loadPanel = () => import("./CreatorPanel.svelte").then(module => module.default);

export const mark = (post: string, kind: Mark, id: string, on: boolean) =>
  send("/api/creators/posts/" + post + "/mark", { method: "PUT", id, body: { kind, on } });

export { count } from "./post-count.ts";

export async function ask(page: FeedPage) {
  const query = new URLSearchParams({ seed: page.postsSeed!, games: page.clips.map(c => c.gameId).join(",") });
  const answer = await timedFetch("/api/feed/posts?" + query.toString());
  return answer.ok ? ((await answer.json()) as FeedPage).posts : undefined;
}

// The rail follows the person who made this clip. Keep the game's maker for the byline.
function card(clip: FeedPost) {
  const { creator } = clip.post,
    by = clip.maker;
  return {
    ...clip,
    post: { ...clip.post, by: by ? { name: by.name, handle: by.listed ? by.handle : null } : undefined },
    maker: { ...creator, listed: !!creator.handle, handle: creator.handle ?? "" },
  };
}

export function together(page: FeedPage) {
  const at = (key: string | null) => (page.posts ?? []).filter(p => p.after === key).map(card);
  return { ...page, clips: [...at(null), ...page.clips.flatMap(c => [c, ...at(c.key)])] };
}

type Item = ListedItem<FeedClip>;
/** Only the first question uses game ids. A late answer skips every slot up to and including the current clip. */
export function insert(items: Item[], posts: FeedPost[] = [], current: Item | undefined, first = false) {
  const next = [...items],
    floor = current ? items.indexOf(current) : items.length;
  for (const p of posts) {
    if (next.some(c => c.post?.id === p.post.id)) continue;
    const after = next.findIndex(c => !c.post && (first ? c.gameId : c.key) === p.after);
    if (after <= floor) continue;
    next.splice(after + 1, 0, { ...card(p), entryKey: p.key });
  }
  return next;
}
