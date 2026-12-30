import { describe, expect, it } from "bun:test";
import { postsForPage } from "../../../src/features/creators/feed-posts.ts";
import type { PostCard } from "../../../src/features/creators/ports.ts";
import type { FeedPosts, FeedReader, PostView } from "../../../src/features/feed/ports.ts";
import { openRanker } from "../../../src/features/feed/public-ranker.ts";
import type { RankRequest } from "../../../src/features/feed/ranker.ts";
import {
  createFeedService,
  FEED_MAX,
  type FeedPage,
  type FeedServiceDeps,
} from "../../../src/features/feed/service.ts";
import { worlds } from "./worlds.ts";

// Creators' posts in the feed: section 5.1 of the Slice 10a spec. What each person can see of them is asked in the database's tests.
const DAY = "2026-11-21",
  all = worlds(),
  sixty = all.at(-1)!.deps;
/** 60 games, one of them for adults, which no list has. */
const FOR_ADULTS = "w60-g4",
  many: FeedServiceDeps = {
    ...sixty,
    liveGames: async () =>
      (await sixty.liveGames()).map(game => (game.slug === FOR_ADULTS ? { ...game, ageRating: "age_18" } : game)),
  };
const none = { likes: 0, saves: 0, reposts: 0, liked: false, saved: false, reposted: false };
const view = (id: string, slug: string, more: Partial<PostView> = {}): PostView => ({
  gameId: "id-" + slug,
  slug,
  marks: none,
  file: null,
  ...more,
  post: {
    id,
    kind: "stream",
    says: null,
    creator: { name: "Rosa", handle: "rosa", photo: null, following: false, mine: false },
    stream: { place: "twitch", channel: "rosa", live: true, watching: 3, endedAt: null },
  },
});
/** One post of each game that is asked about, each by somebody else, placed as the real feed does. */
function port(change: Partial<FeedPosts> = {}) {
  const asked: { viewer: FeedReader; seed: string; clips: readonly { key: string; gameId: string | null }[] }[] = [];
  const posts: FeedPosts = {
    forPage: async (viewer, seed, clips) => {
      asked.push({ viewer, seed, clips });
      const ids = [...new Set(clips.flatMap(({ gameId }) => gameId ?? []))];
      const cards = ids.map(
        id =>
          ({
            seen: { post: "post-" + id, state: "shown" },
            game: { id },
            creator: { id: "by-" + id },
          }) as unknown as PostCard,
      );
      return postsForPage(seed, clips, cards).map(({ key, after, post }) => ({
        key,
        after,
        view: view(post.seen.post, post.game.id.slice(3)),
      }));
    },
    ofPeople: async () => [],
    one: async () => null,
    ...change,
  };
  return { posts, asked };
}
/** The first pages of a feed, and what the ranker was asked for each. */
async function walk(deps: FeedServiceDeps, count = 5) {
  const asked: RankRequest[] = [],
    pages: FeedPage[] = [];
  const feed = createFeedService({
    ...deps,
    openRanker: {
      ...openRanker,
      page: request => {
        asked.push(structuredClone(request));
        return openRanker.page(request);
      },
    },
  });
  for (let after: string | null = null; pages.length < count;) {
    const page: FeedPage | null = after === null ? await feed.page(null) : await feed.page(after);
    pages.push(page!);
    if (!(after = page!.next)) break;
  }
  return { asked, pages };
}
const bare = (page: FeedPage) => JSON.stringify({ ...page, posts: undefined, postsSeed: undefined });

