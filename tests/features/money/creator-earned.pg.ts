import { afterAll, beforeAll, expect, it } from "bun:test";
import { toMonth } from "../../../src/features/money/calendar.ts";
import type { EarnedMonth } from "../../../src/features/money/questions.ts";
import { earnedBy } from "../../../src/features/money/store/creator-earned.ts";
import { askPool } from "../../../src/features/money/store/creator-pool.ts";
import { postPayments } from "../../../src/features/money/store/incoming.ts";
import { askCreator } from "../../../src/features/money/store/questions.ts";
import { POST } from "../../../src/routes/api/money/creators/questions/+server.ts";
import { load as home } from "../../../src/routes/studio/creator/earned/+page.server.ts";
import { load } from "../../../src/routes/studio/creator/earned/[month=month]/+page.server.ts";
import { GET } from "../../../src/routes/studio/creator/earned/[month=month]/file/+server.ts";
import { asRequest, booksIn, moneyDay, takingsSaying } from "../../support/books.ts";
import { creatorMonth } from "../../support/creator-statement.ts";
import type { PrismaClient } from "../../support/generated/prisma/client.ts";
import { shownClip } from "../../support/posts.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

let database: TestDatabase, db: TestDatabase["prisma"], books: ReturnType<typeof booksIn>;
beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  books = booksIn(db);
}, 60_000);
afterAll(async () => { await database?.stop(); });

const origin = "https://test.ruken.invalid";
const event = (userId: string, month: string, production = false) => ({
  request: new Request(origin), locals: { viewer: { userId }, root: { auth: { production } } }, params: { month },
  cookies: { get: () => "en" }, depends: () => {}, setHeaders: (headers: object) => expect(headers).toMatchObject({ "cache-control": "private, no-store" }),
});
const read = (id: string, month: string, production = false) => asRequest(db, async () => load(event(id, month, production) as never)) as Promise<{ page: EarnedMonth }>;
async function file(id: string, month: string, production = false) {
  const response = await asRequest(db, async () => GET(event(id, month, production) as never));
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  return response;
}
async function press(userId: string, statement: string, line: string, says = "What happened?", production = false, from = origin) {
  const url = new URL("/api/money/creators/questions", origin);
  const request = new Request(url, { method: "POST", headers: { origin: from, "content-type": "application/json" }, body: JSON.stringify({ statement, line, says }) });
  const response = await asRequest(db, async () => POST({ ...event(userId, "", production), request, url } as never));
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  return response;
}

it("counts eligible players in tens before serializing, including zero, and keeps their identities out", async () => {
  const maker = await books.person(), creator = await books.person(), gameId = await books.game(maker);
  const postId = await shownClip(db as unknown as PrismaClient, creator, gameId);
  const clock = new TestClock("2027-03-20T18:00:00Z"), paid = "2027-03-05T18:00:00Z";
  await asRequest(db, () => askPool(maker, { percent: 10, clips: 70 }, new TestClock("2027-02-12T18:00:00Z")));
  await db.user.update({ where: { id: creator }, data: { adultOn: new Date("2031-01-01") } });
  let made = 0;
  for (const [total, players] of [[0, "few"], [9, "few"], [10, 10], [14, 10], [15, 10], [20, 20]] as const) {
    while (made < total) {
      const userId = await books.person("privateplayer" + ++made);
      await books.charge(paid, { userId });
      await db.playerBrought.create({ data: { gameId, playerUserId: userId, postId, at: new Date(paid) } });
      await books.played(userId, gameId, "2027-03-06", 900);
    }
    await asRequest(db, () => postPayments(moneyDay(takingsSaying(), new Date(clock.epochMs()))));
    const page = await asRequest(db, () => earnedBy(creator, true, clock));
    expect(page).toMatchObject({ players, under18: true, coming: null, latest: [] });
    expect(JSON.stringify(page)).not.toMatch(/privateplayer|playerUserId|postId/);
  }
}, 60_000);

it("counts arrived payments once across both roles and resets at Chicago midnight", async () => {
  const userId = await books.person();
  await books.game(userId);
  for (const [date, cents, period] of [["2028-01-01T05:59:59Z", 3007, "2027-10"], ["2028-01-01T06:00:00Z", 4500, "2027-11"]] as const) {
    const at = new Date(date), id = crypto.randomUUID();
    const { id: runId } = await db.payRun.create({ data: { kind: "makers", period, state: "stopped", askId: id, count: 1, totalCents: BigInt(cents), listHash: "h", startsOn: at, createdById: "staff", createdAt: at } });
    await db.payout.create({ data: { runId, userId, wayId: "way", cents, sentCents: cents, state: "paid", providerId: id, sendingAt: at, paidAt: at, createdAt: at } });
  }
  const at = (date: string) => asRequest(db, () => earnedBy(userId, true, new TestClock(date)));
  expect(await at("2028-01-01T05:59:59Z")).toMatchObject({ shared: true, paid: 3007, payments: 1 });
  expect(await at("2028-01-01T06:00:00Z")).toMatchObject({ shared: true, paid: 4500, payments: 1 });
});

