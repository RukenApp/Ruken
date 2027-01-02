import { afterAll, beforeAll, expect, it, setDefaultTimeout } from "bun:test";
import { readFileSync } from "node:fs";
import { GAMES, seed } from "../../../scripts/seed-preview.ts";
import { gate, postForAddress, unlinkChannel, type GameFans } from "../../../src/features/creators/creators.ts";
import { gamePage } from "../../../src/features/games/games.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { createOffLooker } from "../../../src/lib/server/looker.ts";
import { createOffTranslator } from "../../../src/lib/server/translator.ts";
import { GET } from "../../../src/routes/api/games/[slug]/fan-clips/+server.ts";
import { PUT } from "../../../src/routes/api/make/[game]/fan-clips/+server.ts";
import { load as gameLoad } from "../../../src/routes/g/[slug]/+page.server.ts";
import { load as makerLoad } from "../../../src/routes/make/[game]/+page.server.ts";
import type { PrismaClient } from "../../support/generated/prisma/client.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { grownUp, liveStream, shownClip, stopStream } from "../../support/posts.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

setDefaultTimeout(60_000);
const { id, makerUserId, slug } = GAMES[0],
  url = new URL("https://ruken.test/g/" + slug);
let database: TestDatabase, db: PrismaClient, creator: string;
beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma as unknown as PrismaClient;
  await seed(db);
  creator = await grownUp(db);
});
afterAll(async () => {
  await database?.stop();
});

