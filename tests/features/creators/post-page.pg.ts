import { afterAll, beforeAll, expect, it, setDefaultTimeout } from "bun:test";
import { GAMES, seed } from "../../../scripts/seed-preview.ts";
import { isGoodAddress } from "../../../src/features/creators/addresses.ts";
import { feedOf, type FeedPage } from "../../../src/features/feed/feed.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import type { AppRoot } from "../../../src/lib/server/root.ts";
import { load } from "../../../src/routes/c/[post=id]/+page.server.ts";
import { GET } from "../../../src/routes/api/creators/stream/[post=id]/+server.ts";
import { hideSignIn, LIVE_FOR_MS, watchLimit } from "../../../src/features/creators/creators.ts";
import { GET as fakePage } from "../../../src/routes/studio/creator/streams/fake/[page]/+server.ts";
import type { PrismaClient } from "../../support/generated/prisma/client.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

// `/c/<post>`: the feed with one post first, or a page that isn't there (section 5.1 of the Slice 10a spec). Who sees which post is asked in
// cards.pg.ts. The page goes by the real time.
setDefaultTimeout(60_000);
const [orbit] = GAMES,
  night = GAMES.find(game => game.slug === "test-night")!,
  now = new Date();
type Band = "adult" | "under18" | "under16";
let database: TestDatabase,
  db: TestDatabase["prisma"],
  people = 0;

async function inside<T>(work: () => Promise<T>): Promise<T> {
  let answer: T;
  await databasePerRequest(
    () => db,
    () => {},
  )({
    event: {} as never,
    resolve: async () => {
      answer = await work();
      return new Response();
    },
  });
  return answer!;
}
beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  await seed(db as unknown as PrismaClient);
});
afterAll(async () => {
  await database?.stop();
});

async function person(name = "Somebody"): Promise<string> {
  const id = `opens-${++people}`;
  await db.user.create({ data: { id, name, email: id + "@example.test", adultOn: new Date("2000-01-01") } });
  return id;
}
const stream = (userId: string, gameId: string = orbit.id, seenAt = now) =>
  db.$transaction(async tx => {
    const { id: channelId } = await tx.creatorChannel.create({
      data: { userId, place: "twitch", placeUserId: userId, name: userId + "_tv", linkedAt: seenAt },
    });
    const { id } = await tx.creatorPost.create({
      data: { kind: "stream", state: "live", creatorUserId: userId, gameId, createdAt: seenAt, shownAt: seenAt },
    });
    await tx.liveStream.create({
      data: {
        postId: id,
        channelId,
        place: "twitch",
        startedAt: seenAt,
        seenAt,
        title: "A long evening",
        watching: 12,
      },
    });
    return id;
  });
const rootFor = (production: boolean) =>
  ({
    auth: { production, secret: "test-signing-only", baseURL: "https://ruken.test" },
    files: new MemoryFileStore(),
    runInBackground: () => {},
    feedPublic: "",
    privateFeed: () => null,
  }) as unknown as AppRoot;
const headers: Record<string, string>[] = [];
type Opened = {
  first: FeedPage | null;
  preview: { name: string; line: string; picture: string | null };
  fullBleed: boolean;
};
const open = (
  post: string,
  who: string | null = null,
  ageBand: Band = "adult",
  production = false,
  using: object | null = null,
) =>
  inside(async () =>
    load({
      params: { post },
      parent: async () => ({ languages: ["en"] }),
      setHeaders: (more: Record<string, string>) => {
        headers.push(more);
      },
      cookies: { get: () => who },
      locals: {
        root: rootFor(production),
        using,
        viewer: who === null ? null : { userId: who, ageBand },
        consent: { day: null, analytics: false, errors: false },
      },
    } as never),
  ) as Promise<Opened>;
/** All that a page says when it isn't there. */
const missing = (...asked: Parameters<typeof open>) =>
  open(...asked).then(
    () => "It opened",
    (error: unknown) => JSON.stringify(error),
  );