it("keeps the month and file private, quotes spreadsheet input and never attaches a game to money returned", async () => {
  const maker = await books.person(), userId = await books.person(), game = await books.game(maker), month = "2025-11";
  await creatorMonth(db, userId, month, maker, game);
  const overview = await asRequest(db, async () => home(event(userId, month) as never));
  expect(overview).toMatchObject({ on: true, page: { latest: [{ players: 11 }, { players: "few" }, { players: "few" }] } });
  expect(JSON.stringify(overview)).not.toMatch(/playerUserId|privateplayer|postId/);
  await expect(read(maker, month)).rejects.toMatchObject({ status: 404 });
  await expect(read(userId, month, true)).rejects.toMatchObject({ status: 404 });
  await expect(asRequest(db, async () => home(event(userId, month, true) as never))).rejects.toMatchObject({ status: 404 });
  expect((await file(maker, month)).status).toBe(404);
  expect((await file(userId, month, true)).status).toBe(404);
  for (const first of ["=", "+", "-", "@", "\t", "\r"]) {
    await db.game.update({ where: { id: game }, data: { name: first + "SUM(A1)" } });
    const { page } = await read(userId, month);
    expect(page.lines.map(l => l.players)).toEqual([11, "few", "few"]);
    for (const line of page.lines.slice(1)) expect(Object.keys(line).sort()).toEqual(["cents", "key", "players", "source"]);
    expect(JSON.stringify(page)).not.toMatch(/playerUserId|privateplayer|postId/);
    const response = await file(userId, month), csv = await response.text();
    expect(response.status).toBe(200);
    expect(response.headers.get("content-disposition")).toContain("attachment");
    expect(csv).not.toMatch(/privateplayer|playerUserId|\b[1-9] players?\b/);
    expect(csv).toContain("11 players brought");
    expect(csv).toContain((first.trim() ? "'" + first : " ") + "SUM(A1)");
    const returned = csv.split("\r\n").filter(line => line.includes("Fewer than 10"));
    expect(returned).toHaveLength(2);
    for (const line of returned) expect(line).toContain(',"","",');
  }
});

it("accepts the last day and refuses the day after, even for a different line", async () => {
  const user = await books.person(), other = await books.person();
  const id = await creatorMonth(db, user, "2024-11", other, "game", new Date("2024-12-10T18:00:00Z"));
  const ask = (line: string, at: string) => asRequest(db, () => askCreator(user, id, line, "Why?", new TestClock(at)));
  expect(await ask("players-back", "2025-03-11T04:59:59Z")).toBe("sent");
  expect(await ask("players-again", "2025-03-11T05:00:00Z")).toBe("late");
});

it("checks the gate, owner, line, 90 days, duplicate presses and throttling", async () => {
  const user = await books.person(), other = await books.person(), month = toMonth("2025-12");
  const id = await creatorMonth(db, user, month, other, "game"), line = "players-back";
  expect((await press(user, id, line, "Why?", true, "https://elsewhere.invalid")).status).toBe(403);
  expect((await press(user, id, line, "Why?", true)).status).toBe(404);
  expect((await press(other, id, line)).status).toBe(404);
  expect((await press(user, id, "invented")).status).toBe(404);
  expect(await asRequest(db, () => askCreator(user, id, line, "Why?", new TestClock(new Date(Date.now() + 92 * 864e5).toISOString())))).toBe("late");
  const both = await Promise.all([press(user, id, line), press(user, id, line)]);
  for (const response of both) expect(await response.json()).toEqual({ outcome: "sent" });
  expect(await (await press(user, id, line, "Another?")).json()).toEqual({ outcome: "asked" });
  expect((await read(user, month)).page.questions).toHaveLength(1);
  for (let i = 4; i < 20; i++) await press(user, id, line);
  const limited = await press(user, id, "players-again");
  expect(limited.status).toBe(429);
  expect(Number(limited.headers.get("retry-after"))).toBeGreaterThan(0);
  expect(await db.creatorQuestion.count({ where: { userId: user } })).toBe(1);
});
