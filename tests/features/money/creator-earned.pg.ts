import { afterAll, beforeAll, expect, it, spyOn } from "bun:test";
import { toMonth } from "../../../src/features/money/calendar.ts";
import type { EarnedMonth } from "../../../src/features/money/questions.ts";
import { earnedBy, earnedMonth } from "../../../src/features/money/store/creator-earned.ts";
import { askPool } from "../../../src/features/money/store/creator-pool.ts";
import { endHold, HOLD_ASKS, holdCreator } from "../../../src/features/money/store/holds.ts";
import { inLedger } from "../../../src/features/money/store/ledger.ts";
import { postPayments } from "../../../src/features/money/store/incoming.ts";
import { askCreator } from "../../../src/features/money/store/creator-questions.ts";
import { POST } from "../../../src/routes/api/money/creators/questions/+server.ts";
import { load as home } from "../../../src/routes/studio/creator/earned/+page.server.ts";
import { load } from "../../../src/routes/studio/creator/earned/[month=month]/+page.server.ts";
import { GET } from "../../../src/routes/studio/creator/earned/[month=month]/file/+server.ts";
import { asRequest, booksIn, moneyDay, takingsSaying } from "../../support/books.ts";
import { goesFinal } from "../../support/final-month.ts";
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
afterAll(async () => {
  await database?.stop();
});

const origin = "https://test.ruken.invalid";
const event = (userId: string, month: string, production = false) => ({
  request: new Request(origin),
  locals: { viewer: { userId }, root: { auth: { production } } },
  params: { month },
  cookies: { get: () => "en" },
  depends: () => {},
  setHeaders: (headers: object) => expect(headers).toMatchObject({ "cache-control": "private, no-store" }),
});
const read = (id: string, month: string, production = false) =>
  asRequest(db, async () => load(event(id, month, production) as never)) as Promise<{ page: EarnedMonth }>;
async function file(id: string, month: string, production = false) {
  const response = await asRequest(db, async () => GET(event(id, month, production) as never));
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  return response;
}
async function press(
  userId: string,
  statement: string,
  line: string,
  says = "What happened?",
  production = false,
  from = origin,
) {
  const url = new URL("/api/money/creators/questions", origin);
  const request = new Request(url, {
    method: "POST",
    headers: { origin: from, "content-type": "application/json" },
    body: JSON.stringify({ statement, line, says }),
  });
  const response = await asRequest(db, async () => POST({ ...event(userId, "", production), request, url } as never));
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  return response;
}

it("counts eligible players in tens before serializing, including zero, and keeps their identities out", async () => {
  const maker = await books.person(),
    creator = await books.person(),
    gameId = await books.game(maker);
  const postId = await shownClip(db as unknown as PrismaClient, creator, gameId);
  const clock = new TestClock("2027-03-20T18:00:00Z"),
    paid = "2027-03-05T18:00:00Z";
  await asRequest(db, () => askPool(maker, { percent: 10, clips: 70 }, new TestClock("2027-02-12T18:00:00Z")));
  await db.user.update({ where: { id: creator }, data: { adultOn: new Date("2031-01-01") } });
  let made = 0;
  for (const [total, players] of [
    [0, "few"],
    [9, "few"],
    [10, 10],
    [14, 10],
    [15, 10],
    [20, 20],
  ] as const) {
    while (made < total) {
      const userId = await books.person("privateplayer" + ++made);
      await books.charge(paid, { userId });
      await db.playerBrought.create({ data: { gameId, playerUserId: userId, postId, at: new Date(paid) } });
      await books.played(userId, gameId, "2027-03-06", 900);
    }
    await asRequest(db, () => postPayments(moneyDay(takingsSaying(), new Date(clock.epochMs()))));
    const page = await asRequest(db, () => earnedBy(creator, true, clock));
    expect(page).toMatchObject({ players, under18: true, final: "2027-04-10", coming: null, latest: [] });
    expect(JSON.stringify(page)).not.toMatch(/privateplayer|playerUserId|postId/);
  }
}, 60_000);

it("reports a changed creator statement without sending a file or caching the failure", async () => {
  const userId = await books.person(),
    period = "2024-10",
    at = new Date();
  await db.ledgerPeriod.create({ data: { period, state: "closed", closedAt: at } });
  const { id } = await db.creatorStatement.create({
    data: { creatorUserId: userId, period, at, totalsHash: "changed", document: {} },
  });
  await db.ledgerPeriod.update({ where: { period }, data: { state: "final", finalAt: at } });
  const logged = spyOn(console, "error").mockImplementation(() => {});
  try {
    const failed = await file(userId, period);
    expect(failed.status).toBe(503);
    expect(await failed.text()).toBe("");
    expect(logged.mock.calls.flat().join(" ")).toContain(id);
  } finally {
    logged.mockRestore();
  }
});

