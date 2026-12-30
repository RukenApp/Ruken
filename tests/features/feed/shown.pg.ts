// Home's two reads on a real database: `shown` keeps the feed's rules for a visitor, and `glanceOf` what the feed lacks.
import { afterAll, beforeAll, expect, it } from "bun:test";
import { GAMES, seed } from "../../../scripts/seed-preview.ts";
import { feedOf } from "../../../src/features/feed/feed.ts";
import { glanceOf } from "../../../src/features/games/games.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import type { PrismaClient } from "../../support/generated/prisma/client.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

let database: TestDatabase;
const handle = databasePerRequest(
  () => database.prisma,
  () => {},
);
async function request<T>(work: () => Promise<T>): Promise<T> {
  let answer!: T;
  await handle({
    event: {} as never,
    resolve: async () => {
      answer = await work();
      return new Response();
    },
  });
  return answer;
}
beforeAll(async () => {
  database = await startTestDatabase();
  await seed(database.prisma as unknown as PrismaClient);
}, 60_000);
afterAll(async () => {
  await database?.stop();
});

const [orbit, moss] = GAMES;
const DAY = 86_400_000;
let ranked = 0;
const root = {
  auth: { production: false },
  feedPublic: "",
  privateFeed: () => {
    ranked++;
    return null;
  },
};
const shown = (...slugs: string[]) => request(() => feedOf(root as never).shown(slugs));
const names = async (...slugs: string[]) => (await shown(...slugs)).map(game => game.slug);
const both = () => names(orbit.slug, moss.slug);

it("answers live games in the order asked for, and never asks the private ranker", async () => {
  expect(await names(moss.slug, "no-such-game", orbit.slug)).toEqual([moss.slug, orbit.slug]);
  expect(await both()).toEqual([orbit.slug, moss.slug]);
  expect(ranked).toBe(0);
});

it("leaves out a game rated 18+", async () => {
  const night = await database.prisma.game.findUniqueOrThrow({ where: { slug: "test-night" } });
  expect([night.state, night.ageRating]).toEqual(["live", "age_18"]);
  expect(await names("test-night", moss.slug)).toEqual([moss.slug]);
});

it("leaves out a game that isn't out yet, was taken down, or has no clip ready", async () => {
  const db = database.prisma,
    where = { id: orbit.id };
  const { releasedAt } = await db.game.findUniqueOrThrow({ where });
  await db.game.update({ where, data: { releasedAt: new Date(Date.now() + DAY) } });
  expect(await both()).toEqual([moss.slug]);
  await db.game.update({ where, data: { releasedAt, state: "taken_down", livePullId: null } });
  expect(await both()).toEqual([moss.slug]);
  await db.game.update({ where, data: { state: "live", livePullId: orbit.pullId } });
  expect(await both()).toEqual([orbit.slug, moss.slug]);

  const clips = await db.gameClip.findMany({ where: { gameId: orbit.id } });
  await db.gameClip.updateMany({ where: { gameId: orbit.id }, data: { ladder: [], encodedAt: null } });
  expect(await both()).toEqual([moss.slug]);
  for (const { id, ladder, encodedAt } of clips)
    await db.gameClip.update({ where: { id }, data: { ladder, encodedAt } });
  expect(await both()).toEqual([orbit.slug, moss.slug]);
});

it("leaves out a paused or banned maker's game until the pause ends or is lifted", async () => {
  const db = database.prisma,
    now = Date.now();
  const hold = {
    userId: orbit.makerUserId,
    reason: "scam",
    fromAt: new Date(now - 2 * DAY),
    madeById: "seed-staff-one",
  } as const;
  for (const [running, over] of [
    [{ kind: "days", until: new Date(now + DAY) }, { until: new Date(now - DAY) }],
    [{ kind: "for_good", until: null }, { liftedAt: new Date(now) }],
  ] as const) {
    const { id } = await db.accountHold.create({ data: { ...hold, ...running } });
    // The account still says active: only the hold says it is paused.
    expect((await db.user.findUniqueOrThrow({ where: { id: orbit.makerUserId } })).status).toBe("active");
    expect(await both()).toEqual([moss.slug]);
    await db.accountHold.update({ where: { id }, data: over });
    expect(await both()).toEqual([orbit.slug, moss.slug]);
  }
});

it("leaves out a maker who is deleting their account", async () => {
  const db = database.prisma,
    where = { id: moss.makerUserId };
  await db.user.update({ where, data: { status: "pending_deletion" } });
  expect(await both()).toEqual([orbit.slug]);
  await db.user.update({ where, data: { status: "active" } });
});

it("gives a maker's photo only while they are grown up and it is still on their page", async () => {
  const db = database.prisma,
    userId = orbit.makerUserId;
  const photo = async () => (await shown(orbit.slug))[0]!.maker!.photo;
  const { adultOn } = await db.user.findUniqueOrThrow({ where: { id: userId } });
  const { photoKey } = await db.makerPage.findUniqueOrThrow({ where: { userId } });
  expect(await photo()).toBe("/media/" + photoKey);
  await db.user.update({ where: { id: userId }, data: { adultOn: new Date(Date.now() + 400 * DAY) } });
  expect(await photo()).toBeNull();
  await db.user.update({ where: { id: userId }, data: { adultOn } });
  // Locking a photo for child safety takes it off the page.
  await db.makerPage.update({ where: { userId }, data: { photoKey: null } });
  expect(await photo()).toBeNull();
  await db.makerPage.update({ where: { userId }, data: { photoKey } });
});

it("says what a live game plays with and gives its first three pictures in order", async () => {
  const glance = (await request(() => glanceOf(orbit.slug)))!;
  expect(glance.controls).toContain("gamepad");
  expect(glance.pictures.map(({ src }) => src)).toEqual(
    [0, 1, 2].map(at => `/media/pictures/${orbit.publicId}/5eed00000000000${at}.jpg`),
  );
  expect(glance.pictures[0]!.alt).toBe("A flying saucer catches a star on the right of the screen.");
  expect(await request(() => glanceOf("no-such-game"))).toBeNull();
  await database.prisma.game.update({ where: { id: orbit.id }, data: { state: "taken_off", livePullId: null } });
  expect(await request(() => glanceOf(orbit.slug))).toBeNull();
});