it("leads whoever uses a studio to the post's game, and never shows them their own likes there as the studio's", async () => {
  const post = await stream(await person()),
    who = await person();
  await expect(open(post, who, "adult", false, { id: "fern" })).rejects.toMatchObject({
    status: 303,
    location: "/g/" + orbit.slug,
  });
  expect(await missing("nothing-here", who, "adult", false, { id: "fern" })).toContain("404");
});

it("keeps the local player and channel outside the app shell and out of production", async () => {
  const get = async (page: string, place: string, production: boolean, name = "rosa") => {
    const url = new URL(`https://ruken.test/studio/creator/streams/fake/${page}?place=${place}&name=${name}`);
    const event = {
      url,
      request: new Request(url),
      params: { page },
      locals: { root: rootFor(production), viewer: null },
    };
    hideSignIn(event);
    const result = await fakePage(event as never);
    expect(result.headers.get("cache-control")).toBe("private, no-store");
    return result;
  };
  for (const page of ["channel", "player"]) {
    expect((await get(page, "twitch", true)).status).toBe(404);
    const result = await get(page, "twitch", false);
    expect(result.status).toBe(200);
    expect(result.headers.get("referrer-policy")).toBe("no-referrer");
    expect(result.headers.get("content-security-policy")).toContain(
      page === "player" ? "frame-ancestors 'self'" : "frame-ancestors 'none'",
    );
    for (const state of ["down", "ended"]) {
      const response = await get(page, "twitch", false, "rosa_" + state);
      expect(await response.text()).toContain(`data-state="${state}"`);
    }
    expect(await result.text()).not.toMatch(/<script|<iframe|https?:/);
  }
  expect((await get("player", "kick", false)).status).toBe(404);
  expect((await get("channel", "kick", false)).status).toBe(200);
});

it("returns only a visible stream's status, checks again on every poll and limits before reading", async () => {
  const maker = await person(),
    fan = await person(),
    post = await stream(maker);
  const read = async (who: string | null, production = false, origin?: string, id = post) => {
    const url = new URL("https://ruken.test/api/creators/stream/" + id);
    const response = await inside(async () =>
      GET({
        url,
        request: new Request(url, { headers: origin ? { origin } : {} }),
        params: { post: id },
        getClientAddress: () => {
          if (production) throw new Error("gate missed");
          return "192.0.2.1";
        },
        locals: { root: rootFor(production), viewer: who && { userId: who, ageBand: "adult" } },
      } as never),
    );
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    return response;
  };
  expect((await read(null, true)).status).toBe(404);
  expect((await read(null, false, "https://elsewhere.test")).status).toBe(403);
  const faded = await stream(await person(), orbit.id, new Date(now.getTime() - LIVE_FOR_MS - 1));
  expect(await (await read(null, false, undefined, faded)).json()).toEqual({ live: false, watching: null });
  const { first, preview } = await open(post);
  const card = first!.posts![0]!.post;
  expect(card.says).toBe("A long evening");
  expect(card.stream?.pages?.frame).toStartWith("/studio/creator/streams/fake/player?");
  expect(card.stream?.pages?.channel).toStartWith("/studio/creator/streams/fake/channel?");
  expect(JSON.stringify([preview, card.stream])).not.toContain(card.says!);
  expect(await (await read(null)).json()).toEqual({ live: true, watching: 12 });
  expect(await (await read(fan)).json()).toEqual({ live: true, watching: 12 });
  await db.makerPage.create({ data: { userId: maker, name: "Rosa", handle: "rosa-stream", listed: true } });
  await db.makerFollow.create({ data: { followerId: fan, makerId: maker, followedAt: now } });
  const followed = () => inside(() => feedOf(rootFor(false)).followedPage(fan, "adult"));
  expect((await followed()).page.posts?.[0]?.post.stream?.pages).toEqual(card.stream?.pages);
  await db.personLimit.create({ data: { userId: maker, otherId: fan, kind: "block", madeAt: now } });
  expect((await read(fan)).status).toBe(404);
  expect((await followed()).page.posts ?? []).toEqual([]);
  const name = "live_streams";
  await db.staffSwitch.create({ data: { name, off: true, why: "", byId: "seed-staff-owner", at: now } });
  try {
    expect((await read(null)).status).toBe(404);
    expect((await read(maker)).status).toBe(404);
  } finally {
    await db.staffSwitch.delete({ where: { name } });
  }
  await db.$transaction(async tx => {
    await tx.creatorPost.update({ where: { id: post }, data: { state: "ended" } });
    await tx.liveStream.update({ where: { postId: post }, data: { endedAt: new Date() } });
  });
  expect(await (await read(null)).json()).toEqual({ live: false, watching: null });
  expect((await open(post)).first!.posts![0]!.post).toMatchObject({
    says: null,
    stream: { live: false, pages: { frame: null } },
  });
  const limited = await person();
  await inside(() => watchLimit(limited, () => "", "test-signing-only", 120));
  const refused = await read(limited);
  expect(refused.status).toBe(429);
  expect(Number(refused.headers.get("retry-after"))).toBeGreaterThan(0);
});

