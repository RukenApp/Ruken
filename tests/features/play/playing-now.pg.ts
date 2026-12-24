import { afterAll, beforeAll, expect, it } from "bun:test";
import { PrismaPg } from "@prisma/adapter-pg";
import pg from "pg";
import { createPulse } from "../../../src/features/play/playing-now.ts";
import type { PlayBasis } from "../../../src/features/play/play.ts";
import type { PrismaClient } from "../../../src/lib/server/db.ts";
import { PUT } from "../../../src/routes/api/make/[game]/playing-now/+server.ts";
import { asRequest } from "../../support/books.ts";
import { PrismaClient as Client } from "../../support/generated/prisma/client.ts";
import { TestClock } from "../../support/test-clock.ts";
import { createUser } from "../accounts/create-user.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

let database: TestDatabase, db: PrismaClient;
beforeAll(async () => { database = await startTestDatabase(); db = database.prisma; }, 60_000);
afterAll(async () => { await database?.stop(); });

const inside = <T>(work: () => Promise<T>, client = db) => asRequest(client, work);

let made = 0;
/** A game and its maker, with the switch on unless it says otherwise. */
async function newGame(on = true) {
  const makerUserId = await createUser(db), code = String.fromCharCode(97 + made / 26, 97 + made % 26), slug = "pulse-" + code;
  made++;
  const { id } = await db.game.create({ data: { publicId: "pulsegam" + code, slug, makerUserId, name: "Pulse " + code } });
  if (on) await db.gamePulse.create({ data: { gameId: id, at: new Date("2030-01-01T00:00:00Z") } });
  return { id, slug, makerUserId };
}
async function people(count: number) {
  const ids = Array.from({ length: count }, () => crypto.randomUUID());
  await db.user.createMany({ data: ids.map(id => ({ id, name: "Player", email: id + "@test.ruken.invalid" })) });
  return ids;
}
/** One play with its beats, each on 1 January 2030. Its files and its pass aren't looked at here, so the database doesn't ask for them. */
async function play(gameId: string, userId: string | null, beats: string[], { basis = "member" as PlayBasis, attentive = true, began = "2030-01-01T11:50:00Z" } = {}) {
  const id = crypto.randomUUID();
  await db.$transaction([
    db.$executeRaw`SET LOCAL session_replication_role = replica`,
    db.$executeRaw`INSERT INTO "PlaySession" ("id", "gameId", "pullId", "passId", "userId", "basis", "tokenHash", "startedAt")
      VALUES (${id}, ${gameId}, 'pull', 'pass', ${userId}, ${basis}::"PlayBasis", repeat('a', 64), ${new Date(began)})`,
    ...beats.map(at => db.$executeRaw`INSERT INTO "PlayBeat" ("sessionId", "receivedAt", "attentive") VALUES (${id}, ${new Date(`2030-01-01T${at}Z`)}, ${attentive})`),
  ]);
}
const playing = async (gameId: string, count: number) => { for (const id of await people(count)) await play(gameId, id, ["11:59:00"]); };
/** What one server answers at a time, for everyone and for the maker. A new one each time, so it knows nothing yet. */
const ask = (gameId: string, at = "12:03:20", client = db) => inside(async () => {
  const pulse = createPulse({ clock: new TestClock(`2030-01-01T${at}Z`) });
  return [(await pulse.playingNow([gameId])).get(gameId) ?? null, await pulse.makersPulse(gameId)] as const;
}, client);

it("shows nothing at 9 people, 10 at 10 and at 19, and 20 at 20", async () => {
  const { id } = await newGame();
  expect(await ask(id)).toEqual([null, "few"]);
  for (const [more, shows] of [[9, [null, "few"]], [1, [10, 10]], [9, [10, 10]], [1, [20, 20]]] as const) {
    await playing(id, more);
    expect(await ask(id)).toEqual(shows);
  }
});