it("isolates months and waits for a released hold's payout, while a fake part never reads as paid", async () => {
  const isolated = await startTestDatabase();
  try {
    const db = isolated.prisma,
      books = booksIn(db),
      studio = await books.person(),
      period = toMonth("2027-03");
    const april = (day: number) => new Date(`2027-04-${day}T18:00:00Z`);
    const paid = "2027-03-12T18:00:00Z",
      later = new TestClock(april(17).toISOString());
    const released = await books.person(),
      fake = await books.person(),
      delayed = await books.person();
    const releasedGame = await books.game(studio);
    for (const creator of [released, fake, delayed]) {
      const gameId = creator === released ? releasedGame : await books.game(studio),
        playerUserId = await books.person();
      const postId = await shownClip(db as unknown as PrismaClient, creator, gameId);
      const starts = creator === delayed ? "2027-03-21T18:00:00Z" : paid;
      await books.charge(starts, { userId: playerUserId });
      await db.playerBrought.create({ data: { gameId, playerUserId, postId, at: new Date(starts) } });
      await books.played(playerUserId, gameId, creator === delayed ? "2027-03-22" : "2027-03-13", 900);
    }
    await asRequest(db, () => askPool(studio, { percent: 20, clips: 70 }, new TestClock("2027-02-01T18:00:00Z")));
    await asRequest(db, () => postPayments(moneyDay(takingsSaying(), april(10))));
    await goesFinal(db, period, april(10));
    // Add the standalone older statement after posting March. It has no payment history of its own.
    await creatorMonth(db, released, "2027-02", studio, releasedGame, new Date("2027-03-10T18:00:00Z"));
    const pay = async (userId: string, at: Date, month: string) => {
      const id = crypto.randomUUID(),
        cents = 3000;
      const { id: runId } = await db.payRun.create({
        data: {
          kind: "makers",
          period: month,
          state: "stopped",
          askId: id,
          count: 1,
          totalCents: 3000n,
          listHash: "h",
          startsOn: at,
          createdById: "staff",
          createdAt: at,
        },
      });
      await db.payout.create({
        data: {
          runId,
          userId,
          wayId: "way",
          cents,
          sentCents: cents,
          state: "paid",
          providerId: id,
          sendingAt: at,
          paidAt: at,
          createdAt: at,
        },
      });
    };
    await pay(delayed, april(15), period);
    const after = new TestClock(april(23).toISOString());
    const delayedPage = () => asRequest(db, () => earnedBy(delayed, true, after));
    const delayedMonth = () => asRequest(db, () => earnedMonth(delayed, period, true, after));
    expect((await asRequest(db, () => earnedBy(delayed, true, later))).waits).toBeGreaterThan(0);
    expect(await delayedPage()).toMatchObject({ waits: 0, months: [{ month: period, paid: null }] });
    expect(await delayedMonth()).toMatchObject({ paid: null });
    await pay(delayed, april(22), period);
    expect((await delayedPage()).months[0]?.paid).toBe("2027-04-22");
    expect(await delayedMonth()).toMatchObject({ paid: "2027-04-22" });
    await pay(released, new Date("2027-03-15T18:00:00Z"), "2027-02");
    const early = await asRequest(db, () => earnedBy(released, true, new TestClock(april(10).toISOString())));
    expect(early.waits).toBeGreaterThan(0);
    expect(early.months).toMatchObject([
      { month: period, paid: null },
      { month: "2027-02", paid: "2027-03-15" },
    ]);
    for (const [creator, how] of [
      [released, "pay"],
      [fake, "fake"],
    ] as const) {
      const { cents } = await db.playerCounted.findFirstOrThrow({ where: { creatorUserId: creator } });
      const hold = await asRequest(db, () =>
        inLedger(tx =>
          holdCreator(
            tx,
            { studio, creator, month: period, people: null, says: "plays", owed: cents },
            "staff",
            april(12),
          ),
        ),
      );
      if (typeof hold === "string") throw new Error(hold);
      const detail = (on = true) => asRequest(db, () => earnedMonth(creator, period, on, later));
      await pay(creator, april(13), period);
      expect(await detail()).toMatchObject({ paid: null, holds: [{ cents }] });
      await asRequest(db, () =>
        inLedger(async tx => {
          const ask = await tx.staffAsk.create({
            data: {
              kind: HOLD_ASKS[how],
              subjectKind: "hold",
              subjectId: hold.id,
              why: "Checked the plays",
              payload: { cents },
              askedById: "first",
              askedAt: april(14),
              answer: "yes",
              answeredById: "second",
              answeredAt: april(14),
            },
          });
          await endHold(tx, hold.id, how, { askId: ask.id, cents }, april(14));
        }),
      );
      expect(await detail()).toMatchObject({ paid: null, holds: [] });
      await pay(creator, april(16), period);
      const date = how === "pay" ? "2027-04-16" : null;
      expect(await detail()).toMatchObject({ paid: date, holds: [] });
      const page = await asRequest(db, () => earnedBy(creator, true, later));
      expect(page.held).toEqual([]);
      expect(page.months[0]?.paid).toBe(date);
      expect(await detail(false)).toMatchObject({ paid: null });
      const off = await asRequest(db, () => earnedBy(creator, false, later));
      expect(off).toMatchObject({ paid: 0, payments: 0, coming: null });
      expect(off.months.every(month => month.paid === null)).toBe(true);
    }
  } finally {
    await isolated.stop();
  }
}, 60_000);

