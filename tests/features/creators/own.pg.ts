import { afterAll, beforeAll, expect, it, setDefaultTimeout } from "bun:test";
import { GAMES, seed } from "../../../scripts/seed-preview.ts";
import { SINCE } from "../../../src/features/creators/gates.ts";
import { creatorStudio, creatorTile, ownClipPage } from "../../../src/features/creators/own.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import type { AppRoot } from "../../../src/lib/server/root.ts";
import { DELETE as drop } from "../../../src/routes/api/creators/posts/[post=id]/+server.ts";
import { DELETE as unlink } from "../../../src/routes/api/creators/streams/[place=place]/+server.ts";
import { load as tile } from "../../../src/routes/studio/+page.server.ts";
import { load as home } from "../../../src/routes/studio/creator/+page.server.ts";
import { load as page } from "../../../src/routes/studio/creator/clip/[post=id]/+page.server.ts";
import type { PrismaClient } from "../../support/generated/prisma/client.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

setDefaultTimeout(60_000);
let database: TestDatabase, db: TestDatabase["prisma"];
const [game] = GAMES,
  now = new Date(),
  origin = "https://ruken.test";
const root = (production: boolean) =>
  ({
    auth: { baseURL: origin, production, secret: "studio fixture" },
    files: new MemoryFileStore(),
    runInBackground: () => {},
  }) as unknown as AppRoot;
const viewer = (userId: string) => ({ userId, ageBand: "adult" as const, name: userId });
async function inside<T>(work: () => Promise<T>) {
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
  for (const id of ["own", "other", "left"])
    await db.user.create({ data: { id, email: id + "@example.test", name: id, adultOn: new Date("2000-01-01") } });
});
afterAll(async () => {
  await database?.stop();
});

const event = (userId: string, post = "", production = true, from = origin) =>
  ({
    locals: { viewer: viewer(userId), root: root(production) },
    params: { post, place: "twitch" },
    setHeaders: () => {},
    cookies: { get: () => undefined },
    parent: async () => ({ languages: ["en"] }),
    url: new URL(origin),
    request: new Request(origin, { method: "DELETE", headers: { origin: from } }),
  }) as never;
