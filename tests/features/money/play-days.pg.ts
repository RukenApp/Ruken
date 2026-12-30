import { afterAll, beforeAll, beforeEach, expect, it } from "bun:test";
import pg from "pg";
import { rollUpPlay } from "../../../src/features/money/store/play-days.ts";
import { asRequest, booksIn, moneyDay, stoppingAt, takingsSaying } from "../../support/books.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

// Chicago is 6 hours behind UTC until 14 March 2027 and from 7 November on, and 5 in between.

let database: TestDatabase, db: TestDatabase["prisma"], books: ReturnType<typeof booksIn>;
beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  books = booksIn(db);
}, 60_000);
afterAll(async () => {
  await database?.stop();
});
beforeEach(async () => {
  await books.clear();
});

const addUp = (now: string, on = db, hasTime = () => true) =>
  asRequest(on, () => rollUpPlay({ ...moneyDay(takingsSaying(), new Date(now)), hasTime }));
const did = (counted: object) => ({ posted: 0, waiting: 0, odd: [], failed: 0, left: 0, ...counted });
const game = async () => books.game(await books.person());
/** What someone played, by day, in seconds. */
const playOf = async (userId: string) =>
  Object.fromEntries(
    (await db.playDay.findMany({ where: { userId } })).map(({ day, seconds }) => [
      day.toISOString().slice(0, 10),
      seconds,
    ]),
  );

it("counts two tabs once, nothing while someone looks away, 45 seconds at most for a gap, and three hours a day for each game", async () => {
  await books.charge("2027-03-05T12:00:00Z");
  const [tabs, gaps, long] = [await books.person(), await books.person(), await books.person()],
    one = await game(),
    other = await game();
  // An hour each, with half an hour of both.
  await books.plays(tabs, one, "2027-03-05T15:00:00Z", 3600);
  await books.plays(tabs, one, "2027-03-05T15:30:00Z", 3600);
  // 10 minutes of silence, a beat from someone who looks away, then 30 seconds.
  await books.plays(gaps, one, "2027-03-05T15:00:00Z", [
    [600, true],
    [640, false],
    [670, true],
  ]);
  for (const [id, at] of [
    [one, "2027-03-05T15:00:00Z"],
    [other, "2027-03-05T20:00:00Z"],
  ] as const)
    await books.plays(long, id, at, 5 * 3600);
  expect(await addUp("2027-03-06T09:17:00Z")).toEqual(did({ posted: 1 }));
  expect([await playOf(tabs), await playOf(gaps)]).toEqual([{ "2027-03-05": 5400 }, { "2027-03-05": 75 }]);
  expect(
    (await db.playDay.findMany({ where: { userId: long } })).map(({ gameId, seconds }) => [gameId, seconds]).sort(),
  ).toEqual(
    [
      [one, 10_800],
      [other, 10_800],
    ].sort(),
  );
});

it("counts a moment once for a member with several games open at once, so nobody has more hours than there were", async () => {
  await books.charge("2027-03-05T12:00:00Z");
  const [same, some, alone] = [await books.person(), await books.person(), await books.person()],
    games = [await game(), await game(), await game(), await game()].sort();
  for (const id of games) await books.plays(same, id, "2027-03-05T15:00:00Z", 3600);
  // The second begins 10 seconds after the first and goes on half an hour longer.
  await books.plays(some, games[1]!, "2027-03-05T15:00:00Z", 3600);
  await books.plays(some, games[0]!, "2027-03-05T15:00:10Z", 5400);
  await books.plays(alone, games[3]!, "2027-03-05T15:00:00Z", 3600);
  await addUp("2027-03-06T09:17:00Z");
  const of = async (userId: string) =>
    Object.fromEntries(
      (await db.playDay.findMany({ where: { userId } })).map(({ gameId, seconds }) => [gameId, seconds]),
    );
  expect(await of(same)).toEqual({ [games[0]!]: 3600 });
  // Of each 30 seconds that both are open, the first one's beat comes 10 seconds earlier and so has 20 of them.
  expect(await of(some)).toEqual({ [games[1]!]: 30 + 119 * 20, [games[0]!]: 120 * 10 + 60 * 30 });
  expect(await of(alone)).toEqual({ [games[3]!]: 3600 });
});