it("opens the feed with the post first, and says of the link only which game it is", async () => {
  const creator = await person("Rosa Example"),
    fan = await person(),
    id = await stream(creator),
    fresh = await inside(() => feedOf(rootFor(false)).page(null));
  headers.length = 0;
  for (const who of [null, fan, creator]) {
    const { first, preview, fullBleed } = await open(id, who);
    expect(first!.posts).toHaveLength(1);
    expect(first!.posts![0]).toMatchObject({
      key: `c.${id}~`,
      after: null,
      slug: orbit.slug,
      playtestBadge: false,
      post: {
        id,
        kind: "stream",
        creator: { name: "Rosa Example", mine: who === creator },
        stream: { live: true, watching: 12 },
      },
    });
    // The feed under it is the one everybody has.
    expect([first!.clips.map(clip => clip.key), first!.next, first!.postsSeed]).toEqual([
      fresh.clips.map(clip => clip.key),
      fresh.next,
      fresh.postsSeed,
    ]);
    expect(preview).toEqual({
      name: orbit.name,
      line: "A live stream on Ruken",
      picture: `/media/clips/${orbit.publicId}/mp4/wide-5eed00000000a002/poster.jpg`,
    });
    expect(fullBleed).toBe(true);
  }
  expect(headers).toEqual(Array(3).fill({ "cache-control": "private, no-store" }));
  // Muted, it is in no list and its address still answers, as that person's page does.
  await db.personLimit.create({ data: { userId: fan, otherId: creator, kind: "mute", madeAt: now } });
  expect((await open(id, fan)).first!.posts).toHaveLength(1);
  // A game for grown-ups is in no list either. A grown-up opens it by its address.
  expect((await open(await stream(await person(), night.id), fan)).preview.name).toBe(night.name);
});