it("counts arrived payments once across both roles and resets at Chicago midnight", async () => {
  const userId = await books.person();
  await books.game(userId);
  for (const [date, cents, period] of [
    ["2028-01-01T05:59:59Z", 3007, "2027-10"],
    ["2028-01-01T06:00:00Z", 4500, "2027-11"],
  ] as const) {
    const at = new Date(date),
      id = crypto.randomUUID();
    const { id: runId } = await db.payRun.create({
      data: {
        kind: "makers",
        period,
        state: "stopped",
        askId: id,
        count: 1,
        totalCents: BigInt(cents),
        listHash: "h",
        startsOn: at,
        createdById: "staff",
        createdAt: at,
      },
    });
    await db.payout.create({
      data: {
        runId,
        userId,
        wayId: "way",
        cents,
        sentCents: cents,
        state: "paid",
        providerId: id,
        sendingAt: at,
        paidAt: at,
        createdAt: at,
      },
    });
  }
  const at = (date: string) => asRequest(db, () => earnedBy(userId, true, new TestClock(date)));
  expect(await at("2028-01-01T05:59:59Z")).toMatchObject({ shared: true, paid: 3007, payments: 1 });
  expect(await at("2028-01-01T06:00:00Z")).toMatchObject({ shared: true, paid: 4500, payments: 1 });
});

it("keeps the month and file private, quotes spreadsheet input and never attaches a game to money returned", async () => {
  const maker = await books.person(),
    userId = await books.person(),
    game = await books.game(maker),
    month = "2025-11";
  await creatorMonth(db, userId, month, maker, game);
  const overview = await asRequest(db, async () => home(event(userId, month) as never));
  expect(overview).toMatchObject({
    on: true,
    page: { latest: [{ players: 11 }, { players: "few" }, { players: "few" }] },
  });
  expect(JSON.stringify(overview)).not.toMatch(/playerUserId|privateplayer|postId/);
  await expect(read(maker, month)).rejects.toMatchObject({ status: 404 });
  await expect(read(userId, month, true)).rejects.toMatchObject({ status: 404 });
  await expect(asRequest(db, async () => home(event(userId, month, true) as never))).rejects.toMatchObject({
    status: 404,
  });
  expect((await file(maker, month)).status).toBe(404);
  expect((await file(userId, month, true)).status).toBe(404);
  for (const first of ["=", "+", "-", "@", "\t", "\r"]) {
    await db.game.update({ where: { id: game }, data: { name: first + "SUM(A1)" } });
    const { page } = await read(userId, month);
    expect(page.lines.map(l => l.players)).toEqual([11, "few", "few"]);
    for (const line of page.lines.slice(1))
      expect(Object.keys(line).sort()).toEqual(["cents", "key", "players", "source"]);
    expect(JSON.stringify(page)).not.toMatch(/playerUserId|privateplayer|postId/);
    const response = await file(userId, month),
      csv = await response.text();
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
  const user = await books.person(),
    other = await books.person();
  const id = await creatorMonth(db, user, "2024-11", other, "game", new Date("2024-12-10T18:00:00Z"));
  const ask = (line: string, at: string) => asRequest(db, () => askCreator(user, id, line, "Why?", new TestClock(at)));
  expect(await ask("players-back", "2025-03-11T04:59:59Z")).toBe("sent");
  expect(await ask("players-again", "2025-03-11T05:00:00Z")).toBe("late");
});

it("checks the gate, owner, line, 90 days, duplicate presses and throttling", async () => {
  const user = await books.person(),
    other = await books.person(),
    month = toMonth("2025-12");
  const id = await creatorMonth(db, user, month, other, "game"),
    line = "players-back";
  expect((await press(user, id, line, "Why?", true, "https://elsewhere.invalid")).status).toBe(403);
  expect((await press(user, id, line, "Why?", true)).status).toBe(404);
  expect((await press(other, id, line)).status).toBe(404);
  expect((await press(user, id, "invented")).status).toBe(404);
  expect(
    await asRequest(db, () =>
      askCreator(user, id, line, "Why?", new TestClock(new Date(Date.now() + 92 * 864e5).toISOString())),
    ),
  ).toBe("late");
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
