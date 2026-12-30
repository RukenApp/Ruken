import { afterAll, beforeAll, expect, it, setDefaultTimeout } from "bun:test";
import { GAMES, seed } from "../../../scripts/seed-preview.ts";
import { NOTICES_MOST } from "../../../src/features/creators/limits.ts";
import { noticesOf } from "../../../src/features/creators/notices.ts";
import { tellCreator } from "../../../src/features/creators/store/notices.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import type { PrismaClient } from "../../support/generated/prisma/client.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

// What a creator was told (section 3.4 of the Slice 10a spec).
setDefaultTimeout(60_000);
const { id: gameId, slug, name } = GAMES[0],
  clock = new TestClock("2027-01-02T18:00:00Z"),
  now = () => new Date(clock.epochMs());
let database: TestDatabase, db: TestDatabase["prisma"];

async function told(userId: string) {
  let news: Awaited<ReturnType<typeof noticesOf>>;
  await databasePerRequest(
    () => db,
    () => {},
  )({
    event: {} as never,
    resolve: async () => {
      news = await noticesOf(userId, clock);
      return new Response();
    },
  });
  return news!;
}
const tell = (userId: string, what: Parameters<typeof tellCreator>[2]) =>
  db.$transaction(tx => tellCreator(tx, userId, what, now()));

beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  await seed(db as unknown as PrismaClient);
  for (const id of ["ana", "ben"])
    await db.user.create({
      data: { id, name: "Somebody", email: id + "@example.test", adultOn: new Date("2000-01-01") },
    });
});
afterAll(async () => {
  await database?.stop();
});

it("tells a creator what became of their own, the newest first, for 90 days", async () => {
  const { id: postId } = await db.creatorPost.create({
    data: {
      kind: "clip",
      state: "draft",
      creatorUserId: "ana",
      gameId,
      createdAt: now(),
      clip: { create: { type: "video/mp4", bytes: 1000 } },
    },
  });
  await tell("ana", { kind: "sent_back", why: "music", postId, gameId });
  clock.advance({ hours: 1 });
  await tell("ana", { kind: "shown", postId, gameId });
  await tell("ben", { kind: "streams_stopped" });
  // A kind that was taken out again, as an older row could have.
  await db.creatorNotice.create({ data: { userId: "ana", kind: "no_such_kind", at: now() } });

  const game = { slug, name };
  const [first, second, ...more] = await told("ana");
  expect(first).toEqual({ id: expect.any(String), kind: "shown", why: null, post: postId, game, at: now() });
  expect(second).toMatchObject({ kind: "sent_back", why: "music", post: postId, game });
  expect(more).toEqual([]);
  expect(await told("ben")).toMatchObject([{ kind: "streams_stopped", why: null, post: null, game: null }]);

  // Once it is deleted there is nothing to open. What was said of it stays.
  await db.creatorPost.update({ where: { id: postId }, data: { state: "deleted" } });
  expect((await told("ana")).map(({ kind, post }) => [kind, post])).toEqual([
    ["shown", null],
    ["sent_back", null],
  ]);
  clock.advance({ hours: 90 * 24 - 1 });
  expect((await told("ana")).map(({ kind }) => kind)).toEqual(["shown"]);
  clock.advance({ hours: 1 });
  expect(await told("ana")).toEqual([]);
});

it("holds the newest of very many", async () => {
  await db.creatorNotice.createMany({
    data: Array.from({ length: NOTICES_MOST + 5 }, (_, i) => ({
      userId: "ben",
      kind: "streams_on",
      at: new Date(clock.epochMs() - i * 1000),
    })),
  });
  const news = await told("ben");
  expect([news.length, news[0]!.at, news.at(-1)!.at]).toEqual([
    NOTICES_MOST,
    now(),
    new Date(clock.epochMs() - (NOTICES_MOST - 1) * 1000),
  ]);
});
