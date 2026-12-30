import { afterAll, beforeAll, expect, it, spyOn } from "bun:test";
import * as creators from "../../../src/features/creators/creators.ts";
import { addMonths, monthOf } from "../../../src/features/money/calendar.ts";
import type { PoolPage, PoolsOnMoney } from "../../../src/features/money/creator-pool.ts";
import { askPool, poolBeforeShares, poolFor } from "../../../src/features/money/store/creator-pool.ts";
import { postPayments } from "../../../src/features/money/store/incoming.ts";
import { statementPage } from "../../../src/features/money/store/statements.ts";
import { splitStarts } from "../../../src/features/money/split.ts";
import { askForShares } from "../../../src/features/money/store/shares.ts";
import { POST } from "../../../src/routes/api/money/creators/+server.ts";
import { PUT } from "../../../src/routes/api/money/creators/[ask=id]/+server.ts";
import { load as question } from "../../../src/routes/studio/money/creators/[ask=id]/+page.server.ts";
import { load as shares } from "../../../src/routes/studio/money/shares/[ask=id]/+page.server.ts";
import { load as money } from "../../../src/routes/studio/money/+page.server.ts";
import { load as pool } from "../../../src/routes/studio/money/creators/+page.server.ts";
import { load as split } from "../../../src/routes/[handle=at]/money/+page.server.ts";
import { load as statement } from "../../../src/routes/studio/money/statements/[statement=id]/+page.server.ts";
import { GET as file } from "../../../src/routes/studio/money/statements/[statement=id]/file/+server.ts";
import { asRequest, booksIn, moneyDay, takingsSaying } from "../../support/books.ts";
import { twoBack } from "../../support/closed-month.ts";
import { goesFinal, shared } from "../../support/final-month.ts";
import type { PrismaClient } from "../../support/generated/prisma/client.ts";
import { liveStream, shownClip } from "../../support/posts.ts";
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

const origin = "https://test.ruken.invalid",
  deal = { percent: 10, clips: 70 };
const event = (userId: string, ask = "", production = false) => ({
  request: new Request(origin),
  params: { ask },
  locals: { viewer: { userId }, root: { auth: { production } } },
  setHeaders: () => {},
  depends: () => {},
});
const read = (load: (event: never) => unknown, userId: string, id = "", production = false) =>
  asRequest(db, async () => load(event(userId, id, production) as never));
