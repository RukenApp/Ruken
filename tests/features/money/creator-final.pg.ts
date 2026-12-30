import { afterAll, beforeAll, beforeEach, expect, it, setDefaultTimeout } from "bun:test";
import { toMonth, type Month } from "../../../src/features/money/calendar.ts";
import { checkMonth } from "../../../src/features/money/daily.ts";
import { statementOf } from "../../../src/features/money/month.ts";
import { rukenBooks } from "../../../src/features/money/store/cash-out.ts";
import { askPool } from "../../../src/features/money/store/creator-pool.ts";
import { payCreators } from "../../../src/features/money/store/creators.ts";
import { postDisputes } from "../../../src/features/money/store/disputes.ts";
import { CUSTODIAN, postPayments, postRefunds, releaseLater } from "../../../src/features/money/store/incoming.ts";
import { hashOf, inLedger } from "../../../src/features/money/store/ledger.ts";
import { countMoves } from "../../../src/features/money/store/months.ts";
import { makeFinal, MonthDoesNotAddUp, readStatement } from "../../../src/features/money/store/statements.ts";
import { asRequest, booksIn, moneyDay, stoppingAt, takingsSaying } from "../../support/books.ts";
import { empty } from "../../support/empty.ts";
import type { PrismaClient } from "../../support/generated/prisma/client.ts";
import { liveStream, shownClip } from "../../support/posts.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

setDefaultTimeout(60_000);
const MARCH = toMonth("2027-03"),
  APRIL = toMonth("2027-04"),
  MAY = toMonth("2027-05");
const paid = "2027-03-05T18:00:00Z",
  at = new Date("2027-04-10T18:00:00Z");
let database: TestDatabase, db: TestDatabase["prisma"], posts: PrismaClient, books: ReturnType<typeof booksIn>;
let maker: string, game: string, creator: string, clip: string;

beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  posts = db as unknown as PrismaClient;
  books = booksIn(db);
});
afterAll(async () => {
  await database?.stop();
});
beforeEach(async () => {
  await books.clear();
  await empty(db, "PoolAsk", "PlayerBrought", "CreatorPost", "CreatorChannel");
  maker = await books.person();
  game = await books.game(maker);
  creator = await books.person();
  clip = await shownClip(posts, creator, game);
});

async function agree(studio = maker, when = "2027-02-10T18:00:00Z", percent = 10) {
  expect(await asRequest(db, () => askPool(studio, { percent, clips: 70 }, new TestClock(when)))).toMatchObject({
    agreed: true,
  });
}
async function split(parts: Record<string, number>, fromPeriod = MARCH) {
  const askedAt = new Date("2027-02-20T18:00:00Z");
  const ask = await db.shareAsk.create({ data: { studioUserId: maker, state: "agreed", askedAt, endedAt: askedAt } });
  await db.splitVersion.create({
    data: {
      studioUserId: maker,
      fromPeriod,
      askId: ask.id,
      at: askedAt,
      shares: { create: Object.entries(parts).map(([userId, percent]) => ({ userId, percent })) },
    },
  });
}
async function brought(playerUserId: string, postId = clip, gameId = game, when = paid) {
  await db.playerBrought.create({ data: { gameId, playerUserId, postId, at: new Date(when) } });
}
async function player(postId = clip, gameId = game, who?: string) {
  const userId = await books.person(who);
  await brought(userId, postId, gameId);
  await books.played(userId, gameId, "2027-03-06", 900);
  return userId;
}
const post = (costs?: Parameters<typeof takingsSaying>[0]) =>
  asRequest(db, () => postPayments(moneyDay(takingsSaying(costs), at)));

/** Give each game plenty, to see only the payment limits. Each test has its own players and games. */
async function count(month: Month = MARCH, games = [game]) {
  await db.ledgerPeriod.createMany({ data: { period: month }, skipDuplicates: true });
  const studios = [
    {
      makerUserId: maker,
      rules: new Set<number>(),
      lines: games.map(gameId => ({ gameId, key: "pool:" + gameId, cents: 200_000n })),
    },
  ];
  await asRequest(db, () => inLedger(tx => payCreators(tx, month, studios, new Set(), at)));
  return (await db.playerCounted.findMany({ where: { period: month } })).map(({ playerUserId, cents }) => [
    playerUserId,
    cents,
  ]);
}

