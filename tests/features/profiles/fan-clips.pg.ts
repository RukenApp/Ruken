import { afterAll, beforeAll, expect, it, setDefaultTimeout } from "bun:test";
import { GAMES, seed } from "../../../scripts/seed-preview.ts";
import type { MakerPage } from "../../../src/features/profiles/profiles.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { load } from "../../../src/routes/[handle=at]/+page.server.ts";
import type { PrismaClient } from "../../support/generated/prisma/client.ts";
import { grownUp, liveStream, shownClip } from "../../support/posts.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

setDefaultTimeout(60_000);
const [game, other] = GAMES, now = new Date(), baseURL = "https://example.test";
let database: TestDatabase, db: PrismaClient;
beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma as unknown as PrismaClient;
  await seed(db);
});
afterAll(async () => { await database?.stop(); });

async function creator(handle: string, fifteen = false) {
  const userId = await grownUp(db);
  if (fifteen) {
    const adultOn = new Date(now);
    adultOn.setUTCFullYear(now.getUTCFullYear() + 3);
    await db.user.update({ where: { id: userId }, data: { adultOn } });
  }
  await db.makerPage.create({ data: { userId, handle, name: "Test Creator", listed: true } });
  return { userId, handle };
}

async function read(handle: string, userId: string | null, production = false) {
  const headers = new Headers();
  const event = {
    params: { handle: "@" + handle }, url: new URL("/@" + handle, baseURL),
    parent: async () => ({ languages: ["en"] }), cookies: { get: () => undefined },
    setHeaders: (values: Record<string, string>) => {
      for (const [key, value] of Object.entries(values)) headers.set(key, value);
    },
    locals: { root: { auth: { production, baseURL, secret: "test" } }, viewer: userId && { userId, ageBand: "adult" } },
  };
  let profile: MakerPage;
  await databasePerRequest(() => database.prisma, () => {})({ event: event as never, resolve: async () => {
    ({ profile } = await load(event as never) as { profile: MakerPage });
    return new Response();
  } });
  expect(headers.get("cache-control")).toBe("private, no-store");
  return profile!;
}

it("shows a 15-year-old's clips only to friends, leaving the entire stranger and visitor answers unchanged", async () => {
  const { userId, handle } = await creator("teen-clips", true), friend = await grownUp(db), stranger = await grownUp(db);
  await db.makerFollow.createMany({ data: [
    { followerId: friend, makerId: userId, followedAt: now }, { followerId: userId, makerId: friend, followedAt: now },
    { followerId: stranger, makerId: userId, followedAt: now },
  ] });
  const before = await read(handle, stranger), visitor = await read(handle, null);
  const id = await shownClip(db, userId, game.id);
  expect(await read(handle, stranger)).toEqual(before);
  expect(await read(handle, null)).toEqual(visitor);
  for (const page of [before, visitor]) {
    expect(page.privacy).toBe("friends");
    expect(page).not.toHaveProperty("fanClips");
    expect(page.counts).not.toHaveProperty("clips");
  }
  const page = await read(handle, friend);
  expect(page.relation).toBe("friend");
  expect(page.details).toBeNull();
  expect(page.fanClips).toEqual({ own: false, canPost: false, clips: [
    { id, name: game.name, poster: expect.stringContaining(`/media/fan/${id}/1/poster.jpg?`), state: null, watched: 0 },
  ] });
});

it("keeps the tab out for a block in either direction, a mute and a block of the game's maker", async () => {
  const { userId, handle } = await creator("apart-clips"), fan = await grownUp(db);
  await shownClip(db, userId, game.id);
  expect((await read(handle, fan)).fanClips?.clips).toHaveLength(1);
  for (const limit of [
    { userId: fan, otherId: userId, kind: "block" },
    { userId: fan, otherId: userId, kind: "mute" },
    { userId: fan, otherId: game.makerUserId, kind: "block" },
    { userId: game.makerUserId, otherId: fan, kind: "block" },
  ] as const) {
    await db.personLimit.create({ data: { ...limit, madeAt: now } });
    expect(await read(handle, fan)).not.toHaveProperty("fanClips");
    await db.personLimit.deleteMany({ where: limit });
  }
  await db.personLimit.create({ data: { userId, otherId: fan, kind: "block", madeAt: now } });
  await expect(read(handle, fan)).rejects.toMatchObject({ status: 404 });
});

