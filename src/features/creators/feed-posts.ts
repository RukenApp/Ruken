import { seededNumber } from "../../lib/random.ts";
import type { PlacedPost, PostCard } from "./ports.ts";

/** A post can come after every fifth clip of a page. */
const EVERY = 5;

/**
 * Which post goes after which clip on a page of the feed: section 5.1 of the Slice 10a spec. `clips` are the page's own, in the order they show,
 * and `gameId` is null for one whose game nothing may be said of. At each place there is one post at most, of a game on this page that isn't
 * beside it, a live stream before a fan clip, and each creator once. The same seed, clips and posts give the same, in whatever order those wait.
 */
export function postsForPage(
  seed: string,
  clips: readonly { key: string; gameId: string | null }[],
  waiting: readonly PostCard[],
): PlacedPost[] {
  const games = new Set(clips.map(clip => clip.gameId)),
    used = new Set<string>(),
    placed: PlacedPost[] = [];
  for (let at = EVERY; at <= clips.length; at += EVERY) {
    const after = clips[at - 1]!,
      beside = [after.gameId, clips[at]?.gameId];
    const fit = waiting.filter(
      ({ game, creator }) => games.has(game.id) && !beside.includes(game.id) && !used.has(creator.id),
    );
    const live = fit.filter(({ seen }) => seen.state === "live"),
      turn = ({ seen }: PostCard) => seededNumber(`${seed}~${after.key}`, seen.post);
    const [post] = (live.length ? live : fit).toSorted(
      (a, b) => turn(a) - turn(b) || (a.seen.post < b.seen.post ? -1 : 1),
    );
    if (!post) continue;
    used.add(post.creator.id);
    placed.push({ key: `c.${post.seen.post}~${after.key}`, after: after.key, post });
  }
  return placed;
}