it("uses the first start then the lowest charge id, even if that fee comes a month late", async () => {
  await agree();
  const userId = await player();
  await books.charge("2027-03-06T15:00:00Z", { userId, id: "a-later" });
  await books.charge(paid, { userId, id: "z-first" });
  await books.charge(paid, { userId, id: "b-first" });
  await post({ "pay-b-first": { wait: true } });
  expect(await count()).toEqual([]);
  await books.close(MARCH);
  await post();
  expect(await count(APRIL)).toEqual([[userId, 188]]);
  expect(await db.playerCounted.findFirst({ include: { moneyIn: true } })).toMatchObject({
    period: APRIL,
    moneyIn: { sourceId: "b-first" },
  });
});

it("two payments covering one day cannot turn 899 seconds into a counted player", async () => {
  await agree();
  const userId = await books.person();
  await brought(userId);
  await books.charge(paid, { userId });
  await books.charge("2027-03-06T12:00:00Z", { userId });
  await books.played(userId, game, "2027-03-06", 899);
  await post();
  expect(await count()).toEqual([]);
});

it("one payment has 47 cents left for a second creator and nothing for the first in two more games", async () => {
  await agree();
  const userId = await player(),
    second = await books.game(maker),
    third = await books.game(maker);
  await books.charge(paid, { userId, cents: 1998 });
  for (const [id, who] of [
    [second, creator],
    [third, await books.person()],
  ] as const) {
    await brought(userId, await shownClip(posts, who, id), id, "2027-03-31T20:00:00Z");
    await books.played(userId, id, "2027-03-31", 899);
    await books.played(userId, id, "2027-04-01", 1);
  }
  await post();
  expect(await count()).toEqual([[userId, 188]]);
  await count(APRIL, [second, third]);
  expect(await count(MAY, [game, second, third])).toEqual([]);
  const rows = await db.playerCounted.findMany();
  expect(Object.fromEntries(rows.map(row => [row.gameId, row.cents]))).toEqual({
    [game]: 188,
    [second]: 0,
    [third]: 47,
  });
  expect(new Set(rows.map(row => row.moneyInId)).size).toBe(1);
});

it("a yearly payment waits for its pool and gives at most one month's part", async () => {
  await agree();
  const userId = await player(),
    later = toMonth("2028-03");
  await books.charge(paid, { userId, until: "2028-03-05T18:00:00Z", cents: 9_990 });
  await post();
  expect(await count()).toEqual([]);
  await asRequest(db, () => releaseLater(moneyDay(takingsSaying(), new Date("2028-03-06T18:00:00Z"))));
  // 9,990 less 320 fee, half to the pool, then one twelfth rounded down, then 40%.
  expect(await count(later)).toEqual([[userId, 160]]);
});

it("only paid days from the tap through day 30 count, including the first paid day after free play", async () => {
  await agree();
  const inside = await books.person(),
    outside = await books.person();
  for (const userId of [inside, outside]) {
    await brought(userId, clip, game, "2027-03-02T03:00:00Z");
    await books.played(userId, game, "2027-03-01", 900);
    await books.charge(paid, { userId });
    await books.played(userId, game, "2027-03-05", 899);
    await books.played(userId, game, userId === inside ? "2027-03-30" : "2027-03-31", 1);
  }
  await post();
  expect(await count()).toEqual([[inside, 188]]);
});