it("counts a person once, and only someone who is there and plays as a member or for free", async () => {
  const { id, makerUserId } = await newGame(), [tabs, free, long, ...others] = await people(16);
  await playing(id, 6);
  // Someone with two pages open, a free play, and a page that has been open for nearly a day: nine with the six above.
  for (const attentive of [true, true, false]) await play(id, tabs!, ["11:58:00"], { attentive });
  await play(id, free!, ["11:58:30"], { basis: "free_game" });
  await play(id, long!, ["11:59:50"], { began: "2029-12-31T12:10:00Z" });
  // None of these is one more.
  await play(id, makerUserId, ["11:59:00"], { basis: "own_game" });
  await play(id, others[0]!, ["11:59:00"], { basis: "staff" });
  await play(id, others[1]!, ["11:59:00"], { basis: "playtest" });
  await play(id, others[2]!, ["11:58:00", "11:59:00"], { attentive: false });
  await play(id, others[3]!, ["11:56:50"]);
  await play(id, others[4]!, ["11:59:51"]);
  await play(id, others[5]!, []);
  await play(id, null, ["11:59:00"], { basis: "free_game" });
  await play((await newGame()).id, others[6]!, ["11:59:00"]);
  expect(await ask(id)).toEqual([null, "few"]);
  // Someone who was there and then looked away is.
  const back = others[7]!;
  await play(id, back, ["11:57:00"]);
  await play(id, back, ["11:59:00"], { attentive: false });
  expect(await ask(id)).toEqual([10, 10]);
});

it("gives one answer from every server until the next mark, whoever comes or goes meanwhile", async () => {
  const { id } = await newGame();
  await playing(id, 19);
  expect(await ask(id, "12:00:00")).toEqual([10, 10]);
  // More people come after the last beat that counts, in the ten seconds before the mark and after it.
  for (const person of await people(15)) await play(id, person, ["11:59:55", "12:00:25", "12:04:40"]);
  for (const at of ["12:00:01", "12:02:30", "12:04:59"]) expect(await ask(id, at), at).toEqual([10, 10]);
  // At the next mark the first 19 have gone.
  expect(await ask(id, "12:05:00")).toEqual([10, 10]);
  for (const person of await people(5)) await play(id, person, ["12:04:00"]);
  expect(await ask(id, "12:09:59")).toEqual([20, 20]);
});

it("says nothing of a game that is off, and a maker's press shows at once on the server that took it", async () => {
  const { id } = await newGame(false), other = await newGame();
  for (const game of [id, other.id]) await playing(game, 12);
  expect(await ask(id)).toEqual([null, "off"]);
  await inside(async () => {
    const pulse = createPulse({ clock: new TestClock("2030-01-01T12:03:20Z") }), both = () => pulse.playingNow([id, other.id]);
    expect(await both()).toEqual(new Map([[other.id, 10]]));
    await pulse.setPlayingNow(id, true);
    expect(await both()).toEqual(new Map([[id, 10], [other.id, 10]]));
    await pulse.setPlayingNow(id, false);
    expect(await both()).toEqual(new Map([[other.id, 10]]));
  });
});

it("PUT turns it on and off for the maker's own game, and twice is the same as once", async () => {
  const { id, slug, makerUserId } = await newGame(false), stranger = await createUser(db);
  const put = (body: string, userId = makerUserId) => inside(async () => {
    const url = new URL(`https://ruken.test/api/make/${slug}/playing-now`);
    const answer = await (PUT as (event: never) => Promise<Response>)({ url, params: { game: slug }, locals: { viewer: { userId } },
      request: new Request(url, { method: "PUT", headers: { origin: url.origin }, body }) } as never);
    expect(answer.headers.get("cache-control")).toBe("no-store");
    return answer.status;
  });
  const row = () => db.gamePulse.findUnique({ where: { gameId: id } });
  expect(await put('{"on":true}', stranger)).toBe(404);
  for (const body of ["", "[]", "{}", '{"on":"yes"}', '{"on":1}', '{"on":null}']) expect(await put(body), body).toBe(400);
  expect(await row()).toBeNull();
  expect(await put('{"on":true}')).toBe(204);
  const first = await row();
  expect(first).not.toBeNull();
  expect([await put('{"on":true}'), await row()]).toEqual([204, first]);
  expect([await put('{"on":false}', stranger), await row()]).toEqual([404, first]);
  for (let time = 0; time < 2; time++) expect([await put('{"on":false}'), await row()]).toEqual([204, null]);
  // Two at once are one.
  expect(await Promise.all([put('{"on":true}'), put('{"on":true}')])).toEqual([204, 204]);
  expect(await db.gamePulse.count({ where: { gameId: id } })).toBe(1);
});

