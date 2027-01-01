import { afterAll, beforeAll, expect, it } from "bun:test";
import { GAMES, seed } from "../../../scripts/seed-preview.ts";
import { load } from "../../../src/routes/g/[slug]/+page.server.ts";
import type { FeedPage } from "../../../src/features/feed/feed.ts";
import { gamePage } from "../../../src/features/games/games.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { createOffLooker } from "../../../src/lib/server/looker.ts";
import type { PrismaClient } from "../../support/generated/prisma/client.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

let database: TestDatabase;
const handle = databasePerRequest(
  () => database.prisma,
  () => {},
);
const request = (work: () => Promise<void>) =>
  handle({
    event: {} as never,
    resolve: async () => {
      await work();
      return new Response();
    },
  });
beforeAll(async () => {
  database = await startTestDatabase();
  await seed(database.prisma as unknown as PrismaClient);
}, 60000);
afterAll(async () => {
  await database?.stop();
});

const { slug, id, oneLine } = GAMES[0];
const viewer = {
  userId: "seed-member-two",
  sessionId: "test",
  name: "Player",
  handle: null,
  ageBand: "under16",
  ageVerified: false,
  isMember: false,
  isStaff: false,
} as const;

it("filters the feed behind a shared game for under-16 viewers even without analytics consent", async () => {
  await request(async () => {
    const older = GAMES[1];
    const game = await gamePage(slug, viewer);
    async function behind(ageBand: "under16" | "under18") {
      const { first } = (await load({
        url: new URL("https://ruken.test/g/" + slug),
        request: new Request("https://ruken.test/g/" + slug),
        params: { slug },
        parent: async () => ({ game }),
        untrack: <T>(read: () => T) => read(),
        locals: {
          viewer: { ...viewer, ageBand },
          consent: { analytics: false },
          root: {
            auth: { production: false },
            runInBackground: () => {},
            privateFeed: () => null,
            looker: createOffLooker(),
          },
        },
      } as never)) as { first: FeedPage };
      return first.clips.map(clip => clip.slug);
    }
    await database.prisma.game.update({ where: { id: older.id }, data: { ageRating: "age_16" } });
    try {
      expect(await behind("under18")).toContain(older.slug);
      const clips = await behind("under16");
      expect(clips[0]).toBe(slug);
      expect(clips).not.toContain(older.slug);
    } finally {
      await database.prisma.game.update({ where: { id: older.id }, data: { ageRating: "age_7" } });
    }
  });
});

it("discloses only eligible live and removed games, even in More from", async () => {
  await request(async () => {
    const db = database.prisma;
    expect(await gamePage("missing", null)).toEqual({ state: "missing" });
    const first = await gamePage(slug, null);
    if (first.state !== "ready") throw new Error("Missing game");
    expect(first.more.map(row => row.slug)).not.toContain("test-night");
    expect(first.media.map(row => row.kind)).toEqual(["video", "video", "picture", "picture", "picture"]);
    expect(first.updates[0]?.title).toBe("A faster fall");
    expect(first.week).toBeNull();
    for (const state of ["draft", "waiting", "sent_back", "thrown_away", "taken_off", "taken_down"] as const) {
      await db.game.update({ where: { id }, data: { state, livePullId: null } });
      const result = await gamePage(slug, null);
      if (state === "taken_off" || state === "taken_down")
        expect(result).toMatchObject({ state: "gone", removed: state === "taken_down" });
      else expect(result).toEqual({ state: "missing" });
    }
    await db.game.update({ where: { id }, data: { state: "live", livePullId: GAMES[0].pullId, ageRating: "age_16" } });
    expect(await gamePage(slug, viewer)).toEqual({ state: "missing" });
    expect((await gamePage(slug, { ...viewer, ageBand: "under18" })).state).toBe("ready");
  });
});