describe("creators' posts in Fresh", () => {
  it("leaves the ranker's pages, its cursor and what it is asked as they are, byte for byte", async () => {
    for (const { name, deps } of all) {
      const plain = await walk(deps);
      for (const posts of [port().posts, port({ forPage: async () => [] }).posts]) {
        const page = await walk({ ...deps, posts });
        expect(page.pages.map(bare), name).toEqual(plain.pages.map(page => JSON.stringify(page)));
        expect(JSON.stringify(page.asked), name).toBe(JSON.stringify(plain.asked));
      }
    }
  });

  it("brings no post with a first page, and only says that there may be some while it is open", async () => {
    const { posts, asked } = port(),
      liveGameBySlug = async (slug: string) => (await many.liveGames()).find(game => game.slug === slug) ?? null;
    const feed = createFeedService({ ...many, posts, liveGameBySlug });
    for (const page of [await feed.page(null), await feed.pageForSlug("w60-g1")]) {
      expect(page).not.toHaveProperty("posts");
      expect(page!.postsSeed).toBe(DAY);
    }
    expect(asked).toEqual([]);
    for (const shut of [undefined, null]) {
      const page = JSON.stringify(await createFeedService({ ...many, posts: shut }).page(null));
      expect(page).not.toContain('"posts');
    }
  });

  it("brings them with every later page, after each fifth clip, and the same when it is asked for again", async () => {
    const { posts, asked } = port(),
      feed = createFeedService({ ...many, posts });
    let after = (await feed.page(null)).next!;
    for (let count = 0; count < 5; count++) {
      const page = (await feed.page(after, undefined, "ana", "under18"))!;
      expect(page.posts!.map(post => post.after)).toEqual(
        page.clips.filter((_, at) => at % 5 === 4).map(clip => clip.key),
      );
      expect(page).not.toHaveProperty("postsSeed");
      expect(asked.at(-1)).toEqual({
        viewer: { userId: "ana", ageBand: "under18" },
        seed: `${DAY}~${after}`,
        clips: page.clips.map(({ key, gameId }) => ({ key, gameId: gameId! })),
      });
      expect(await feed.page(after, undefined, "ana", "under18")).toEqual(page);
      after = page.next!;
    }
  });

  it("goes on without posts when they can't be read, and logs no more than that", async () => {
    const lines: string[] = [],
      fails = port({
        forPage: () => Promise.reject(new Error("the words of a clip")),
        ofPeople: () => Promise.reject(new Error("the words of a clip")),
      }).posts;
    const reports: Error[] = [];
    const feed = createFeedService({
        ...many,
        posts: fails,
        followedMakerIds: async () => ["maker-1"],
        reportPosts: error => {
          reports.push(error);
        },
        log: line => {
          lines.push(line);
        },
      }),
      first = await feed.page(null);
    lines.length = 0;
    expect((await feed.page(first.next!))!.clips.length).toBeGreaterThan(0);
    expect((await feed.followedPage("ana")).page.clips.length).toBeGreaterThan(0);
    expect(await feed.postsPage(DAY, ["id-w60-g1"])).toEqual({ clips: [], next: null });
    expect(lines.filter(line => line.includes("posts"))).toHaveLength(3);
    expect(reports.map(error => error.message)).toEqual(lines.filter(line => line.includes("posts")));
    expect(lines.join()).not.toContain("words");
  });

  it("shows a clip's own file and marks beside its game, whole in the shape it was made in", async () => {
    const own = { poster: "/p.jpg", files: [{ size: 360, url: "/360.mp4" }] },
      marks = { ...none, likes: 4, liked: true };
    const show = async (wide: boolean) => {
      const posts = port({
        forPage: async (_, __, clips) => [
          {
            key: "c.a~" + clips[4]!.key,
            after: clips[4]!.key,
            view: view("a", "w60-g1", { marks, file: { ...own, wide } }),
          },
        ],
      }).posts;
      return (await createFeedService({ ...many, posts }).postsPage(DAY, ["a", "b", "id-w60-g1", "c", "d"]))!
        .posts![0]!;
    };
    const post = await show(true);
    expect(post).toMatchObject({
      id: "post.a",
      key: "c.a~d",
      after: "d",
      slug: "w60-g1",
      name: "Game w60-g1",
      maker: { name: "maker-1" },
      marks,
    });
    expect([post.wide, post.upright]).toEqual([own, { contained: true, ...own }]);
    const tall = await show(false);
    expect([tall.wide, tall.upright]).toEqual([{ contained: true, ...own }, own]);
  });
});

describe("the posts for a page that is on the screen", () => {
  const ids = ["id-w60-g1", "id-w60-g2", "id-w60-g5", "id-w60-g6", "id-w60-g8"];

  it("answers posts after the fifth game and nothing else", async () => {
    const { posts, asked } = port(),
      page = (await createFeedService({ ...many, posts }).postsPage(DAY, ids))!;
    expect(page).toMatchObject({ clips: [], next: null });
    expect(page.posts!.map(post => post.after)).toEqual(["id-w60-g8"]);
    expect(asked).toMatchObject([{ viewer: null, seed: DAY }]);
    expect(await createFeedService({ ...many, posts: null }).postsPage(DAY, ids)).toEqual({ clips: [], next: null });
  });

  it("asks nothing about a game that this person isn't shown, and doesn't say which that is", async () => {
    const { posts, asked } = port();
    const feed = createFeedService({
      ...many,
      posts,
      discovery: async (_, makers) => ({
        allowed: new Set(makers.filter(id => id !== "maker-2")),
        muted: new Set(["maker-5"]),
      }),
    });
    const list = (id: string) => ["id-w60-g1", id, "nowhere", "nowhere-2", "nowhere-3"];
    const answers = await Promise.all(
      ["id-" + FOR_ADULTS, "id-w60-g2", "id-w60-g5", "no-such-game"].map(id =>
        feed.postsPage(DAY, list(id), "ana", "adult"),
      ),
    );
    for (const answer of answers) expect(answer).toEqual(answers[0]!);
    for (const { clips } of asked)
      expect(clips.map(({ gameId }) => gameId)).toEqual(["id-w60-g1", null, null, null, null]);
  });

  it("takes no list that no page has", async () => {
    const { posts, asked } = port(),
      feed = createFeedService({ ...many, posts }),
      full = (count: number) => Array.from({ length: count }, (_, at) => "g" + at);
    for (const seed of ["", "today", DAY + "~o.1", "2026-11-21\n"])
      expect(await feed.postsPage(seed, ids), seed).toBeNull();
    for (const list of [[""], [...ids, ""], ["x".repeat(65)], full(FEED_MAX + 2)])
      expect(await feed.postsPage(DAY, list)).toBeNull();
    expect(asked).toEqual([]);
    // The game of a shared link is on top of the page.
    expect(await feed.postsPage(DAY, full(FEED_MAX + 1))).not.toBeNull();
  });

  it("leaves out a post after a game that is there twice, as it can't say which of the two", async () => {
    const feed = createFeedService({ ...many, posts: port().posts });
    expect((await feed.postsPage(DAY, [ids[4]!, ...ids.slice(1)]))!.posts ?? []).toEqual([]);
  });
});