it("signs only a shown clip's poster and sizes for the reader of its link", async () => {
  const creator = await person(),
    fan = await person();
  const { id } = await db.creatorPost.create({
    data: {
      kind: "clip",
      state: "draft",
      creatorUserId: creator,
      gameId: orbit.id,
      createdAt: now,
      clip: {
        create: {
          type: "video/mp4",
          bytes: 1000,
          uploads: 1,
          round: 1,
          cameAt: now,
          width: 1080,
          height: 1920,
          durationMs: 20_000,
          sizes: [360, 720],
          encodedAt: now,
        },
      },
    },
  });
  await db.fanClipSent.create({ data: { postId: id, round: 1, at: now } });
  await db.creatorPost.update({ where: { id }, data: { state: "making", sentAt: now } });
  await db.creatorPost.update({ where: { id }, data: { state: "waiting" } });
  for (const who of [creator, fan, null]) await expect(open(id, who)).rejects.toMatchObject({ status: 404 });
  await db.creatorPost.update({ where: { id }, data: { state: "shown", shownAt: now } });
  const url = new URL("https://ruken.test/api/creators/stream/" + id);
  const status = await inside(async () =>
    GET({
      url,
      request: new Request(url),
      params: { post: id },
      getClientAddress: () => "192.0.2.1",
      locals: { root: rootFor(false), viewer: null },
    } as never),
  );
  expect(status.status).toBe(404);
  for (const who of [creator, fan, null]) {
    const { first, preview } = await open(id, who),
      post = first!.posts![0]!;
    expect(preview.picture).not.toContain("/media/fan/");
    for (const source of [post.upright!, post.wide!]) {
      const urls = [source.poster, ...source.files.map(file => file.url)].map(
        path => new URL(path, "https://ruken.test"),
      );
      expect(urls.map(url => url.pathname)).toEqual(
        ["poster.jpg", "360.mp4", "720.mp4"].map(file => `/media/fan/${id}/1/${file}`),
      );
      for (const url of urls) {
        expect(isGoodAddress(rootFor(false), url, who)).toBe(true);
        expect(isGoodAddress(rootFor(false), url, "somebody-else")).toBe(false);
      }
    }
  }
  await db.fanClip.update({ where: { postId: id }, data: { encodedAt: null } });
  for (const who of [creator, fan, null]) await expect(open(id, who)).rejects.toMatchObject({ status: 404 });
});

it("is the same missing page for every post that somebody can't see, whatever the reason", async () => {
  const creator = await person(),
    fan = await person(),
    id = await stream(creator),
    late = await stream(await person(), night.id),
    none = await missing("no-such-post");
  await expect(open("no-such-post")).rejects.toMatchObject({ status: 404 });
  const { id: draft } = await db.creatorPost.create({
    data: {
      kind: "clip",
      state: "draft",
      creatorUserId: creator,
      gameId: orbit.id,
      createdAt: now,
      clip: { create: { type: "video/mp4", bytes: 1000 } },
    },
  });
  const { id: deleted } = await db.creatorPost.create({
    data: {
      kind: "clip",
      state: "draft",
      creatorUserId: creator,
      gameId: orbit.id,
      createdAt: now,
      clip: { create: { type: "video/mp4", bytes: 1000 } },
    },
  });
  await db.creatorPost.update({ where: { id: deleted }, data: { state: "deleted" } });
  // Not posted yet, deleted, and for older players. A draft's creator has it in the Studio and not here.
  for (const asked of [
    [draft],
    [draft, fan],
    [draft, creator],
    [deleted, creator],
    [late],
    [late, fan, "under18"],
    [late, fan, "under16"],
  ] as Parameters<typeof open>[])
    expect(await missing(...asked), asked.join()).toBe(none);

  await db.personLimit.create({ data: { userId: creator, otherId: fan, kind: "block", madeAt: now } });
  expect(await missing(id, fan)).toBe(none);
  await db.fanClipsOff.create({ data: { gameId: orbit.id, at: now } });
  expect(await missing(id)).toBe(none);
  // Its creator reads why in the Studio.
  expect(await missing(id, creator)).toBe(none);
  await db.fanClipsOff.delete({ where: { gameId: orbit.id } });
  expect(await missing(id)).toBe("It opened");
  await db.accountHold.create({
    data: { userId: creator, kind: "for_good", reason: "scam", fromAt: now, madeById: "staff" },
  });
  expect(await missing(id)).toBe(none);

  // Shut, no post has a page, and nothing is said before that.
  headers.length = 0;
  expect(await missing(late, fan, "adult", true)).toBe(none);
  expect(headers).toEqual([]);
});