it("a refund covers no days, a replacement can cover them, and a reversed loss can count next month", async () => {
  await agree();
  const lost = await player(),
    gone = await player(),
    again = await player();
  const id = await books.charge(paid, { userId: lost });
  for (const userId of [gone, again]) await books.refund(await books.charge(paid, { userId }), "2027-03-09T18:00:00Z");
  const replacement = await books.charge("2027-03-06T12:00:00Z", { userId: again });
  await post();
  await asRequest(db, () => postRefunds(moneyDay(takingsSaying(), at)));
  const dispute = (state: "lost" | "won") =>
    asRequest(db, () =>
      postDisputes(
        moneyDay(
          {
            ...takingsSaying(),
            disputes: async () => [
              {
                id: "case",
                paymentId: "pay-" + id,
                cents: 999,
                feeCents: 0,
                reason: "fraudulent",
                openedAt: new Date("2027-03-11T12:00:00Z"),
                respondBy: at,
                state,
              },
            ],
          },
          at,
        ),
      ),
    );
  await dispute("lost");
  expect(await count()).toEqual([[again, 188]]);
  expect(await db.playerCounted.findFirst({ include: { moneyIn: true } })).toMatchObject({
    moneyIn: { sourceId: replacement },
  });
  await books.close(MARCH);
  await dispute("won");
  expect(await count(APRIL)).toEqual([[lost, 188]]);
});

it("a March loss reversed in April before March's final waits for April's pool", async () => {
  await agree();
  const userId = await player(),
    id = await books.charge(paid, { userId });
  await post();
  const openedAt = new Date("2027-03-11T12:00:00Z");
  const dispute = (state: "lost" | "won", now: Date) =>
    asRequest(db, () =>
      postDisputes(
        moneyDay(
          {
            ...takingsSaying(),
            disputes: async () => [
              {
                id: "case",
                paymentId: "pay-" + id,
                cents: 999,
                feeCents: 0,
                reason: "fraudulent",
                openedAt,
                respondBy: at,
                state,
              },
            ],
          },
          now,
        ),
      ),
    );
  await dispute("lost", openedAt);
  await books.close(MARCH);
  await dispute("won", at);
  expect((await db.moneyBack.findMany({ orderBy: { turn: "asc" } })).map(row => row.period)).toEqual([MARCH, APRIL]);
  expect(await count()).toEqual([]);
  expect(await count(APRIL)).toEqual([[userId, 188]]);
});

it("never makes up a month with no deal or one in which the creator or player shared the studio", async () => {
  const userId = await player();
  await agree(maker, "2027-03-10T18:00:00Z");
  await books.charge(paid, { userId });
  await post();
  expect(await count()).toEqual([]);
  expect(await count(APRIL)).toEqual([]);
  await split({ [creator]: 50, [userId]: 50 }, APRIL);
  await split({ [maker]: 100 }, MAY);
  const id = await books.game(maker),
    second = await shownClip(posts, creator, id);
  await brought(userId, second, id, "2027-04-01T12:00:00Z");
  await books.played(userId, id, "2027-04-02", 900);
  expect(await count(MAY, [id])).toEqual([]);
});

it("counts through each last day, leaves Ruken out, and never pays for a day after either person left", async () => {
  await agree();
  const last = await player(),
    late = await books.person(),
    other = await books.game(maker),
    final = await books.person();
  await brought(late);
  await books.played(late, game, "2027-03-07", 900);
  await brought(final, await shownClip(posts, await books.person(), other), other);
  await books.played(final, other, "2027-03-08", 900);
  const own = await books.game(await books.person(CUSTODIAN)),
    visitor = await player(await shownClip(posts, creator, own), own);
  await agree(CUSTODIAN);
  for (const userId of [last, late, final, visitor]) await books.charge(paid, { userId });
  await db.moneyLeaving.createMany({
    data: [
      { userId: creator, lastDay: new Date("2027-03-06"), at },
      { userId: maker, lastDay: new Date("2027-03-07"), at },
    ],
  });
  await post();
  expect(await count()).toEqual([[last, 188]]);
});

const fake = { auth: { production: false } } as Parameters<typeof checkMonth>[0];
const check = (period = MARCH, now = at) =>
  asRequest(db, () =>
    checkMonth(fake, period, "staff", {
      clock: new TestClock(now.toISOString()),
      payouts: {
        held: async () => ({
          readyCents: (await books.accounts())["coinflow:held"] ?? 0,
          comingCents: 0,
          owedCents: 0,
        }),
      },
    }),
  );
async function close(period = MARCH, now = at) {
  await post();
  await books.close(period);
  expect(await check(period, now)).toMatchObject({ agrees: true });
}
const final = (on = db, period = MARCH, now = at) => asRequest(on, () => inLedger(tx => makeFinal(tx, period, now)));
const statement = async (makerUserId: string, period = MARCH) =>
  readStatement(await db.statement.findFirstOrThrow({ where: { makerUserId, period } }));

