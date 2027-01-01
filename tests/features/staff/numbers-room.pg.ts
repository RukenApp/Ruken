import { afterAll, beforeAll, expect, it, setDefaultTimeout } from "bun:test";
import { numbersRoom } from "../../../src/features/staff/rooms/numbers.ts";
import { systemClock } from "../../../src/lib/clock.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

// The Owner's Numbers: how many people play Ruken, join it and come back, from rows Ruken already keeps.
setDefaultTimeout(60_000);
const DAY = 86_400_000,
  NOW = Date.parse("2027-03-10T18:00:00Z");
const at = (daysAgo: number) => new Date(NOW - daysAgo * DAY);
let database: TestDatabase, db: TestDatabase["prisma"];
const read = () =>
  Promise.resolve(
    databasePerRequest(
      () => db,
      () => {},
    )({
      event: {} as never,
      resolve: async () => Response.json(await numbersRoom({ ...systemClock, epochMs: () => NOW })),
    }),
  ).then(async answer => (await answer.json()) as Awaited<ReturnType<typeof numbersRoom>>);

const person = (id: string, daysAgo: number, more: object = {}) =>
  db.user.create({ data: { id, name: id, email: id + "@example.test", createdAt: at(daysAgo), ...more } });
/** One play that lasts `minutes`, a beat every 30 seconds. */
async function play(userId: string | null, daysAgo: number, basis = "member", minutes = 1) {
  const id = crypto.randomUUID(),
    startedAt = at(daysAgo);
  await db.playSession.create({
    data: {
      id,
      gameId: "moon",
      pullId: "pull",
      passId: "a".repeat(22),
      userId,
      basis: basis as "member",
      tokenHash: "0".repeat(64),
      startedAt,
    },
  });
  await db.playBeat.createMany({
    data: Array.from({ length: minutes * 2 }, (_, n) => ({
      sessionId: id,
      receivedAt: new Date(startedAt.getTime() + (n + 1) * 30_000),
      attentive: true,
    })),
  });
}

beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
});
afterAll(async () => {
  await database?.stop();
});

it("says nothing has happened yet on an empty Ruken", async () => {
  const view = await read();
  expect(view.players).toEqual({ day: 0, week: 0, month: 0, monthBefore: 0 });
  expect(view.back).toEqual([1, 7, 30].map(days => ({ days, of: 0, came: 0 })));
  expect(view.weeks).toHaveLength(8);
  expect(view.minutes).toBeNull();
});

it("counts people who played, joined and came back, and leaves out staff, makers' own plays and strangers", async () => {
  await person("maker", 90);
  await db.$executeRaw`SET session_replication_role = replica`;
  await db.game.create({
    data: {
      id: "moon",
      slug: "moon-run",
      publicId: "moonmoonmo",
      oneLine: "A race across the moon",
      playsOn: "computer_only",
      repoFullName: "maker/moon",
      ageRating: "age_3",
      name: "Moon Run",
      makerUserId: "maker",
      state: "live",
      livePullId: "pull",
      releasedAt: at(20),
    },
  });
  await person("ana", 40);
  await person("ben", 3);
  await person("cy", 2, { waitingSince: at(2) });
  await person("gone", 1, { status: "deleted" });
  // Ana first played 40 days ago, came back the next day, after a week and after 30 days, and played today.
  for (const ago of [40, 39, 33, 10, 0.1]) await play("ana", ago, "member", 2);
  await play("ben", 3, "free_game", 4);
  await play("maker", 1, "own_game");
  await play("maker", 1, "staff");
  await play(null, 1, "free_game");
  await db.clipDay.create({
    data: { gameId: "moon", clip: "wide-" + "a".repeat(16), day: at(3), shown: 200, watched: 90, played: 20 },
  });
  const view = await read();
  expect(view.players).toEqual({ day: 1, week: 2, month: 2, monthBefore: 1 });
  expect(view.joined).toEqual({ week: 2, month: 2, monthBefore: 1, all: 4, waiting: 1 });
  expect(view.back).toEqual([
    { days: 1, of: 2, came: 1 },
    { days: 7, of: 1, came: 1 },
    { days: 30, of: 1, came: 1 },
  ]);
  // Three days somebody played in this month: 2 minutes twice for Ana, and 4 once for Ben.
  expect(view.minutes).toBe(2.7);
  expect(view.clips).toEqual({ shown: 200, watched: 90, tapped: 20 });
  expect(view.games).toEqual({ live: 1, makers: 1, out: 1 });
  expect(view.weeks.at(-1)).toMatchObject({ joined: 2, players: 2, plays: 2 });
});
