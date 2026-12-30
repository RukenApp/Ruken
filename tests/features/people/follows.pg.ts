import { afterAll, beforeAll, expect, it } from "bun:test";
import { seed } from "../../../scripts/seed-preview.ts";
import { followCursor, followsPage, makerPage } from "../../../src/features/profiles/profiles.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import type { PrismaClient } from "../../support/generated/prisma/client.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

let database: TestDatabase;
const run = databasePerRequest(
  () => database.prisma,
  () => {},
);
const clock = new TestClock("2026-12-20T12:00:00Z");
const one = { userId: "seed-member-one", ageBand: "adult" } as const;
const two = { ...one, userId: "seed-member-two" };
const teen = { userId: "seed-member-three", ageBand: "under18" } as const;
const photoKey = "photos/0123456789abcdef.jpg";
beforeAll(async () => {
  database = await startTestDatabase();
  await seed(database.prisma as unknown as PrismaClient);
  await database.prisma.makerPage.update({ where: { userId: one.userId }, data: { photoKey } });
  await database.prisma.makerPage.update({
    where: { userId: teen.userId },
    data: { photoKey: "photos/fedcba9876543210.jpg" },
  });
}, 60000);
afterAll(async () => {
  await database?.stop();
});

it("pages tied dates once, filters literally and leaves counts alone", async () => {
  await run({
    event: {} as never,
    resolve: async () => {
      const handle = "test-player-two";
      const first = await followsPage(handle, null, "followers", "", null, clock);
      expect(first?.people).toHaveLength(20);
      expect(first?.people.every(p => p.following === null)).toBe(true);
      const after = followCursor(first!.next!);
      expect(after).not.toBeNull();
      const last = await followsPage(handle, null, "followers", "", after, clock);
      expect(last?.next).toBeNull();
      expect(new Set([...first!.people, ...last!.people].map(p => p.handle)).size).toBe(25);
      const find = async (q: string) => (await followsPage(handle, one, "followers", q, null, clock))!.people;
      expect(await find("  TEST   FAN 22 ")).toHaveLength(1);
      expect(await find("SEED-fan-22")).toHaveLength(1);
      for (const q of ["%", "_", "\\", "test fan _", "fan", "seed-fan-0"]) expect(await find(q)).toEqual([]);
      expect((await find("seed-fan-2"))[0]?.following).toBe(false);
      const counts = (await makerPage(handle, one, clock))?.counts;
      expect(counts?.followers).toBe(25);
      expect((await makerPage(handle, null, clock))?.counts).toMatchObject({
        followers: counts!.followers,
        following: counts!.following,
      });
      return new Response();
    },
  });
});

it("keeps teen lists friends-only and hides their photo even from a friend", async () => {
  await run({
    event: {} as never,
    resolve: async () => {
      for (const tab of ["followers", "following"] as const) {
        for (const viewer of [null, one, teen, two]) {
          const page = await followsPage("test-player-three", viewer, tab, "", null, clock);
          expect(!!page).toBe(viewer === teen || viewer === two);
        }
        const rows = (await followsPage("test-player-two", two, tab, "test player", null, clock))!.people;
        expect(rows.find(p => p.handle === "test-player-three")).toMatchObject({ following: true, photo: null });
        expect(rows.find(p => p.handle === "test-player-one")).toMatchObject({
          following: true,
          photo: "/media/" + photoKey,
        });
      }
      const db = database.prisma;
      await db.makerPage.upsert({
        where: { userId: "ruken-custodian" },
        update: { listed: true },
        create: { userId: "ruken-custodian", handle: "keeper", name: "Keeper", listed: true },
      });
      await db.makerFollow.createMany({
        data: ["ruken-custodian", "seed-member-four"].map(followerId => ({
          followerId,
          makerId: teen.userId,
          followedAt: new Date(clock.epochMs()),
        })),
      });
      expect(
        (await followsPage("test-player-three", teen, "followers", "", null, clock))?.people.map(p => p.handle),
      ).toEqual(["test-player-two"]);
      return new Response();
    },
  });
});
