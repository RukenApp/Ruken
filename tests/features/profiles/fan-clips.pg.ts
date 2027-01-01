import { afterAll, beforeAll, expect, it, setDefaultTimeout } from "bun:test";
import { GAMES, seed } from "../../../scripts/seed-preview.ts";
import { TestClock } from "../../support/test-clock.ts";
import { LIVE_FOR_MS, unlinkChannel } from "../../../src/features/creators/creators.ts";
import { makerPage, type MakerPage } from "../../../src/features/profiles/profiles.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { load } from "../../../src/routes/[handle=at]/+page.server.ts";
import type { PrismaClient } from "../../support/generated/prisma/client.ts";
import { grownUp, liveStream, shownClip, stopStream } from "../../support/posts.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

setDefaultTimeout(60_000);
const [game, other] = GAMES,
  now = new Date(),
  baseURL = "https://example.test";
let database: TestDatabase, db: PrismaClient;
beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma as unknown as PrismaClient;
  await seed(db);
});
afterAll(async () => {
  await database?.stop();
});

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

async function read(handle: string, userId: string | null, production = false, own: string | null = null) {
  const headers = new Headers();
  const event = {
    params: { handle: "@" + handle },
    url: new URL("/@" + handle, baseURL),
    parent: async () => ({ languages: ["en"] }),
    cookies: { get: () => undefined },
    setHeaders: (values: Record<string, string>) => {
      for (const [key, value] of Object.entries(values)) headers.set(key, value);
    },
    locals: {
      root: { auth: { production, baseURL, secret: "test" } },
      viewer: userId && { userId, handle: own, ageBand: "adult" },
    },
  };
  let profile: MakerPage, rows: unknown;
  await databasePerRequest(
    () => database.prisma,
    () => {},
  )({
    event: event as never,
    resolve: async () => {
      const page = (await load(event as never)) as { profile: MakerPage; own?: object };
      profile = page.profile;
      if (!profile) {
        rows = page;
        return new Response();
      }
      // What only you see comes with your own page and with nobody else's.
      expect(page.own !== undefined).toBe(profile.own);
      return new Response();
    },
  });
  expect(headers.get("cache-control")).toBe("private, no-store");
  return profile! ?? (rows as MakerPage);
}

it("shows a 15-year-old's clips only to friends, leaving the entire stranger and visitor answers unchanged", async () => {
  const { userId, handle } = await creator("teen-clips", true),
    friend = await grownUp(db),
    stranger = await grownUp(db);
  await db.makerFollow.createMany({
    data: [
      { followerId: friend, makerId: userId, followedAt: now },
      { followerId: userId, makerId: friend, followedAt: now },
      { followerId: stranger, makerId: userId, followedAt: now },
    ],
  });
  const before = await read(handle, stranger),
    visitor = await read(handle, null);
  const id = await shownClip(db, userId, game.id);
  await liveStream(db, userId, game.id);
  expect(JSON.stringify(await read(handle, stranger))).toBe(JSON.stringify(before));
  expect(JSON.stringify(await read(handle, null))).toBe(JSON.stringify(visitor));
  for (const page of [before, visitor]) {
    expect(page.privacy).toBe("friends");
    expect(page).not.toHaveProperty("fanClips");
    expect(page).not.toHaveProperty("channels");
    expect(page.counts).not.toHaveProperty("clips");
  }
  const page = await read(handle, friend);
  expect(page).not.toHaveProperty("channels");
  expect(await read(handle, userId)).not.toHaveProperty("channels");
  expect(page.relation).toBe("friend");
  expect(page.details).toBeNull();
  expect(page.fanClips).toEqual({
    own: false,
    canPost: false,
    clips: [
      {
        id,
        name: game.name,
        poster: expect.stringContaining(`/media/fan/${id}/1/poster.jpg?`),
        state: null,
        watched: 0,
      },
    ],
  });
});