it("shares section 7.3 from rows, leaves the other studio byte-equal, and keeps creator pay out of Ruken's cash", async () => {
  await agree();
  const friend = await books.person(),
    other = await books.person(),
    bog = await books.game(maker),
    hop = await books.game(other);
  await split({ [maker]: 85, [friend]: 15 });
  const rosa = await books.person("a-rosa"),
    kai = await books.person("b-kai");
  const stream = await liveStream(posts, rosa, game),
    a = await shownClip(posts, rosa, game);
  const b = await shownClip(posts, kai, game),
    c = await shownClip(posts, kai, bog);
  const hours = [
    [6, 2, 0],
    [20, 10, 0],
    [12, 0, 4],
    [12, 0, 0],
    [0, 18, 0],
    [0, 0, 2],
    [0, 0, 3],
    [0, 0, 5],
    [0, 0, 9],
    [0, 0, 0],
  ];
  for (const [i, row] of hours.entries()) {
    const userId = await books.person();
    await books.charge(paid, { userId });
    if (!i) await books.brought(userId, maker, paid);
    const postId = [null, stream, a, b, c][i];
    if (postId) await brought(userId, postId, i === 4 ? bog : game);
    for (const [j, total] of row.entries())
      for (let day = 6, left = total; left > 0; day++, left -= 3)
        await books.played(
          userId,
          [game, bog, hop][j]!,
          "2027-03-" + String(day).padStart(2, "0"),
          Math.min(3, left) * 3600,
        );
  }
  for (let n = 0; n < 2; n++) await books.sale(game, maker, paid);
  await close();
  const moves = await countMoves(db);
  expect(await final()).toEqual({ studios: 2, cents: 5039 });
  expect(await countMoves(db)).toBe(moves);
  expect(await check()).toMatchObject({ agrees: true, differences: [] });
  expect((await rukenBooks(db)).makers).toBe(5338n);
  expect(await books.accounts(`creators:${MARCH}:${maker}`)).toEqual({
    [`studios:${MARCH}`]: 299,
    [`maker:${rosa}:payable`]: -142,
    [`maker:${kai}:payable`]: -157,
  });
  const made = await statement(maker);
  expect(made.cents).toBe(2936);
  expect(Object.fromEntries(made.people.map(p => [p.userId, p.cents]))).toEqual({ [maker]: 2496, [friend]: 440 });
  expect(made.lines.at(-1)).toMatchObject({ key: "creators", cents: -299, creators: { percent: 10 } });
  expect(made.lines.at(-1)?.creators?.games).toContainEqual({ gameId: game, madeCents: 2178, cents: 217 });
  const unchanged = statementOf(
    {
      makerUserId: other,
      rules: new Set(),
      lines: [{ key: "pool:" + hop, gameId: hop, seconds: 23 * 3600, cents: 2103n }],
    },
    MARCH,
    [{ userId: other, percent: 100 }],
  );
  expect(await statement(other)).toEqual(unchanged);
  expect((await db.statement.findFirstOrThrow({ where: { makerUserId: other } })).totalsHash).toBe(hashOf(unchanged));
  const hers = await db.creatorStatement.findFirstOrThrow({ where: { creatorUserId: rosa } });
  expect(hers.id).toMatch(/^[a-z][a-z0-9]{23}$/);
  expect(hers.totalsHash).toBe(hashOf(hers.document));
  expect(hers.document).toEqual({
    creatorUserId: rosa,
    month: MARCH,
    cents: 142,
    lines: [
      { key: `clips:${maker}:${game}`, studioUserId: maker, gameId: game, cents: 76, players: "few" },
      { key: `streams:${maker}:${game}`, studioUserId: maker, gameId: game, cents: 66, players: "few" },
    ],
  });
});

it("finishes without a deal, even with a paying player brought", async () => {
  await books.charge(paid, { userId: await player() });
  await close();
  expect(await final()).toEqual({ studios: 1, cents: 470 });
  expect([await db.playerCounted.count(), await db.creatorStatement.count()]).toEqual([0, 0]);
});

