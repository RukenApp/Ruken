import { afterAll, beforeAll, beforeEach, expect, it, setDefaultTimeout } from "bun:test";
import { toMonth, type Month } from "../../../src/features/money/calendar.ts";
import { askPool } from "../../../src/features/money/store/creator-pool.ts";
import { countPlayers } from "../../../src/features/money/store/creators.ts";
import { postDisputes } from "../../../src/features/money/store/disputes.ts";
import { CUSTODIAN, postPayments, postRefunds, releaseLater } from "../../../src/features/money/store/incoming.ts";
import { inLedger } from "../../../src/features/money/store/ledger.ts";
import { asRequest, booksIn, moneyDay, takingsSaying } from "../../support/books.ts";
import type { PrismaClient } from "../../support/generated/prisma/client.ts";
import { liveStream, shownClip } from "../../support/posts.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

setDefaultTimeout(60_000);
const MARCH = toMonth("2027-03"), APRIL = toMonth("2027-04"), MAY = toMonth("2027-05");
const paid = "2027-03-05T18:00:00Z", at = new Date("2027-04-10T18:00:00Z");
let database: TestDatabase, db: TestDatabase["prisma"], posts: PrismaClient, books: ReturnType<typeof booksIn>;
let maker: string, game: string, creator: string, clip: string;

beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  posts = db as unknown as PrismaClient;
  books = booksIn(db);
});
afterAll(async () => { await database?.stop(); });
beforeEach(async () => {
  await books.clear();
  maker = await books.person();
  game = await books.game(maker);
  creator = await books.person();
  clip = await shownClip(posts, creator, game);
});

async function agree(studio = maker, when = "2027-02-10T18:00:00Z", percent = 10) {
  expect(await asRequest(db, () => askPool(studio, { percent, clips: 70 }, new TestClock(when)))).toMatchObject({ agreed: true });
}
async function split(parts: Record<string, number>, fromPeriod = MARCH) {
  const askedAt = new Date("2027-02-20T18:00:00Z");
  const ask = await db.shareAsk.create({ data: { studioUserId: maker, state: "agreed", askedAt, endedAt: askedAt } });
  await db.splitVersion.create({ data: { studioUserId: maker, fromPeriod, askId: ask.id, at: askedAt,
    shares: { create: Object.entries(parts).map(([userId, percent]) => ({ userId, percent })) } } });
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
const post = (costs?: Parameters<typeof takingsSaying>[0]) => asRequest(db, () => postPayments(moneyDay(takingsSaying(costs), at)));

/** Give each game plenty, to see only the payment limits. Each test has its own players and games. */
async function count(month: Month = MARCH, games = [game]) {
  await db.ledgerPeriod.createMany({ data: { period: month }, skipDuplicates: true });
  const studios = [{ makerUserId: maker, rules: new Set<number>(), lines: games.map(gameId => ({ gameId, key: "pool:" + gameId, cents: 200_000n })) }];
  const shared = await asRequest(db, () => inLedger(tx => countPlayers(tx, month, studios, new Set(), at)));
  return shared.players.map(({ playerUserId, cents }) => [playerUserId, Number(cents)]);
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
  expect(await db.playerCounted.findFirst({ include: { moneyIn: true } })).toMatchObject({ period: APRIL, moneyIn: { sourceId: "b-first" } });
});

it("one payment has 47 cents left for a second creator and nothing for the first in two more games", async () => {
  await agree();
  const userId = await player(), second = await books.game(maker), third = await books.game(maker);
  await books.charge(paid, { userId });
  for (const [id, who] of [[second, creator], [third, await books.person()]] as const) {
    await brought(userId, await shownClip(posts, who, id), id, "2027-03-31T20:00:00Z");
    await books.played(userId, id, "2027-03-31", 899);
    await books.played(userId, id, "2027-04-01", 1);
  }
  await post();
  expect(await count()).toEqual([[userId, 188]]);
  await count(APRIL, [second, third]);
  expect(await count(MAY, [game, second, third])).toEqual([]);
  const rows = await db.playerCounted.findMany();
  expect(Object.fromEntries(rows.map(row => [row.gameId, row.cents]))).toEqual({ [game]: 188, [second]: 0, [third]: 47 });
  expect(new Set(rows.map(row => row.moneyInId)).size).toBe(1);
});

it("a yearly payment waits for its pool and gives at most one month's part", async () => {
  await agree();
  const userId = await player(), later = toMonth("2028-03");
  await books.charge(paid, { userId, until: "2028-03-05T18:00:00Z", cents: 9_990 });
  await post();
  expect(await count()).toEqual([]);
  await asRequest(db, () => releaseLater(moneyDay(takingsSaying(), new Date("2028-03-06T18:00:00Z"))));
  // 9,990 less 320 fee, half to the pool, then one twelfth rounded down, then 40%.
  expect(await count(later)).toEqual([[userId, 160]]);
});

it("only paid days from the tap through day 30 count, including the first paid day after free play", async () => {
  await agree();
  const inside = await books.person(), outside = await books.person();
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
  const lost = await player(), gone = await player(), again = await player();
  const id = await books.charge(paid, { userId: lost });
  for (const userId of [gone, again]) await books.refund(await books.charge(paid, { userId }), "2027-03-09T18:00:00Z");
  const replacement = await books.charge("2027-03-06T12:00:00Z", { userId: again });
  await post();
  await asRequest(db, () => postRefunds(moneyDay(takingsSaying(), at)));
  const dispute = (state: "lost" | "won") => asRequest(db, () => postDisputes(moneyDay({ ...takingsSaying(), disputes: async () => [{
    id: "case", paymentId: "pay-" + id, cents: 999, feeCents: 0, reason: "fraudulent", openedAt: new Date("2027-03-11T12:00:00Z"), respondBy: at, state,
  }] }, at)));
  await dispute("lost");
  expect(await count()).toEqual([[again, 188]]);
  expect(await db.playerCounted.findFirst({ include: { moneyIn: true } })).toMatchObject({ moneyIn: { sourceId: replacement } });
  await books.close(MARCH);
  await dispute("won");
  expect(await count(APRIL)).toEqual([[lost, 188]]);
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
  const id = await books.game(maker), second = await shownClip(posts, creator, id);
  await brought(userId, second, id, "2027-04-01T12:00:00Z");
  await books.played(userId, id, "2027-04-02", 900);
  expect(await count(MAY, [id])).toEqual([]);
});

it("counts through each last day, leaves Ruken out, and never pays for a day after either person left", async () => {
  await agree();
  const last = await player(), late = await books.person(), other = await books.game(maker), final = await books.person();
  await brought(late);
  await books.played(late, game, "2027-03-07", 900);
  await brought(final, await shownClip(posts, await books.person(), other), other);
  await books.played(final, other, "2027-03-08", 900);
  const own = await books.game(await books.person(CUSTODIAN)), visitor = await player(await shownClip(posts, creator, own), own);
  await agree(CUSTODIAN);
  for (const userId of [last, late, final, visitor]) await books.charge(paid, { userId });
  await db.moneyLeaving.createMany({ data: [{ userId: creator, lastDay: new Date("2027-03-06"), at }, { userId: maker, lastDay: new Date("2027-03-07"), at }] });
  await post();
  expect(await count()).toEqual([[last, 188]]);
});