it("counts a page of 50 games on a full table with one question, by the indexes, in under 20 milliseconds", async () => {
  // 20 days of 5,000 plays on 500 games, each with ten beats, and one game with 3,000 more plays today, 1,200 of them open now.
  await db.$transaction(async tx => {
    await tx.$executeRaw`SET LOCAL session_replication_role = replica`;
    await tx.$executeRaw`INSERT INTO "User" ("id", "name", "email", "updatedAt") SELECT 'many-' || n, 'Many', 'many-' || n || '@test.ruken.invalid', now() FROM generate_series(1, 3000) n`;
    await tx.$executeRaw`INSERT INTO "Game" ("id", "publicId", "slug", "makerUserId", "name", "updatedAt")
      SELECT 'many-' || n, 'many' || translate(lpad(n::text, 6, '0'), '0123456789', 'abcdefghij'), 'many-' || n, 'many-1', 'A game', now() FROM generate_series(1, 500) n`;
    await tx.$executeRaw`INSERT INTO "GamePulse" ("gameId", "at") SELECT 'many-' || n, now() FROM generate_series(1, 500) n`;
    await tx.$executeRaw`INSERT INTO "PlaySession" ("id", "gameId", "pullId", "passId", "userId", "basis", "tokenHash", "startedAt")
      SELECT 'many-' || n, 'many-' || n % 500 + 1, 'pull', 'pass', 'many-' || n % 3000 + 1, 'member', repeat('a', 64),
        '2030-01-01T11:59:00Z'::timestamptz - n / 5000 * interval '1 day' - n % 5000 * interval '15 seconds' FROM generate_series(0, 99999) n`;
    await tx.$executeRaw`INSERT INTO "PlaySession" ("id", "gameId", "pullId", "passId", "userId", "basis", "tokenHash", "startedAt")
      SELECT 'busy-' || n, 'many-1', 'pull', 'pass', 'many-' || n, 'member', repeat('a', 64),
        '2030-01-01T11:55:00Z'::timestamptz - CASE WHEN n <= 1200 THEN 0 ELSE n END * interval '20 seconds' FROM generate_series(1, 3000) n`;
    await tx.$executeRaw`INSERT INTO "PlayBeat" ("sessionId", "receivedAt", "attentive")
      SELECT s."id", s."startedAt" + b * interval '30 seconds', true FROM "PlaySession" s CROSS JOIN generate_series(1, 10) b WHERE s."id" ~ '^(many|busy)-'`;
  }, { timeout: 90_000 });
  await db.$executeRaw`ANALYZE "Game", "GamePulse", "PlaySession", "PlayBeat"`;

  const logged = new Client({ adapter: new PrismaPg({ connectionString: database.url }), log: [{ emit: "event", level: "query" }] });
  const seen: { query: string; params: string }[] = [];
  logged.$on("query", event => { seen.push(event); });
  const page = Array.from({ length: 50 }, (_, n) => `many-${n + 1}`), took: number[] = [];
  try {
    await inside(async () => {
      for (let time = 0; time < 10; time++) {
        const { playingNow } = createPulse({ clock: new TestClock("2030-01-01T12:03:20Z") }), began = performance.now();
        expect(await playingNow(page)).toEqual(new Map([["many-1", 1200]]));
        took.push(performance.now() - began);
        // The next page with these games asks nothing.
        await playingNow(page);
      }
    }, logged as unknown as PrismaClient);
  } finally { await logged.$disconnect(); }
  expect(seen).toHaveLength(10);
  // The quickest of the ten is the query itself. The others have waited for whatever else this machine does.
  const quickest = Math.min(...took);
  console.info(`Playing now for 50 games on a full table: ${quickest.toFixed(1)} ms`);
  expect(quickest).toBeLessThan(20);

  const client = new pg.Client({ connectionString: database.url });
  await client.connect();
  try {
    const { rows } = await client.query("EXPLAIN (FORMAT JSON) " + seen[0]!.query, JSON.parse(seen[0]!.params));
    const plan = JSON.stringify(rows[0]["QUERY PLAN"]);
    for (const index of ["PlaySession_gameId_startedAt_idx", "PlayBeat_sessionId_receivedAt_idx"]) expect(plan).toContain(index);
    expect(plan).not.toMatch(/"Node Type":"Seq Scan"[^{}]*"Relation Name":"Play(?:Session|Beat)"/);
  } finally { await client.end(); }
}, 120_000);
