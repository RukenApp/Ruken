import { afterAll, beforeAll, expect, it } from "bun:test";
import { seed } from "../../../scripts/seed-preview.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { home, lastPlayed, library, list } from "../../../src/features/you/you.ts";
import { playtestsOf } from "../../../src/features/playtest/playtest.ts";
import { sentBy } from "../../../src/features/sends/sends.ts";
import { gameCards } from "../../../src/features/games/games.ts";
import type { PrismaClient } from "../../support/generated/prisma/client.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

let database: TestDatabase;
const handle = databasePerRequest(
  () => database.prisma,
  () => {},
);
const inside = async (work: () => Promise<void>) =>
  handle({
    event: {} as never,
    resolve: async () => {
      await work();
      return new Response();
    },
  });
const one = { userId: "seed-member-one", ageBand: "adult" } as const;
const two = { userId: "seed-member-two", ageBand: "adult" } as const;
const now = new Date("2026-12-19");
beforeAll(async () => {
  database = await startTestDatabase();
  await seed(database.prisma as unknown as PrismaClient);
}, 60000);
afterAll(async () => {
  await database?.stop();
});

it("counts only the viewer's history, including playtests, and keeps unavailable games off Continue", () =>
  inside(async () => {
    expect((await library(one, null, now)).played.map(game => game.seconds).sort()).toEqual([1200, 7200]);
    expect((await library(two, null, now)).played.find(game => game.slug === "test-soon")?.seconds).toBe(1800);
    expect((await library(one, null, new Date("2030-01-01"))).wishlist[0]?.release).toBeNull();
    const where = { id: "seed-game-orbit" };
    await database.prisma.game.update({ where, data: { state: "taken_down" } });
    try {
      expect((await library(one, null, now)).played.find(game => game.seconds === 7200)).toMatchObject({
        slug: null,
        poster: null,
      });
      expect((await gameCards(one, [where.id])).size).toBe(0);
      expect((await home(one, null)).recent.some(game => game.seconds === 7200)).toBe(false);
    } finally {
      await database.prisma.game.update({ where, data: { state: "live" } });
    }
  }));

it("offers the games they played last, newest first, and only those that can be played now", () =>
  inside(async () => {
    const played = (await library(one, null, now)).played.flatMap(({ slug }) => (slug ? [slug] : []));
    expect(played.length).toBeGreaterThan(1);
    expect((await lastPlayed(one, 9)).map(({ slug }) => slug)).toEqual(played);
    expect(await lastPlayed(one, 1)).toHaveLength(1);
    const where = { id: "seed-game-orbit" };
    await database.prisma.game.update({ where, data: { state: "taken_down" } });
    try {
      expect((await lastPlayed(one, 9)).map(({ slug }) => slug)).not.toContain("test-orbit-hop");
    } finally {
      await database.prisma.game.update({ where, data: { state: "live" } });
    }
  }));
it("groups only my sends without recipient data and applies my age to every card", () =>
  inside(async () => {
    expect(await sentBy(one)).toEqual([]);
    expect(await sentBy(two)).toContainEqual({ id: "seed-game-night", friends: 2 });
    const child = { ...two, ageBand: "under16" } as const;
    expect((await sentBy(child)).some(game => game.id === "seed-game-night")).toBe(false);
    expect((await gameCards(child, ["seed-game-night"], true)).size).toBe(0);
    expect((await list(two, "sent")).find(game => game.slug === "test-night")?.friends).toBe(2);
    expect(await list(two, "saved")).toEqual([]);
    expect(await list(one, "saved")).toHaveLength(3);
  }));

it("shows only open asks, invites and links for this viewer and age", () =>
  inside(async () => {
    expect((await playtestsOf(one, now, now)).map(row => row.invited).sort()).toEqual([false, true]);
    expect(await playtestsOf(two, now, now)).toMatchObject([{ slug: "test-soon", invited: true }]);
    expect(await playtestsOf(one, now, new Date("2030-01-01"))).toEqual([]);
    await database.prisma.playtester.create({
      data: {
        gameId: "seed-game-night",
        userId: one.userId,
        state: "in",
        via: "invite",
        decidedAt: now,
      },
    });
    // That game is out, so its playtest is over. With no day of its own it comes out when Ruken opens.
    expect(await playtestsOf(one, null, now)).toHaveLength(2);
    await database.prisma.game.update({ where: { id: "seed-game-night" }, data: { releasedAt: null } });
    expect(await playtestsOf(one, null, now)).toHaveLength(3);
    expect(await playtestsOf({ ...one, ageBand: "under18" }, null, now)).toHaveLength(2);
  }));