it("cuts a play at midnight in Chicago, also on days of 23 and 25 hours", async () => {
  for (const [paid, at, first, second, now] of [
    ["2027-03-05T12:00:00Z", "2027-03-06T05:55:00Z", "2027-03-05", "2027-03-06", "2027-03-07T09:17:00Z"],
    ["2027-03-14T12:00:00Z", "2027-03-15T04:55:00Z", "2027-03-14", "2027-03-15", "2027-03-16T09:17:00Z"],
    ["2027-11-07T12:00:00Z", "2027-11-08T05:55:00Z", "2027-11-07", "2027-11-08", "2027-11-09T09:17:00Z"],
  ] as const) {
    await books.clear();
    await books.charge(paid);
    const member = await books.person();
    await books.plays(member, await game(), at, 900);
    expect(await addUp(now)).toEqual(did({ posted: 2 }));
    expect(await playOf(member)).toEqual({ [first]: 300, [second]: 600 });
  }
});

it("counts members' play and nobody else's", async () => {
  await books.charge("2027-03-05T12:00:00Z");
  const id = await game(),
    at = "2027-03-05T15:00:00Z";
  const joined = { job: "help" as const, addedAt: new Date("2027-01-01"), addedById: "owner" };
  const [role, staff, left] = [await books.person(), await books.person(), await books.person()];
  await db.staffAssignment.create({ data: { userId: role, role: "finance" } });
  await db.staffMember.create({ data: { userId: staff, ...joined } });
  await db.staffMember.create({
    data: { userId: left, ...joined, endedAt: new Date("2027-03-01"), endedWhy: "moved on" },
  });
  for (const person of [role, staff, left]) await books.plays(person, id, at, 600);
  for (const basis of ["staff", "own_game", "playtest", "free_game"] as const)
    await books.plays(await books.person(), id, at, 600, basis);
  await addUp("2027-03-06T09:17:00Z");
  expect((await db.playDay.findMany()).map(({ userId, seconds }) => [userId, seconds])).toEqual([[left, 600]]);
});

it("starts on the day of the first payment, and waits until a day is over", async () => {
  const member = await books.person(),
    id = await game();
  for (const day of ["04", "05", "06"]) await books.plays(member, id, `2027-03-${day}T15:00:00Z`, 600);
  expect(await addUp("2027-03-06T18:00:00Z")).toEqual(did({}));
  await books.charge("2027-03-05T12:00:00Z");
  expect(await addUp("2027-03-06T18:00:00Z")).toEqual(did({ posted: 1 }));
  expect(await playOf(member)).toEqual({ "2027-03-05": 600 });
});

it("catches up 40 days a run, oldest first, once each, also when two jobs run at once", async () => {
  await books.charge("2027-03-05T12:00:00Z");
  const member = await books.person(),
    id = await game();
  // 5 March to 29 April is 56 days.
  for (const at of ["2027-03-05T15:00:00Z", "2027-04-29T15:00:00Z"]) await books.plays(member, id, at, 600);
  const now = "2027-04-30T09:17:00Z";
  expect(await addUp(now)).toEqual(did({ posted: 40, left: 16 }));
  expect(await db.playDayRun.aggregate({ _count: true, _max: { day: true } })).toEqual({
    _count: 40,
    _max: { day: new Date("2027-04-13") },
  });
  expect(await addUp(now, db, () => false)).toEqual(did({ left: 16 }));
  const both = await Promise.all([addUp(now), addUp(now)]);
  expect(both.map(({ left }) => left)).toEqual([0, 0]);
  expect([both.reduce((all, { posted }) => all + posted, 0), await db.playDayRun.count()]).toEqual([16, 56]);
  expect(await addUp(now)).toEqual(did({}));
  expect(await playOf(member)).toEqual({ "2027-03-05": 600, "2027-04-29": 600 });
});

it("adds no day to a month that has closed", async () => {
  await books.charge("2027-03-05T12:00:00Z");
  await books.close("2027-03");
  expect(await addUp("2027-04-03T09:17:00Z")).toEqual(did({ posted: 2 }));
  expect(await db.playDayRun.count({ where: { day: { lt: new Date("2027-04-01") } } })).toBe(0);
});