it("keeps the tab out for a block in either direction, a mute and a block of the game's maker", async () => {
  const { userId, handle } = await creator("apart-clips"),
    fan = await grownUp(db);
  await shownClip(db, userId, game.id);
  await liveStream(db, userId, game.id);
  expect((await read(handle, fan)).fanClips?.clips).toHaveLength(1);
  for (const limit of [
    { userId: fan, otherId: userId, kind: "block" },
    { userId: fan, otherId: userId, kind: "mute" },
    { userId: fan, otherId: game.makerUserId, kind: "block" },
    { userId: game.makerUserId, otherId: fan, kind: "block" },
  ] as const) {
    await db.personLimit.create({ data: { ...limit, madeAt: now } });
    const page = await read(handle, fan);
    expect(page).not.toHaveProperty("fanClips");
    if (limit.otherId === userId) expect(page).not.toHaveProperty("channels");
    else expect(page.channels?.[0]?.live).toBeNull();
    await db.personLimit.deleteMany({ where: limit });
  }
  await db.personLimit.create({ data: { userId, otherId: fan, kind: "block", madeAt: now } });
  await expect(read(handle, fan)).rejects.toMatchObject({ status: 404 });
});

it("puts the live channel first, drops the game when hidden or over, and removes unlinked channels", async () => {
  const { userId, handle } = await creator("two-channels"),
    fan = await grownUp(db);
  const twitch = await liveStream(db, userId, game.id),
    kick = await liveStream(db, userId, other.id, "kick");
  await db.$transaction(async tx => {
    await tx.creatorPost.update({ where: { id: twitch }, data: { state: "ended" } });
    await tx.liveStream.update({ where: { postId: twitch }, data: { endedAt: new Date() } });
  });
  for (const who of [userId, fan, null]) {
    const page = await read(handle, who);
    expect(page.channels).toEqual([
      {
        place: "kick",
        name: "test_plays",
        href: baseURL + "/studio/creator/streams/fake/channel?place=kick&name=test_plays",
        live: { post: kick, game: other.name },
      },
      {
        place: "twitch",
        name: "test_plays",
        href: baseURL + "/studio/creator/streams/fake/channel?place=twitch&name=test_plays",
        live: null,
      },
    ]);
    expect(page).not.toHaveProperty("fanClips");
  }
  await db.fanClipsOff.create({ data: { gameId: other.id, at: now } });
  try {
    for (const who of [userId, fan, null])
      expect((await read(handle, who)).channels?.map(c => c.live)).toEqual([null, null]);
  } finally {
    await db.fanClipsOff.delete({ where: { gameId: other.id } });
  }
  expect((await read(handle, fan)).channels?.[0]?.live?.post).toBe(kick);
  await databasePerRequest(
    () => database.prisma,
    () => {},
  )({
    event: {} as never,
    resolve: async () => {
      expect(await unlinkChannel(userId, "kick")).toBe(true);
      return new Response();
    },
  });
  expect((await read(handle, fan)).channels?.map(c => c.place)).toEqual(["twitch"]);
  await db.creatorChannel.updateMany({
    where: { userId, place: "twitch" },
    data: { goneAt: new Date(), answer: "gone" },
  });
  expect(await read(handle, null)).not.toHaveProperty("channels");
});

it("drops Live now just after five minutes without a new sighting, even before cleanup", async () => {
  const { userId, handle } = await creator("stream-time");
  const postId = await liveStream(db, userId, game.id);
  const { seenAt } = await db.liveStream.findUniqueOrThrow({ where: { postId } });
  const clock = new TestClock(seenAt.toISOString());
  const reader = { auth: { baseURL, production: false, secret: "test" }, cookie: () => null };
  await databasePerRequest(
    () => database.prisma,
    () => {},
  )({
    event: {} as never,
    resolve: async () => {
      const channel = async () =>
        (await makerPage(handle, null, clock, undefined, ["en"], false, reader))?.channels?.[0];
      clock.advance(LIVE_FOR_MS);
      expect((await channel())?.live?.post).toBe(postId);
      clock.advance(1);
      expect((await channel())?.live).toBeNull();
      return new Response();
    },
  });
});

it("staff switch and creator stop hide every channel, including from the creator's public page", async () => {
  const { userId, handle } = await creator("stopped-streams"),
    name = "live_streams";
  const postId = await liveStream(db, userId, game.id);
  await liveStream(db, userId, other.id, "kick");
  await db.staffSwitch.create({ data: { name, off: true, at: now, byId: "seed-staff-owner", why: "" } });
  try {
    expect(await read(handle, null)).not.toHaveProperty("channels");
  } finally {
    await db.staffSwitch.delete({ where: { name } });
  }
  expect((await read(handle, null)).channels).toHaveLength(2);
  await stopStream(db, postId);
  for (const who of [null, userId]) expect(await read(handle, who)).not.toHaveProperty("channels");
});