async function inside<T>(work: () => Promise<T>) {
  let answer: T;
  await databasePerRequest(
    () => database.prisma,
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
const root = (production = false) => ({
  auth: { production, baseURL: url.origin, secret: "test only" },
  files: new MemoryFileStore(),
  looker: createOffLooker(),
  translator: createOffTranslator(),
  runInBackground: () => {},
  privateFeed: () => null,
});
const event = (
  userId: string | null,
  on: unknown = true,
  production = false,
  origin = url.origin,
  address: string = slug,
) =>
  ({
    url,
    params: { slug: address, game: slug },
    cookies: { get: () => undefined },
    setHeaders: () => {},
    parent: async () => ({ game: await gamePage(slug, null), languages: ["en"] }),
    untrack: <T>(read: () => T) => read(),
    locals: {
      viewer: userId ? { userId, ageBand: "adult", name: userId } : null,
      consent: { analytics: false },
      root: root(production),
    },
    request: new Request(url, {
      method: "PUT",
      headers: { origin, "content-type": "application/json" },
      body: JSON.stringify({ on }),
    }),
  }) as never;
const tile = async (userId: string | null = null) => {
  const response = await GET(event(userId));
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  return response.status === 404 ? null : ((await response.json()) as GameFans);
};

it("the gate shuts just the tile and the setting, including both API addresses", () =>
  inside(async () => {
    const streamsOnly = {
      peopleLook: null,
      uploads: null,
      young: null,
      streams: "2000-01-01",
      playerHere: null,
      brings: null,
      pool: null,
    };
    expect(gate(root(true), "/api/games/[slug]/fan-clips", "stream", streamsOnly)).toBe(true);
    expect(gate(root(true), "/api/games/[slug]/fan-clips", "clip", streamsOnly)).toBe(false);
    expect(await gameLoad(event(null, true, true))).not.toHaveProperty("fans");
    expect(await makerLoad(event(makerUserId, true, true))).not.toHaveProperty("fans");
    expect(readFileSync("src/routes/g/[slug]/+page.svelte", "utf8")).toContain("if (!slug || revealed) return;");
    for (const route of [GET, PUT]) {
      const response = await route(event(makerUserId, false, true));
      expect([response.status, response.headers.get("cache-control")]).toEqual([404, "private, no-store"]);
    }
    expect((await PUT(event(makerUserId, false, false, "https://elsewhere.test"))).status).toBe(403);
    expect((await PUT(event(null, false))).status).toBe(401);
    expect((await PUT(event(creator, false))).status).toBe(404);
    expect((await PUT(event(makerUserId, "off"))).status).toBe(400);
    expect(await db.fanClipsOff.count({ where: { gameId: id } })).toBe(0);
  }));

it("empty, the newest twelve, hidden for both kinds and back again without notifying anyone", () =>
  inside(async () => {
    expect(await gameLoad(event(null))).toMatchObject({ fans: slug });
    expect(await tile()).toEqual({ slug, kind: "both", mine: false, on: true, clips: [] });
    for (let i = 0; i < 13; i++) await shownClip(db, creator, id);
    const posts = (
      await db.creatorPost.findMany({
        where: { gameId: id, kind: "clip", state: "shown" },
        select: { id: true },
        orderBy: [{ shownAt: "desc" }, { id: "asc" }],
      })
    ).map(post => post.id);
    expect((await tile())!.clips.map(c => c.post)).toEqual(posts.slice(0, 12));
    const live = await liveStream(db, creator, id);
    const { clips, live: streams } = (await tile())!;
    expect(streams).toEqual([{ post: live, name: "Test Creator", place: "twitch", watching: null }]);
    expect(clips.map(c => c.post)).toEqual(posts.slice(0, 11));
    expect(clips[0]!.poster).toContain("/poster.jpg?until=");
    const notices = await db.creatorNotice.count();
    for (const on of [false, false, true]) {
      const response = await PUT(event(makerUserId, on));
      expect([response.status, response.headers.get("cache-control")]).toEqual([200, "private, no-store"]);
      expect(await db.fanClipsOff.count({ where: { gameId: id } })).toBe(Number(!on));
      expect(await makerLoad(event(makerUserId))).toMatchObject({ fans: { on } });
      expect(await tile(makerUserId)).toMatchObject({ mine: true, on });
      for (const post of [posts[0]!, live]) expect(!!(await postForAddress(root(), null, post))).toBe(on);
      if (on) {
        const back = (await tile())!;
        expect(back.live).toEqual(streams);
        expect(back.clips.map(c => c.post)).toEqual(posts.slice(0, 11));
      } else {
        expect(await tile()).toBeNull();
        expect(await tile(makerUserId)).not.toHaveProperty("live");
      }
      expect(await db.creatorNotice.count()).toBe(notices);
    }
  }));

it("filters live cards for the reader, a staff shutdown, an unlink and a stop", () =>
  inside(async () => {
    const fan = await grownUp(db),
      host = await grownUp(db);
    const clip = await shownClip(db, host, id);
    const post = await liveStream(db, host, id);
    const shows = async () => (await tile(fan))?.live?.some(card => card.post === post) ?? false;
    expect(await shows()).toBe(true);
    for (const [userId, otherId, kind] of [
      [fan, host, "mute"],
      [fan, host, "block"],
      [host, fan, "block"],
    ] as const) {
      const limit = { userId, otherId, kind };
      await db.personLimit.create({ data: { ...limit, madeAt: new Date() } });
      expect(await shows()).toBe(false);
      await db.personLimit.deleteMany({ where: limit });
    }
    const ended = await liveStream(db, await grownUp(db), id);
    expect((await tile(fan))?.live?.map(card => card.post)).toContain(ended);
    await db.$transaction(async tx => {
      await tx.creatorPost.update({ where: { id: ended }, data: { state: "ended" } });
      await tx.liveStream.update({ where: { postId: ended }, data: { endedAt: new Date() } });
    });
    expect((await tile(fan))?.live?.map(card => card.post)).toEqual(expect.arrayContaining([post]));
    expect((await tile(fan))?.live?.map(card => card.post)).not.toContain(ended);
    const name = "live_streams";
    await db.staffSwitch.create({ data: { name, off: true, at: new Date(), byId: "seed-staff-owner", why: "" } });
    try {
      expect(await tile(fan)).not.toHaveProperty("live");
      expect((await tile(fan))?.clips.map(card => card.post)).toContain(clip);
    } finally {
      await db.staffSwitch.delete({ where: { name } });
    }
    expect(await shows()).toBe(true);
    expect(await unlinkChannel(host, "twitch")).toBe(true);
    expect(await shows()).toBe(false);
    const postId = await liveStream(db, host, id, "kick");
    await stopStream(db, postId);
    expect((await tile(fan))?.live?.map(card => card.post) ?? []).not.toContain(postId);
  }));

it("rejects an invalid slug before querying the game", async () => {
  const response = await GET(event(null, true, false, url.origin, "not/a/slug"));
  expect([response.status, response.headers.get("cache-control")]).toEqual([404, "private, no-store"]);
});

it("leaves the maker setting and public tile untouched when the maker hits the limit", () =>
  inside(async () => {
    const key = "api:make:" + makerUserId,
      data = { count: 60, lastRequest: BigInt(Date.now()) };
    const before = await tile();
    expect(await makerLoad(event(makerUserId))).toMatchObject({ fans: { on: true } });
    await db.rateLimit.upsert({ where: { key }, create: { key, ...data }, update: data });
    const response = await PUT(event(makerUserId, false));
    expect([response.status, response.headers.get("cache-control")]).toEqual([429, "private, no-store"]);
    expect(await makerLoad(event(makerUserId))).toMatchObject({ fans: { on: true } });
    expect((await tile())?.clips.map(clip => clip.post)).toEqual(before?.clips.map(clip => clip.post));
  }));