async function press(userId: string, body: object, id = "", production = false, from = origin) {
  const url = new URL("/api/money/creators" + (id ? "/" + id : ""), origin);
  const request = new Request(url, {
    method: id ? "PUT" : "POST",
    headers: { origin: from, "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const response = await asRequest(db, async () =>
    (id ? PUT : POST)({ ...event(userId, id, production), request, url } as never),
  );
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  return response;
}
async function withoutPool(check: () => Promise<void>) {
  const original = creators.gate;
  const shut = spyOn(creators, "gate").mockImplementation(
    (root, door, ...args) => door !== "pool" && original(root, door, ...args),
  );
  try {
    await check();
  } finally {
    shut.mockRestore();
  }
}

async function askTwo() {
  const maker = await books.person(),
    leo = await books.person();
  await books.game(maker);
  await shared(db, maker, splitStarts(Date.now()), { [maker]: 60, [leo]: 40 });
  const { outcome, id } = (await (await press(maker, deal)).json()) as { outcome: string; id: string };
  expect(outcome).toBe("asked");
  return { maker, leo, id };
}

it("shows the agreed shares on the question, keeps a no open and starts after the last yes", async () => {
  const { maker, leo, id } = await askTwo();
  await expect(read(question, await books.person(), id)).rejects.toMatchObject({ status: 404 });
  const from = splitStarts(Date.now());
  expect(await read(question, leo, id)).toMatchObject({
    page: {
      ask: { yours: false, from, deal },
      shares: expect.arrayContaining([expect.objectContaining({ percent: 40 })]),
    },
  });
  expect(await (await press(leo, { answer: "no" }, id)).json()).toEqual({ outcome: "open" });
  expect(await read(question, maker, id)).toMatchObject({ page: { again: expect.any(String) } });
  expect(await read(question, leo, id)).toMatchObject({ page: { again: null } });
  expect(await (await press(leo, { answer: "yes" }, id)).json()).toEqual({ outcome: "agreed" });
  expect(await db.poolVersion.findUnique({ where: { askId: id } })).toMatchObject({ fromPeriod: from, ...deal });
  expect(from > monthOf(Date.now())).toBe(true);
});

it("shows an upcoming pool on a share question only with the gate open", async () => {
  const maker = await books.person(),
    other = await books.person();
  await books.game(maker);
  await db.user.update({ where: { id: other }, data: { adultOn: new Date("2015-01-01") } });
  await db.makerPage.create({ data: { userId: other, name: "Leo", handle: other, listed: true } });
  expect(await (await press(maker, deal)).json()).toMatchObject({ outcome: "agreed" });
  const ask = await asRequest(db, () =>
    askForShares(maker, [
      { handle: null, percent: 60 },
      { handle: other, percent: 40 },
    ]),
  );
  if (!("asked" in ask)) throw new Error(ask.problem);
  expect(await read(shares, other, ask.asked)).toMatchObject({ pool: 10 });
  expect(await read(shares, other, ask.asked, true)).not.toHaveProperty("pool");
  await withoutPool(async () => {
    expect(await read(shares, other, ask.asked)).not.toHaveProperty("pool");
  });
  expect(await (await press(maker, { ...deal, percent: 15 })).json()).toEqual({ outcome: "shares" });
});

it("omits a pool that was already off and rate limits both presses before changes", async () => {
  const { maker, leo, id } = await askTwo();
  const studio = await books.person();
  await books.game(studio);
  const march = new TestClock("2027-03-10T18:00:00Z"),
    april = new TestClock("2027-04-10T18:00:00Z");
  await asRequest(db, () => askPool(studio, deal, new TestClock("2027-02-10T18:00:00Z")));
  await asRequest(db, () => askPool(studio, { ...deal, percent: 0 }, march));
  const share = await db.shareAsk.create({
    data: { studioUserId: studio, askedAt: new Date(march.epochMs()), state: "open" },
  });
  const before = (clock: TestClock) =>
    asRequest(db, () => poolBeforeShares(share.id, splitStarts(clock.epochMs()), clock));
  expect(await before(march)).toBe(0);
  expect(await before(april)).toBeNull();
  for (let i = 1; i < 20; i++) await press(maker, deal);
  for (const response of [await press(maker, deal), await press(maker, { answer: "take_back" }, id)]) {
    expect(response.status).toBe(429);
    expect(Number(response.headers.get("retry-after"))).toBeGreaterThan(0);
  }
  expect(await read(question, leo, id)).toMatchObject({ page: { ask: { state: "open" } } });
});

it("checks origin and gate before validation, and admits only the drawn choices", async () => {
  const { maker, leo, id } = await askTwo();
  for (const ask of ["", id]) {
    expect((await press(leo, {}, ask, true, "https://elsewhere.invalid")).status).toBe(403);
    expect((await press(leo, {}, ask, true)).status).toBe(404);
  }
  await expect(read(question, leo, id, true)).rejects.toMatchObject({ status: 404 });
  for (const fields of [
    { ...deal, clips: 25 },
    { ...deal, percent: 7 },
    { ...deal, userId: maker },
  ])
    expect((await press(maker, fields)).status).toBe(400);
  expect((await press(leo, { answer: "again" }, id)).status).toBe(400);
});

it("opens Money before the first share with only the question and shows its end only to the maker for 30 days", async () => {
  const { maker, leo, id } = await askTwo();
  expect(await read(money, leo)).toMatchObject({
    page: { pay: null, studios: [] },
    pools: { own: null, asks: [{ id }] },
  });
  expect(await (await press(leo, { answer: "no" }, id)).json()).toEqual({ outcome: "open" });
  expect(await (await press(maker, { answer: "take_back" }, id)).json()).toEqual({ outcome: "taken_back" });
  const { endedAt } = await db.poolAsk.findUniqueOrThrow({ where: { id } });
  const after = (days: number) => new TestClock(new Date(+endedAt! + days * 864e5).toISOString());
  expect(await read(pool, maker)).toMatchObject({ page: { ended: true, again: expect.any(String), ask: null } });
  expect(await asRequest(db, () => poolFor(maker, leo))).toMatchObject({ ended: false, again: null });
  expect((await asRequest(db, () => poolFor(maker, maker, after(29))))?.ended).toBe(true);
  expect((await asRequest(db, () => poolFor(maker, maker, after(30))))?.ended).toBe(false);
  await expect(read(question, leo, id)).rejects.toMatchObject({ status: 404 });
  await expect(read(pool, maker, "", true)).rejects.toMatchObject({ status: 404 });
  await expect(read(money, maker, "", true)).rejects.toMatchObject({ status: 404 });
});

it("the public page shows the running percent alone, never an amount or next month's deal", async () => {
  const maker = await books.person(),
    gameId = await books.game(maker);
  await db.user.update({
    where: { id: maker },
    data: {
      adultOn: new Date("2000-01-01"),
      makerPage: { create: { name: "Pixel Fern", listed: true, handle: maker } },
    },
  });
  const pull = await db.gamePull.create({
    data: {
      gameId,
      id: crypto.randomUUID(),
      commitSha: "a".repeat(40),
      fileCount: 1,
      totalBytes: 10n,
      connectHosts: [],
      pulledAt: new Date(),
    },
  });
  await db.game.update({
    where: { id: gameId },
    data: {
      state: "live",
      livePullId: pull.id,
      ageRating: "age_12",
      oneLine: "A game.",
      playsOn: "phone_and_computer",
      repoFullName: "acme/game",
    },
  });
  const page = (production = false) =>
    asRequest(db, async () =>
      split({
        ...event(maker, "", production),
        params: { handle: "@" + maker },
        parent: async () => ({ languages: ["en"] }),
        locals: { viewer: null, root: { auth: { production } } },
      } as never),
    );
  const before = (await page()) as object;
  await asRequest(db, () => askPool(maker, deal, new TestClock(twoBack() + "-10T18:00:00Z")));
  await press(maker, { ...deal, percent: 15 });
  expect(await page()).toEqual({ ...before, pool: 10 });
  await withoutPool(async () => {
    expect(await page()).toEqual(before);
    expect(await read(money, maker)).not.toHaveProperty("pools");
  });
  await expect(page(true)).rejects.toMatchObject({ status: 404 });
});

it("withholds totals, sides and individual amounts before serialization, on the pool and Money", async () => {
  const maker = await books.person(),
    month = twoBack(),
    paid = month + "-05T18:00:00Z";
  const posts = db as unknown as PrismaClient;
  // Each pair is one creator's clips and streams. Keep each game's numbers independent.
  async function game(name: string, counts: [number, number][]) {
    const gameId = await books.game(maker);
    await db.game.update({ where: { id: gameId }, data: { name } });
    for (const [clips, streams] of counts) {
      const creator = await books.person();
      for (const [n, create] of [
        [clips, shownClip],
        [streams, liveStream],
      ] as const) {
        if (!n) continue;
        const postId = await create(posts, creator, gameId);
        for (let i = 0; i < n; i++) {
          const userId = await books.person();
          await books.charge(paid, { userId });
          await db.playerBrought.create({ data: { gameId, playerUserId: userId, postId, at: new Date(paid) } });
          await books.played(userId, gameId, month + "-06", 900);
        }
      }
    }
  }
  await game("Two small", [
    [36, 0],
    [0, 1],
    [1, 0],
  ]);
  await game("One small", [
    [15, 0],
    [0, 14],
    [9, 0],
  ]);
  await game("Nine clips", [[9, 10]]);
  await game("Nine streams", [[10, 9]]);
  await game("One stream", [
    [10, 0],
    [10, 1],
  ]);
  await game("Only clips", [
    [10, 0],
    [10, 0],
  ]);
  await game("Ten each", [
    [10, 0],
    [0, 10],
  ]);
  await asRequest(db, () => askPool(maker, deal, new TestClock(addMonths(month, -1) + "-10T18:00:00Z")));
  await asRequest(db, () => postPayments(moneyDay(takingsSaying(), new Date())));
  await goesFinal(db, month);
  const { page } = (await read(pool, maker)) as { page: PoolPage };
  const { pools } = (await read(money, maker)) as { pools: PoolsOnMoney };
  const card = (name: string) => page.games.find(row => row.game === name)!;
  for (const [name, counts] of [
    ["Two small", [36, "few", "few"]],
    ["One small", [15, 14, "few"]],
  ] as const) {
    const row = card(name);
    expect(Object.keys(row).sort()).toEqual(["cents", "creators", "game", "month"]);
    expect(row.creators.map(c => c.players)).toEqual([...counts]);
    for (const person of row.creators) expect(Object.keys(person).sort()).toEqual(["name", "players"]);
    expect(pools.own!.games.find(g => g.game === name)).toEqual({ game: name, month, cents: row.cents, creators: 3 });
  }
  expect(card("Nine clips")).toMatchObject({ players: 19, clips: "few" });
  expect(card("Nine clips")).not.toHaveProperty("streams");
  expect(card("Nine streams")).toMatchObject({ players: 19, streams: "few" });
  expect(card("Nine streams")).not.toHaveProperty("clips");
  expect(card("One stream")).toMatchObject({ streams: "few" });
  expect(card("One stream")).not.toHaveProperty("clips");
  for (const person of card("One stream").creators) expect(person).not.toHaveProperty("cents");
  expect(card("Only clips")).toMatchObject({ clips: 20 });
  expect(card("Only clips")).not.toHaveProperty("streams");
  for (const person of card("Only clips").creators) expect(person.cents).toEqual(expect.any(Number));
  expect(card("Ten each")).toMatchObject({ players: 20, clips: 10, streams: 10 });
  for (const person of card("Ten each").creators)
    expect(person).toMatchObject({ players: 10, cents: expect.any(Number) });

  const { id } = await db.statement.findFirstOrThrow({ where: { makerUserId: maker, period: month } });
  const one = (production: boolean) =>
    ({ ...event(maker, "", production), params: { statement: id }, cookies: { get: () => "en" } }) as never;
  expect(await asRequest(db, async () => statement(one(false)))).toMatchObject({
    statement: { lines: expect.arrayContaining([expect.objectContaining({ key: "creators" })]) },
  });
  expect(await (await asRequest(db, async () => file(one(false)))).text()).toContain("Creator pool");
  expect(
    (await asRequest(db, () => statementPage(id, maker)))?.lines.some(line => line.key.startsWith("creators")),
  ).toBe(false);
  await withoutPool(async () => {
    const page = await asRequest(db, async () => statement(one(false)));
    expect(JSON.stringify(page)).not.toContain('"key":"creators"');
    const csv = await asRequest(db, async () => file(one(false)));
    expect(csv.status).toBe(200);
    expect(await csv.text()).not.toContain("Creator pool");
  });
  await expect(asRequest(db, async () => statement(one(true)))).rejects.toMatchObject({ status: 404 });
  await expect(asRequest(db, async () => file(one(true)))).rejects.toMatchObject({ status: 404 });
}, 60_000);