it("shows only openable clips, with the studio state on your own page and no private reasons", async () => {
  const { userId, handle } = await creator("own-clips"), fan = await grownUp(db);
  await liveStream(db, userId, game.id);
  const draft = async () => (await db.creatorPost.create({ data: {
    creatorUserId: userId, gameId: game.id, kind: "clip", state: "draft", createdAt: now,
    clip: { create: { type: "video/mp4", bytes: 1000, uploads: 1, round: 1, cameAt: now } },
  } })).id;
  const unsent = await draft();
  for (const who of [null, fan, userId]) expect(await read(handle, who)).not.toHaveProperty("fanClips");
  const waiting = await draft();
  await db.fanClipSent.create({ data: { postId: waiting, round: 1, at: now } });
  await db.creatorPost.update({ where: { id: waiting }, data: { state: "making", sentAt: now } });
  await db.creatorPost.update({ where: { id: waiting }, data: { state: "waiting" } });
  const shown = () => shownClip(db, userId, game.id);
  const locked = await shown(), down = await shown(), gone = await shown(), harm = await shown();
  await db.creatorPost.update({ where: { id: locked }, data: { state: "locked", lockedAt: now } });
  await db.creatorPost.update({ where: { id: down }, data: { state: "taken_down", why: "copied", downAt: now, downById: "staff" } });
  await db.creatorPost.update({ where: { id: gone }, data: { state: "deleted" } });
  await db.creatorReport.create({ data: { userId: fan, postId: harm, reason: "child", madeAt: now, changedAt: now } });
  for (const who of [null, fan]) expect(await read(handle, who)).not.toHaveProperty("fanClips");
  const up = await shownClip(db, userId, other.id);
  await db.postDay.createMany({ data: ["2026-01-01", "2026-01-02"].map(day => ({ postId: up, day: new Date(day), watched: 5 })) });
  for (const who of [null, fan]) {
    const page = await read(handle, who);
    expect(page.fanClips?.clips).toEqual([{ id: up, name: other.name, state: null, watched: 10, poster: expect.any(String) }]);
  }
  const own = (await read(handle, userId)).fanClips!;
  expect(own.canPost && own.own).toBe(true);
  expect(Object.fromEntries(own.clips.map(clip => [clip.id, clip.state]))).toEqual({
    [up]: "shown", [unsent]: "draft", [waiting]: "waiting", [locked]: "checking", [down]: "taken-down", [harm]: "hidden",
  });
  expect(own.clips.find(clip => clip.id === locked)).toEqual({ id: locked, name: game.name, state: "checking", poster: null });
  for (const clip of own.clips) expect(Object.keys(clip).sort()).toEqual(["id", "name", "poster", "state"]);
  await db.fanClipsOff.create({ data: { gameId: other.id, at: now } });
  try {
    expect(await read(handle, fan)).not.toHaveProperty("fanClips");
    expect((await read(handle, userId)).fanClips?.clips.find(clip => clip.id === up)?.state).toBe("hidden");
  } finally { await db.fanClipsOff.delete({ where: { gameId: other.id } }); }
});

it("leaves the page unchanged for everybody with the uploads gate shut", async () => {
  const { userId, handle } = await creator("gate-clips"), fan = await grownUp(db);
  const viewers = [userId, fan, null];
  const before = await Promise.all(viewers.map(who => read(handle, who, true)));
  await shownClip(db, userId, game.id);
  for (const [index, who] of viewers.entries()) {
    expect((await read(handle, who)).fanClips?.clips).toHaveLength(1);
    expect(await read(handle, who, true)).toEqual(before[index]!);
  }
});