async function clip(creatorUserId: string) {
  const { id } = await db.creatorPost.create({
    data: {
      kind: "clip",
      state: "draft",
      creatorUserId,
      gameId: game.id,
      createdAt: now,
      clip: {
        create: {
          type: "video/mp4",
          bytes: 1000,
          uploads: 1,
          round: 1,
          cameAt: now,
          says: "My clip",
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
  for (const data of [
    { state: "making", sentAt: now },
    { state: "waiting" },
    { state: "shown", shownAt: now },
  ] as const)
    await db.creatorPost.update({ where: { id }, data });
  return id;
}

it("only its creator gets the clip, its totals across days and the reason it isn't shown", async () => {
  const id = await clip("own"),
    read = () => inside(() => ownClipPage(root(false), viewer("own"), id, null));
  await db.postDay.createMany({
    data: ["2026-01-01", "2026-01-02"].map(day => ({ postId: id, day: new Date(day), watched: 11, played: 2 })),
  });
  await expect(inside(async () => page(event("other", id, false)))).rejects.toMatchObject({ status: 404 });
  expect(await read()).toMatchObject({
    state: "shown",
    watched: 22,
    played: 4,
    says: "My clip",
    video: expect.stringContaining("/720.mp4?"),
  });
  await db.fanClip.update({ where: { postId: id }, data: { encodedAt: null } });
  expect(await read()).toMatchObject({ state: "hidden", hidden: "ready", why: null, video: null, poster: null });
  await db.creatorPost.update({ where: { id }, data: { state: "locked", lockedAt: now } });
  expect(await read()).toMatchObject({
    state: "checking",
    why: null,
    maker: null,
    says: null,
    video: null,
    poster: null,
    watched: 0,
    played: 0,
  });
  expect((await inside(async () => drop(event("own", id)))).status).toBe(204);
  expect(await read()).toBeNull();
  expect(await inside(() => creatorStudio(root(false), viewer("own"), null))).toMatchObject({
    clips: [],
    earnings: true,
  });
  expect(await db.lockedPostDeleted.count({ where: { postId: id } })).toBe(1);
});

it("shows earnings only when the pool opens, independently of posting", async () => {
  const since = { ...SINCE, uploads: "2020-01-01" };
  const read = (pool: string | null) =>
    inside(() => creatorStudio(root(true), viewer("other"), null, undefined, { ...since, pool }));
  expect(await read(null)).not.toHaveProperty("earnings");
  expect(await read("2020-01-01")).toMatchObject({ earnings: true });
});

it("the Creator studio has their channels to link while streams are open", async () => {
  await db.creatorChannel.create({
    data: { userId: "other", place: "kick", placeUserId: "77", name: "rosakick", linkedAt: now },
  });
  const read = () => inside(async () => home(event("other", "", false)));
  expect(await read()).toMatchObject({
    streams: { channels: { twitch: null, kick: { name: "rosakick", gone: false } }, stopped: false, adult: true },
  });
  expect(
    (await inside(async () => unlink({ ...(event("other", "", false) as object), params: { place: "kick" } } as never)))
      .status,
  ).toBe(204);
  expect(await read()).toMatchObject({ streams: { channels: { twitch: null, kick: null } } });
});

it("a closed studio's 404 stays private for guests and people with nothing left", async () => {
  for (const person of [null, viewer("other")]) {
    const headers: unknown[] = [];
    const request = {
      locals: { viewer: person, root: root(true) },
      request: new Request(origin),
      cookies: { get: () => undefined },
      setHeaders: (value: unknown) => headers.push(value),
    };
    await expect(inside(async () => home(request as never))).rejects.toMatchObject({ status: 404 });
    expect(headers).toEqual([{ "cache-control": "private, no-store" }]);
  }
});

it("with every gate shut the tile and home stay only for Delete and Unlink", async () => {
  const id = await clip("left"),
    userId = "left";
  const stream = await db.$transaction(async tx => {
    const { id: channelId } = await tx.creatorChannel.create({
      data: { userId, place: "twitch", placeUserId: userId, name: "rosa", linkedAt: now },
    });
    const { id: postId } = await tx.creatorPost.create({
      data: { creatorUserId: userId, gameId: game.id, kind: "stream", state: "live", createdAt: now, shownAt: now },
    });
    return tx.liveStream.create({ data: { postId, channelId, place: "twitch", startedAt: now, seenAt: now } });
  });
  expect(await inside(async () => tile(event("other")))).toMatchObject({ creator: null });
  await expect(inside(async () => home(event("other")))).rejects.toMatchObject({ status: 404 });
  await expect(inside(async () => page(event(userId, id)))).rejects.toMatchObject({ status: 404 });
  expect(await inside(async () => tile(event(userId)))).toMatchObject({
    creator: { title: "Creator studio", line: "", waiting: null },
  });
  expect(await inside(async () => home(event(userId)))).toEqual({
    menu: "computer",
    streams: null,
    studio: {
      tooYoung: false,
      clips: null,
      left: {
        clips: [{ id, game: game.name, day: expect.any(String) }],
        channels: [{ place: "twitch", name: "rosa" }],
      },
    },
  });
  for (const press of [drop, unlink]) {
    expect((await inside(async () => press(event("other", id)))).status).toBe(404);
    const refused = await inside(async () => press(event(userId, id, true, "https://elsewhere.test")));
    expect(refused.status).toBe(403);
    expect(refused.headers.get("cache-control")).toBe(press === unlink ? "private, no-store" : "no-store");
    expect((await inside(async () => press(event(userId, id)))).status).toBe(204);
    expect((await inside(async () => press(event(userId, id)))).status).toBe(404);
  }
  expect((await db.liveStream.findUniqueOrThrow({ where: { postId: stream.postId } })).endedAt).not.toBeNull();
  expect(await inside(() => creatorTile(root(true), viewer(userId)))).toBeNull();
  await expect(inside(async () => home(event(userId)))).rejects.toMatchObject({ status: 404 });
});
