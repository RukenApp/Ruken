import { expect, it } from "bun:test";
import { postsForPage } from "../../../src/features/creators/feed-posts.ts";
import type { PostCard } from "../../../src/features/creators/ports.ts";

// Which post goes after which clip: section 5.1 of the Slice 10a spec.
const card = (post: string, game: string, creator: string, state: "shown" | "live" = "shown") =>
  ({ seen: { post, state }, game: { id: game }, creator: { id: creator } }) as unknown as PostCard;
const page = (count: number) => Array.from({ length: count }, (_, at) => ({ key: `0~g${at}`, gameId: `g${at}` }));
const seeds = Array.from({ length: 1000 }, (_, at) => `2027-01-02~o.${at}`);
const clips = page(23),
  at = new Map(clips.map(({ key }, place) => [key, place]));
// Every third game has clips by a few people, one game has a stream, and two posts are of games that aren't on the page.
const waiting = [
  ...clips.flatMap(({ gameId }, place) =>
    place % 3 ? [] : [card(`one-${place}`, gameId, `p${place % 5}`), card(`two-${place}`, gameId, `p${place % 4}`)],
  ),
  card("on-air", "g7", "p1", "live"),
  card("away", "g99", "p8"),
  card("away-live", "g98", "p9", "live"),
];

it("keeps the rules of a page for 1,000 seeds", () => {
  const first = new Set<string>();
  for (const seed of seeds) {
    const placed = postsForPage(seed, clips, waiting),
      creators = placed.map(({ post }) => post.creator.id);
    expect(placed.length, seed).toBeGreaterThan(0);
    expect(
      placed.map(({ after }) => at.get(after)! + 1),
      seed,
    ).toEqual([5, 10, 15, 20].slice(0, placed.length));
    expect(new Set(creators).size, seed).toBe(creators.length);
    for (const { key, after, post } of placed) {
      const place = at.get(after)!;
      expect(key).toBe(`c.${post.seen.post}~${after}`);
      expect(
        clips.some(({ gameId }) => gameId === post.game.id),
        seed,
      ).toBe(true);
      expect([clips[place]!.gameId, clips[place + 1]!.gameId], seed).not.toContain(post.game.id);
    }
    // A stream comes before every clip, so it is always the first.
    expect(placed[0]!.post.seen.post, seed).toBe("on-air");
    first.add(placed[1]!.post.seen.post);
  }
  // The seed picks, and not the order that they wait in.
  expect(first.size).toBeGreaterThan(5);
});

it("gives the same for the same seed, in whatever order the posts wait", () => {
  for (const seed of seeds.slice(0, 100))
    expect(postsForPage(seed, clips, waiting.toReversed()), seed).toEqual(postsForPage(seed, clips, waiting));
});

it("places nothing before the fifth clip, beside its own game, or of a game that isn't there", () => {
  const one = [card("a", "g2", "ana")],
    placed = (count: number, posts = one) =>
      postsForPage("s", page(count), posts).map(({ after, post }) => [after, post.seen.post]);
  expect([placed(0), placed(4)]).toEqual([[], []]);
  expect(placed(5)).toEqual([["0~g4", "a"]]);
  // Once a page, though it would fit after the tenth too.
  expect(placed(12)).toEqual([["0~g4", "a"]]);
  // The fifth and the sixth clip are its own game's.
  for (const game of ["g4", "g5"]) expect(placed(12, [card("a", game, "ana")])).toEqual([["0~g9", "a"]]);
  expect(placed(12, [card("a", "g50", "ana")])).toEqual([]);
  expect(placed(12, [])).toEqual([]);
  // A clip whose game nothing may be said of takes a place and has no posts.
  expect(
    postsForPage(
      "s",
      page(5).map(clip => ({ ...clip, gameId: null })),
      one,
    ),
  ).toEqual([]);
});