describe("one post by its address", () => {
  const lead = view("a", FOR_ADULTS, { marks: { ...none, saves: 2 } }),
    liveGameBySlug = async (slug: string) => (await many.liveGames()).find(game => game.slug === slug) ?? null;

  it("puts it before a first page that stays as it is, with its game's own picture beside it", async () => {
    const asked: unknown[] = [],
      { posts } = port({
        one: async (...what) => {
          asked.push(what);
          return lead;
        },
      }),
      deps = { ...many, posts, liveGameBySlug };
    const found = (await createFeedService(deps).pageForPost("a", undefined, "ana", "adult"))!,
      fresh = await createFeedService(deps).page(null, undefined, "ana", "adult");
    expect(asked).toEqual([[{ userId: "ana", ageBand: "adult" }, "a"]]);
    expect(found.page).toEqual({ ...fresh, posts: [found.lead] });
    expect(found.lead).toMatchObject({ id: "post.a", key: "c.a~", after: null, slug: FOR_ADULTS, marks: { saves: 2 } });
    expect(found.picture).toBe(`https://media.test/clips/mp4/${FOR_ADULTS}-wide/poster.jpg`);
  });

  it("is null when they can't see it, when its game isn't out, and while nothing is open", async () => {
    const service = (posts: FeedPosts | null) => createFeedService({ ...many, posts, liveGameBySlug });
    for (const posts of [port().posts, port({ one: async () => view("a", "gone") }).posts, null])
      expect(await service(posts).pageForPost("a")).toBeNull();
  });
});

describe("creators' posts in Followed", () => {
  const followed = async (makers: string[], views: PostView[]) => {
    const asked: (readonly string[])[] = [],
      { posts } = port({
        ofPeople: async (_, ids) => {
          asked.push(ids);
          return views;
        },
      });
    const { page } = await createFeedService({ ...many, posts, followedMakerIds: async () => makers }).followedPage(
      "ana",
      "adult",
    );
    return { page, asked };
  };

  it("puts one after each game, the newest first, and the rest after the last", async () => {
    const games = (await many.liveGames()).filter(
      game => game.makerUserId === "maker-1" && game.ageRating !== "age_18",
    ).length;
    const views = Array.from({ length: games + 2 }, (_, at) => view("p" + at, "w60-g2")),
      { page, asked } = await followed(["maker-1"], views);
    const keys = page.clips.map(clip => clip.key);
    expect(asked).toEqual([["maker-1"]]);
    expect(page.clips).toHaveLength(games);
    expect(page.posts!.map(post => [post.post.id, post.after])).toEqual(
      views.map(({ post }, at) => [post.id, keys[Math.min(at, games - 1)]!]),
    );
    expect(page.posts![0]!.key).toBe(`c.p0~${keys[0]}`);
    // The game is by somebody they don't follow.
    expect(page.posts![0]!.maker).toMatchObject({ name: "maker-2", following: false });
    expect(page).not.toHaveProperty("postsSeed");
  });

  it("shows them alone when nobody they follow makes games, and leaves out one of a game the feed doesn't show", async () => {
    const { page } = await followed(["rosa"], [view("a", "w60-g2"), view("b", FOR_ADULTS), view("c", "gone")]);
    expect(page.clips).toEqual([]);
    expect(page.posts!.map(({ key, after }) => ({ key, after }))).toEqual([{ key: "c.a~", after: null }]);
    expect((await followed([], [view("a", "w60-g2")])).asked).toEqual([]);
    expect((await followed(["maker-1"], [])).page).not.toHaveProperty("posts");
  });
});