it("finishes with two covering payments in either order, and excludes the maker with no shares and the sharer on both sides", async () => {
  await agree();
  const sharer = await books.person();
  await split({ [sharer]: 100 });
  for (const who of [maker, sharer]) {
    await books.charge(paid, { userId: await player(clip, game, who) });
    await books.charge(paid, { userId: await player(await shownClip(posts, who, game)) });
  }
  for (const ids of [
    ["ab", "aa"],
    ["ba", "bb"],
  ]) {
    const userId = await player();
    for (const id of ids) await books.charge(paid, { userId, id });
  }
  await close();
  await final();
  const counted = await db.playerCounted.findMany({ include: { moneyIn: true } });
  expect(counted.map(row => row.moneyIn.sourceId).sort()).toEqual(["aa", "ba"]);
  expect((await statement(maker)).people).toEqual([{ userId: sharer, percent: 100, cents: 3384 }]);
});

it("rolls back at every write and two finals give the same answer without counting twice", async () => {
  await agree();
  await books.charge(paid, { userId: await player() });
  await close();
  const entries = await books.entries();
  for (let n = 1; n <= 12; n++) {
    await expect(final(stoppingAt(db, n))).rejects.toThrow("stopped");
    expect(await books.entries()).toEqual(entries);
    expect([
      await db.poolRun.count(),
      await db.playerCounted.count(),
      await db.creatorStatement.count(),
      await db.statement.count(),
    ]).toEqual([0, 0, 0, 0]);
    expect((await db.ledgerPeriod.findUniqueOrThrow({ where: { period: MARCH } })).state).toBe("closed");
  }
  const answer = { studios: 1, cents: 423 };
  expect(await Promise.all([final(), final()])).toEqual([answer, answer]);
  expect([await db.playerCounted.count(), await db.creatorStatement.count()]).toEqual([1, 1]);
  expect(await books.accounts(`creators:${MARCH}:${maker}`)).toEqual({
    [`studios:${MARCH}`]: 47,
    [`maker:${creator}:payable`]: -47,
  });
});

it("refuses a final when the studio balances but a creator's statement has no matching credit", async () => {
  await books.charge(paid, { userId: await player() });
  await close();
  const document = { month: MARCH, creatorUserId: creator, cents: 1, lines: [] };
  await db.creatorStatement.create({
    data: { creatorUserId: creator, period: MARCH, document, totalsHash: hashOf(document), at },
  });
  await expect(final()).rejects.toBeInstanceOf(MonthDoesNotAddUp);
  expect(await db.statement.count()).toBe(0);
});

const harm = (postId: string, userId: string) =>
  db.creatorReport.create({ data: { postId, userId, reason: "child", madeAt: at, changedAt: at } });
const answered = (id: string, closedAs = "left_up", closedAt = at) =>
  db.creatorReport.update({ where: { id }, data: { closedAt, closedAs } });

it("a report on one stream waits on all of that creator's streams, leaving their clip alone", async () => {
  await agree();
  const a = await liveStream(posts, creator, game),
    b = await liveStream(posts, creator, game, "kick");
  const host = await player(b),
    fan = await player();
  for (const userId of [host, fan]) await books.charge(paid, { userId });
  const report = await harm(a, maker);
  await post();
  expect(await count()).toEqual([[fan, 188]]);
  await answered(report.id);
  expect(await count(APRIL)).toEqual([[host, 188]]);
});

it("another child report after an answer or from a reporter whose last answer was left up does not stop pay", async () => {
  await agree();
  const other = await shownClip(posts, creator, game),
    reporter = await books.person();
  await answered((await harm(clip, reporter)).id);
  await answered((await harm(await shownClip(posts, creator, game), reporter)).id, "gone", new Date(+at + 1000));
  await harm(clip, maker);
  await harm(other, reporter);
  for (const id of [clip, other]) await books.charge(paid, { userId: await player(id) });
  await post();
  expect(await count()).toHaveLength(2);
});