it("adds up one day of a full table by its indexes, in under 2 seconds", async () => {
  await books.charge("2027-03-05T12:00:00Z");
  // 200 days of 500 plays, each of 5 minutes, by 2,000 people on 500 games: 100,000 plays and a million beats. Triggers step aside while they go in.
  await db.$transaction(
    async tx => {
      await tx.$executeRaw`SET LOCAL session_replication_role = replica`;
      await tx.$executeRaw`INSERT INTO "User" ("id", "name", "email", "updatedAt") SELECT 'many-' || n, 'Many', 'many-' || n || '@test.ruken.invalid', now() FROM generate_series(1, 2000) n`;
      await tx.$executeRaw`INSERT INTO "Game" ("id", "publicId", "slug", "makerUserId", "name", "updatedAt")
      SELECT 'many-' || n, 'many' || translate(lpad(n::text, 6, '0'), '0123456789', 'abcdefghij'), 'many-' || n, 'many-1', 'A game', now() FROM generate_series(1, 500) n`;
      await tx.$executeRaw`INSERT INTO "PlaySession" ("id", "gameId", "pullId", "passId", "userId", "basis", "tokenHash", "startedAt")
      SELECT 'many-' || n, 'many-' || n % 500 + 1, 'pull', 'pass', 'many-' || n % 2000 + 1, 'member', repeat('a', 64),
        '2027-03-05T12:00:00Z'::timestamptz - n / 500 * interval '1 day' + n % 500 * interval '1 minute' FROM generate_series(0, 99999) n`;
      await tx.$executeRaw`INSERT INTO "PlayBeat" ("sessionId", "receivedAt", "attentive")
      SELECT s."id", s."startedAt" + b * interval '30 seconds', true FROM "PlaySession" s CROSS JOIN generate_series(1, 10) b`;
    },
    { timeout: 60_000 },
  );
  await db.$executeRaw`ANALYZE "Game", "PlaySession", "PlayBeat"`;

  const { PrismaClient } = await import("../../support/generated/prisma/client.ts"),
    { PrismaPg } = await import("@prisma/adapter-pg");
  const logged = new PrismaClient({
    adapter: new PrismaPg({ connectionString: database.url }),
    log: [{ emit: "event", level: "query" }],
  });
  const seen: { query: string; params: string }[] = [];
  logged.$on("query", event => {
    seen.push(event);
  });
  try {
    const began = performance.now();
    expect(await addUp("2027-03-06T09:17:00Z", logged as unknown as typeof db)).toEqual(did({ posted: 1 }));
    expect(performance.now() - began).toBeLessThan(2000);
  } finally {
    await logged.$disconnect();
  }
  expect(await db.playDay.aggregate({ _count: true, _sum: { seconds: true } })).toEqual({
    _count: 500,
    _sum: { seconds: 150_000 },
  });

  // The beats are read once, before the ledger is locked.
  const reads = seen.flatMap(({ query }, at) => (query.includes('"PlayBeat"') ? [at] : [])),
    lock = seen.findIndex(({ query }) => query.includes("pg_advisory_xact_lock"));
  expect([reads.length, reads[0]! < lock]).toEqual([1, true]);
  const client = new pg.Client({ connectionString: database.url });
  await client.connect();
  try {
    const { query, params } = seen[reads[0]!]!,
      { rows } = await client.query("EXPLAIN (FORMAT JSON) " + query, JSON.parse(params));
    const plan = JSON.stringify(rows[0]["QUERY PLAN"]);
    for (const index of ["PlaySession_gameId_startedAt_idx", "PlayBeat_sessionId_receivedAt_idx"])
      expect(plan).toContain(index);
    expect(plan).not.toMatch(/"Node Type":"Seq Scan"[^{}]*"Relation Name":"Play(?:Session|Beat)"/);
  } finally {
    await client.end();
  }
}, 90_000);

it("keeps all of a day or none of it", async () => {
  await books.charge("2027-03-05T12:00:00Z");
  const member = await books.person();
  await books.plays(member, await game(), "2027-03-05T15:00:00Z", 600);
  for (const n of [1, 2]) {
    await expect(addUp("2027-03-06T09:17:00Z", stoppingAt(db, n))).rejects.toThrow("stopped");
    expect([await db.playDay.count(), await db.playDayRun.count()]).toEqual([0, 0]);
  }
  await addUp("2027-03-06T09:17:00Z");
  expect(await playOf(member)).toEqual({ "2027-03-05": 600 });
});