it("shows only openable clips, with the studio state on your own page and no private reasons", async () => {
  const { userId, handle } = await creator("own-clips"),
    fan = await grownUp(db);
  await liveStream(db, userId, game.id);
  const draft = async () =>
    (
      await db.creatorPost.create({
        data: {
          creatorUserId: userId,
          gameId: game.id,
          kind: "clip",
          state: "draft",
          createdAt: now,
          clip: { create: { type: "video/mp4", bytes: 1000, uploads: 1, round: 1, cameAt: now } },
        },
      })
    ).id;
  const unsent = await draft();
  for (const who of [null, fan, userId]) expect(await read(handle, who)).not.toHaveProperty("fanClips");
  const waiting = await draft();
  await db.fanClipSent.create({ data: { postId: waiting, round: 1, at: now } });
  await db.creatorPost.update({ where: { id: waiting }, data: { state: "making", sentAt: now } });
  await db.creatorPost.update({ where: { id: waiting }, data: { state: "waiting" } });
  const shown = () => shownClip(db, userId, game.id);
  const locked = await shown(),
    down = await shown(),
    gone = await shown(),
    harm = await shown();
  await db.creatorPost.update({ where: { id: locked }, data: { state: "locked", lockedAt: now } });
  await db.creatorPost.update({
    where: { id: down },
    data: { state: "taken_down", why: "copied", downAt: now, downById: "staff" },
  });
  await db.creatorPost.update({ where: { id: gone }, data: { state: "deleted" } });
  await db.creatorReport.create({ data: { userId: fan, postId: harm, reason: "child", madeAt: now, changedAt: now } });
  for (const who of [null, fan]) expect(await read(handle, who)).not.toHaveProperty("fanClips");
  const up = await shownClip(db, userId, other.id);
  await db.postDay.createMany({
    data: ["2026-01-01", "2026-01-02"].map(day => ({ postId: up, day: new Date(day), watched: 5 })),
  });
  for (const who of [null, fan]) {
    const page = await read(handle, who);
    expect(page.fanClips?.clips).toEqual([
      { id: up, name: other.name, state: null, watched: 10, poster: expect.any(String) },
    ]);
  }
  const own = (await read(handle, userId)).fanClips!;
  expect(own.canPost && own.own).toBe(true);
  expect(Object.fromEntries(own.clips.map(clip => [clip.id, clip.state]))).toEqual({
    [up]: "shown",
    [unsent]: "draft",
    [waiting]: "waiting",
    [locked]: "checking",
    [down]: "taken-down",
    [harm]: "hidden",
  });
  expect(own.clips.find(clip => clip.id === locked)).toEqual({
    id: locked,
    name: game.name,
    state: "checking",
    poster: null,
  });
  for (const clip of own.clips) expect(Object.keys(clip).sort()).toEqual(["id", "name", "poster", "state"]);
  await db.fanClipsOff.create({ data: { gameId: other.id, at: now } });
  try {
    expect(await read(handle, fan)).not.toHaveProperty("fanClips");
    expect((await read(handle, userId)).fanClips?.clips.find(clip => clip.id === up)?.state).toBe("hidden");
  } finally {
    await db.fanClipsOff.delete({ where: { gameId: other.id } });
  }
});

it("leaves the page unchanged for everybody with the uploads gate shut", async () => {
  const { userId, handle } = await creator("gate-clips"),
    fan = await grownUp(db);
  const viewers = [userId, fan, null];
  const before = await Promise.all(viewers.map(who => read(handle, who, true)));
  await shownClip(db, userId, game.id);
  await liveStream(db, userId, game.id);
  for (const [index, who] of viewers.entries()) {
    expect((await read(handle, who)).fanClips?.clips).toHaveLength(1);
    expect(await read(handle, who, true)).toEqual(before[index]!);
  }
});

it("still shows people their own rows when their page can't be read, and tells everyone else that it failed", async () => {
  const { userId, handle } = await creator("unread-page"),
    fan = await grownUp(db);
  await database.prisma.$executeRawUnsafe('ALTER TABLE "PageExtra" RENAME TO "PageExtraAway"');
  try {
    expect(await read(handle, userId, false, handle)).toMatchObject({
      screen: { recent: [], count: 0 },
      you: true,
    });
    await expect(read(handle, fan, false, "somebody-else")).rejects.toThrow();
  } finally {
    await database.prisma.$executeRawUnsafe('ALTER TABLE "PageExtraAway" RENAME TO "PageExtra"');
  }
});