it("keeps an ordinary deletion, waits on harm and remembers a take-down through deletion and a lock", async () => {
  await agree();
  const removed = await shownClip(posts, creator, game),
    reported = await shownClip(posts, creator, game);
  const stream = await liveStream(posts, creator, game);
  for (const id of [clip, removed, reported, stream]) await books.charge(paid, { userId: await player(id) });
  const down = { state: "taken_down", why: "other", downAt: at, downById: "staff" } as const;
  await db.creatorPost.update({ where: { id: clip }, data: { state: "deleted" } });
  await db.creatorPost.update({ where: { id: removed }, data: down });
  await db.creatorPost.update({ where: { id: removed }, data: { state: "deleted" } });
  await db.$transaction(async tx => {
    await tx.creatorPost.update({ where: { id: stream }, data: down });
    await tx.liveStream.update({ where: { postId: stream }, data: { endedAt: at } });
    await tx.streamsStopped.create({ data: { postId: stream, userId: creator, at } });
  });
  await db.creatorPost.update({ where: { id: stream }, data: { state: "locked", lockedAt: at } });
  await db.lockedPostDeleted.create({ data: { postId: stream, at } });
  await db.creatorPost.update({ where: { id: stream }, data: { state: "taken_down", lockedAt: null } });
  const report = await db.creatorReport.create({
    data: { postId: reported, userId: maker, reason: "child", madeAt: at, changedAt: at },
  });
  await close();
  await final();
  expect((await db.playerCounted.findMany()).map(row => row.postId)).toEqual([clip]);
  await db.creatorReport.update({ where: { id: report.id }, data: { closedAt: at, closedAs: "left_up" } });
  expect(await count(APRIL)).toHaveLength(1);
  expect((await db.playerCounted.findFirstOrThrow({ where: { period: APRIL } })).postId).toBe(reported);
});

async function returnsInApril() {
  const now = new Date("2027-04-12T18:00:00Z");
  await asRequest(db, () => postRefunds(moneyDay(takingsSaying(), now)));
  expect(await db.creatorLine.count()).toBe(0);
}

it("gives a studio with only creators-back a statement and posts the return once even after the deal ends", async () => {
  await agree();
  await agree(maker, "2027-03-12T18:00:00Z", 0);
  const charge = await books.charge(paid, { userId: await player() });
  await close();
  await final();
  await books.refund(charge, "2027-04-11T18:00:00Z");
  await returnsInApril();
  const now = new Date("2027-05-10T18:00:00Z");
  await close(APRIL, now);
  expect(await final(db, APRIL, now)).toEqual({ studios: 1, cents: 47 });
  expect((await statement(maker, APRIL)).lines).toEqual([{ key: "creators-back", cents: 47 }]);
  expect(await books.accounts(`creators:${APRIL}:${maker}`)).toEqual({
    [`studios:${APRIL}`]: -47,
    [`maker:${creator}:payable`]: 47,
  });
  const row = await db.creatorStatement.findFirstOrThrow({ where: { period: APRIL } });
  expect(row.document).toEqual({
    month: APRIL,
    creatorUserId: creator,
    cents: -47,
    lines: [{ key: "players-back", cents: -47, players: "few" }],
  });
});

it("a $5 month gives 50 cents at 10% even with $20 back, and no more because one game did well", async () => {
  await agree();
  const charges = [];
  for (let n = 0; n < 11; n++) charges.push(await books.charge(paid, { userId: await player() }));
  await post();
  const base = { makerUserId: maker, rules: new Set<number>() };
  const month = (period: Month, amount: bigint, loss: bigint) =>
    asRequest(db, () =>
      inLedger(tx =>
        payCreators(
          tx,
          period,
          [
            {
              ...base,
              lines: [
                { key: "pool:" + game, gameId: game, cents: amount },
                { key: "fix:one", cents: loss },
              ],
            },
          ],
          new Set(),
          at,
        ),
      ),
    );
  await month(MARCH, 20_000n, 0n);
  expect((await db.creatorStatement.findFirstOrThrow()).document).toMatchObject({
    cents: 2000,
    lines: [{ players: 11 }],
  });
  await books.final(MARCH);
  for (const id of charges) await books.refund(id, "2027-04-11T18:00:00Z");
  await returnsInApril();
  const userId = await books.person(),
    when = "2027-04-01T12:00:00Z";
  await books.charge(when, { userId });
  await brought(userId, clip, game, when);
  await books.played(userId, game, "2027-04-02", 900);
  await post();
  await books.close(APRIL);
  const [studio] = await month(APRIL, 10_000n, -9500n);
  expect(studio!.lines.slice(-2)).toMatchObject([
    { key: "creators", cents: -50n },
    { key: "creators-back", cents: 2000n },
  ]);
  expect((await db.creatorStatement.findFirstOrThrow({ where: { period: APRIL } })).document).toMatchObject({
    cents: -1950,
    lines: [
      { players: "few", cents: 50 },
      { key: "players-back", players: 11, cents: -2000 },
    ],
  });
});