it("keeps a handed-off game, replaces its maker and never sends secret achievement words before earning", async () => {
  await request(async () => {
    const db = database.prisma;
    const makerUserId = "ruken-custodian";
    await db.user.update({ where: { id: makerUserId }, data: { name: "Custodian" } });
    await db.game.update({
      where: { id },
      data: {
        makerUserId,
        state: "live",
        livePullId: GAMES[0].pullId,
        ageRating: "age_7",
        about: null,
        showsPlayerCount: true,
      },
    });
    const award = await db.gameAchievement.update({
      where: { gameId_code: { gameId: id, code: "first" } },
      data: { hidden: true },
    });
    const before = await gamePage(slug, viewer);
    expect(before).toMatchObject({ state: "ready", maker: "Ruken", about: oneLine, week: "Fewer than 10" });
    expect(JSON.stringify(before)).not.toContain(award.title);
    await db.playerAchievement.create({
      data: { userId: viewer.userId, achievementId: award.id, earnedAt: award.createdAt },
    });
    const after = await gamePage(slug, viewer);
    if (after.state !== "ready") throw new Error("Missing game");
    expect(after.achievements[0]).toMatchObject({ title: award.title, earned: true, percent: null });
  });
});

it("shows a retired achievement, marked, only to the people who earned it", async () => {
  await request(async () => {
    const db = database.prisma;
    const award = await db.gameAchievement.update({
      where: { gameId_code: { gameId: id, code: "ten" } },
      data: { retired: true },
    });
    const { userId } = await db.playerAchievement.create({
      data: { userId: "seed-member-three", achievementId: award.id },
    });
    const shown = async (who: string | null) => {
      const game = await gamePage(slug, who === null ? null : { ...viewer, userId: who });
      if (game.state !== "ready") throw new Error("Missing game");
      return game.achievements.filter(row => row.title === award.title);
    };
    expect(await shown(null)).toEqual([]);
    expect(await shown(viewer.userId)).toEqual([]);
    expect(await shown(userId)).toMatchObject([{ earned: true, retired: true }]);
  });
});

it("shows the maker's picture only when their page is listed and they are an adult, and the line only beside a longer About", async () => {
  await request(async () => {
    const db = database.prisma;
    const read = async () => {
      const game = await gamePage(slug, null);
      if (game.state !== "ready") throw new Error("Missing game");
      return game;
    };
    const { makerUserId: userId, about } = await db.game.findUniqueOrThrow({
      where: { id },
      select: { makerUserId: true, about: true },
    });
    const page = await db.makerPage.findUniqueOrThrow({ where: { userId }, select: { photoKey: true, listed: true } });
    const { adultOn } = await db.user.findUniqueOrThrow({ where: { id: userId }, select: { adultOn: true } });
    try {
      await db.makerPage.update({ where: { userId }, data: { photoKey: "faces/sample.webp", listed: true } });
      await db.user.update({ where: { id: userId }, data: { adultOn: new Date("2000-01-01") } });
      expect((await read()).makerPhoto).toBe("/media/faces/sample.webp");
      await db.makerPage.update({ where: { userId }, data: { listed: false } });
      expect((await read()).makerPhoto).toBeNull();
      await db.makerPage.update({ where: { userId }, data: { listed: true } });
      await db.user.update({ where: { id: userId }, data: { status: "pending_deletion" } });
      expect((await read()).makerPhoto).toBeNull();
      await db.user.update({ where: { id: userId }, data: { status: "active", adultOn: new Date("2100-01-01") } });
      expect((await read()).makerPhoto).toBeNull();
      await db.game.update({ where: { id }, data: { about: "Something longer." } });
      expect((await read()).line).toBe(oneLine);
      await db.game.update({ where: { id }, data: { about: null } });
      expect((await read()).line).toBeNull();
    } finally {
      await db.game.update({ where: { id }, data: { about } });
      await db.makerPage.update({ where: { userId }, data: page });
      await db.user.update({ where: { id: userId }, data: { adultOn, status: "active" } });
    }
  });
});

it("says why a game has its age, in its maker's words too, and what else its maker said of it", async () => {
  await request(async () => {
    const read = async () => {
      const game = await gamePage(GAMES[2].slug, null);
      if (game.state !== "ready") throw new Error(game.state);
      return game;
    };
    const where = { id: GAMES[2].id };
    await database.prisma.game.update({
      where,
      data: {
        contentAnswers: { fighting: "cartoon", scary: "none", language: "mild", rightAway: true },
        contentNote: "Two words a pirate would say.",
        goodToKnow: ["flashing_lights"],
      },
    });
    expect(await read()).toMatchObject({
      why: ["Fighting", "Rude words", "Two words a pirate would say."],
      also: ["Flashing lights"],
    });
    await database.prisma.game.update({ where, data: { contentAnswers: {}, contentNote: null, goodToKnow: [] } });
    expect(await read()).toMatchObject({ why: [], also: [] });
  });
});