it("puts a fake line on the studio's statement only, and a fake_pool line on neither statement", async () => {
  await agree();
  const playerUserId = await player();
  await books.charge(paid, { userId: playerUserId });
  await post();
  expect(await count()).toEqual([[playerUserId, 188]]);
  await books.final(MARCH);
  await db.ledgerPeriod.create({ data: { period: APRIL } });
  // The hold has already moved the money. Only its lines belong to this test of the two statements.
  for (const [kind, cents] of [
    ["fake", 50],
    ["fake_pool", 38],
  ] as const) {
    const { id } = await db.moneyHold.create({
      data: {
        studioUserId: creator,
        period: MARCH,
        cents,
        says: "plays",
        byId: "staff",
        at,
        parts: { create: { userId: creator, cents } },
        creator: { create: { studioUserId: maker, players: { create: { gameId: game, playerUserId, cents } } } },
      },
    });
    await db.moneyHold.update({ where: { id }, data: { state: "fake", askId: "asked-" + id, endedAt: at } });
    await db.creatorLine.create({
      data: {
        creatorUserId: creator,
        studioUserId: maker,
        gameId: game,
        playerUserId,
        period: APRIL,
        refId: id,
        kind,
        cents,
        at,
      },
    });
  }
  await books.close(APRIL);
  const studios = await asRequest(db, () => inLedger(tx => payCreators(tx, APRIL, [], new Set(), at)));
  expect(studios.map(row => row.lines)).toEqual([[{ key: "creators-back", cents: 50n }]]);
  expect(await db.creatorStatement.count({ where: { period: APRIL } })).toBe(0);
  expect(await books.accounts(`creators:${APRIL}:${maker}`)).toEqual({});
});

it("a player_again line debits the original studio and credits the creator after a final took the player off", async () => {
  await agree();
  const id = await books.charge(paid, { userId: await player() });
  await post();
  await count();
  await books.final(MARCH);
  const move = async (month: Month, state: "lost" | "won") => {
    const now = new Date(`${month}-12T18:00:00Z`);
    await asRequest(db, () =>
      postDisputes(
        moneyDay(
          {
            ...takingsSaying(),
            disputes: async () => [
              {
                id: "case",
                paymentId: "pay-" + id,
                cents: 999,
                feeCents: 0,
                reason: "fraudulent",
                openedAt: at,
                respondBy: now,
                state,
              },
            ],
          },
          now,
        ),
      ),
    );
    await books.close(month);
    return asRequest(db, () => inLedger(tx => payCreators(tx, month, [], new Set(), now)));
  };
  await move(APRIL, "lost");
  await books.final(APRIL);
  const [studio] = await move(MAY, "won");
  expect(studio?.lines).toEqual([{ key: "creators-back", cents: -188n }]);
  expect(await db.creatorLine.findFirst({ where: { period: MAY } })).toMatchObject({
    kind: "player_again",
    cents: 188,
  });
  expect((await db.creatorStatement.findFirstOrThrow({ where: { period: MAY } })).document).toMatchObject({
    cents: 188,
    lines: [{ key: "players-again", players: "few", cents: 188 }],
  });
  expect(await books.accounts(`creators:${MAY}:${maker}`)).toEqual({
    [`studios:${MAY}`]: 188,
    [`maker:${creator}:payable`]: -188,
  });
});
