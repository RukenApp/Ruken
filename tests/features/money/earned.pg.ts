import { afterAll, beforeAll, expect, it, spyOn } from "bun:test";
import * as sentry from "@sentry/sveltekit";
import { MONEY_EXTRAS, moneyGame, moneyId } from "../../../scripts/seed-money.ts";
import { seed } from "../../../scripts/seed-preview.ts";
import { daysOf, type NumbersPeriod } from "../../../src/features/games/games.ts";
import { toMonth } from "../../../src/features/money/calendar.ts";
import { statementOf, studioTotals } from "../../../src/features/money/month.ts";
import { earnedByExtra, earnedIn, madeIn } from "../../../src/features/money/store/earned.ts";
import { load as numbers } from "../../../src/routes/make/[game]/numbers/+page.server.ts";
import { load as room } from "../../../src/routes/make/[game]/store/+page.server.ts";
import { load as onePage } from "../../../src/routes/make/[game]/store/[extra=id]/+page.server.ts";
import { asRequest, booksIn } from "../../support/books.ts";
import type { PrismaClient } from "../../support/generated/prisma/client.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

// What the Store room and Numbers say someone earned, on the seed's books: Lantern keeps 60% of its studio and Wilhelmina 40%, and
// each month three oils made $19.74 and three trails $40.14. Every amount was worked out apart from the code.

let database: TestDatabase, db: TestDatabase["prisma"], books: ReturnType<typeof booksIn>;
beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  books = booksIn(db);
  await seed(db as unknown as PrismaClient);
}, 120_000);
afterAll(async () => {
  await database?.stop();
});

const [OIL, TRAIL] = MONEY_EXTRAS.map(({ id }) => id) as [string, string];
const LANTERN = { id: moneyGame("lantern"), makerUserId: moneyId("lantern") },
  COMET = { ...LANTERN, id: moneyGame("comet") };
const each = (game: typeof LANTERN, userId: string) => asRequest(db, () => earnedByExtra(game, userId));
const within = (
  game: typeof LANTERN,
  userId: string,
  period: NumbersPeriod,
  at: string,
  releasedAt: Date | null = null,
) => asRequest(db, () => earnedIn(game, userId, daysOf(period, releasedAt, new TestClock(at))));

it("gives each person their own part of each extra, and nothing to someone with no share", async () => {
  expect([await each(LANTERN, moneyId("lantern")), await each(COMET, moneyId("lantern"))]).toEqual([
    { [OIL]: 3 * 1184 },
    { [TRAIL]: 3 * 2408 },
  ]);
  expect([await each(LANTERN, moneyId("wilhelmina")), await each(COMET, moneyId("wilhelmina"))]).toEqual([
    { [OIL]: 3 * 790 },
    { [TRAIL]: 3 * 1606 },
  ]);
  for (const game of [LANTERN, COMET]) {
    expect(await each(game, moneyId("kite"))).toEqual({});
    for (const period of ["7d", "28d", "12m", "all"] as const)
      expect(await within(game, moneyId("kite"), period, "2026-10-20T17:00:00Z")).toBeNull();
  }
});

it("counts the days Numbers shows, against the same time before them", async () => {
  const lantern = moneyId("lantern");
  // October's oils were sold on the 4th at noon and September's on the 5th.
  expect(await within(LANTERN, lantern, "7d", "2026-10-10T17:00:00Z")).toEqual({ cents: 1184, change: null });
  expect(await within(LANTERN, lantern, "7d", "2026-10-13T17:00:00Z")).toEqual({ cents: 0, change: -100 });
  expect(await within(LANTERN, lantern, "28d", "2026-10-20T17:00:00Z")).toEqual({ cents: 1184, change: 0 });
  expect(await within(LANTERN, lantern, "12m", "2026-10-20T17:00:00Z")).toEqual({ cents: 3552, change: null });
  expect(await within(LANTERN, lantern, "all", "2026-10-20T17:00:00Z", new Date("2026-09-01T05:00:00Z"))).toEqual({
    cents: 2368,
    change: null,
  });
  // Someone with a share and no sale earned nothing, which is an amount.
  expect(await within(LANTERN, moneyId("wilhelmina"), "7d", "2026-08-04T17:00:00Z")).toEqual({
    cents: 0,
    change: null,
  });
});

/** Two sales whose money is counted, $3.19 to the makers of each, one in January and one in February. */
async function shop() {
  const [maker, friend] = [await books.person(), await books.person()],
    id = await books.game(maker);
  await db.ledgerPeriod.createMany({ data: ["2027-01", "2027-02"].map(period => ({ period })), skipDuplicates: true });
  const sold = [];
  for (const period of ["2027-01", "2027-02"]) {
    const at = `${period}-10T18:00:00Z`,
      sale = await books.sale(id, maker, at);
    sold.push(
      await db.moneyIn.create({
        data: {
          kind: "extra",
          sourceId: sale,
          paymentId: "in-" + sale,
          gameId: id,
          makerUserId: maker,
          period,
          cents: 499,
          taxCents: 0,
          feeCents: 44,
          makersCents: 319,
          rukenCents: 136,
          rules: 1,
          at: new Date(at),
        },
      }),
    );
  }
  return { maker, friend, game: { id, makerUserId: maker }, january: sold[0]!.id };
}
const back = (moneyInId: string, turn: number, day: string) =>
  db.moneyBack.create({
    data: {
      moneyInId,
      turn,
      kind: turn % 2 ? "dispute" : "reversed",
      refId: "dispute",
      period: day.slice(0, 7),
      cents: 499,
      taxCents: 0,
      makersCents: 319,
      fanCents: 0,
      rukenCents: 136,
      lostCents: 44,
      at: new Date(day + "T18:00:00Z"),
    },
  });

it("takes a lost dispute off in the month it was lost, and gives it back when it is turned round", async () => {
  const { maker, game, january } = await shop(),
    at = "2027-03-05T18:00:00Z";
  expect(await each(game, maker)).toEqual({ [game.id]: 638 });
  // A sale whose money isn't counted yet adds nothing.
  await books.sale(game.id, maker, "2027-02-11T18:00:00Z");
  expect(await each(game, maker)).toEqual({ [game.id]: 638 });
  await back(january, 1, "2027-02-12");
  expect(await each(game, maker)).toEqual({ [game.id]: 319 });
  expect(await within(game, maker, "28d", at)).toEqual({ cents: 0, change: -100 });
  await back(january, 2, "2027-02-20");
  expect(await each(game, maker)).toEqual({ [game.id]: 638 });
  expect(await within(game, maker, "28d", at)).toEqual({ cents: 319, change: 0 });
});

it("shares a month once in Numbers, as its statement does, however many extras sold", async () => {
  const { maker, friend, game } = await shop(),
    at = new Date("2026-12-20T18:00:00Z"),
    other = game.id + "x";
  const shares = [
    { userId: maker, percent: 50 },
    { userId: friend, percent: 50 },
  ];
  const ask = await db.shareAsk.create({ data: { studioUserId: maker, state: "agreed", askedAt: at, endedAt: at } });
  await db.splitVersion.create({
    data: { studioUserId: maker, fromPeriod: "2027-01", askId: ask.id, at, shares: { create: shares } },
  });
  // A second extra sells once in February too, also for $3.19.
  await db.gameExtra.create({
    data: {
      id: other,
      gameId: game.id,
      code: "cape",
      kind: "keep",
      name: "Cape",
      says: "A cape.",
      priceCents: 499,
      version: 1,
      position: 1,
      acceptedAt: new Date(0),
    },
  });
  const sale = await books.sale(game.id, maker, "2027-02-10T18:00:00Z", undefined, other);
  const first = await db.moneyIn.findFirstOrThrow({ where: { gameId: game.id, period: "2027-02" } });
  await db.moneyIn.create({ data: { ...first, id: "in" + sale, sourceId: sale, paymentId: "in-" + sale } });

  const sales = (await db.moneyIn.findMany({ where: { gameId: game.id, period: "2027-02" } })).map(
    ({ cents, taxCents, feeCents, rukenCents, rules }) => ({
      makerUserId: maker,
      gameId: game.id,
      cents: BigInt(cents),
      taxCents: BigInt(taxCents),
      feeCents: BigInt(feeCents),
      rukenCents: BigInt(rukenCents),
      rules,
    }),
  );
  const [studio] = studioTotals({ sales, pool: [], fans: [], others: [] }),
    { people } = statementOf(studio!, toMonth("2027-02"), shares);
  expect(people.map(({ cents }) => cents)).toEqual([319, 319]);
  for (const { userId, cents } of people)
    expect(await within(game, userId, "28d", "2027-03-05T18:00:00Z")).toMatchObject({ cents });
  // Each extra has its own odd cent to give, so these may be a cent off.
  const rows = await Promise.all([maker, friend].map(async id => (await each(game, id))[other]!));
  expect(rows.toSorted()).toEqual([159, 160]);
});

it("says what made the money in these days: each extra with how many sold, and a month's play time on the day it was made final", async () => {
  const { maker, friend, game, january } = await shop(),
    at = new Date("2026-12-20T18:00:00Z");
  const made = (userId: string, period: NumbersPeriod, day: string) =>
    asRequest(db, () => madeIn(game, userId, daysOf(period, null, new TestClock(day + "T18:00:00Z"))));
  const extra = (cents: number, sold: number) => ({ id: game.id, name: expect.any(String), cents, sold });
  expect(await made(maker, "7d", "2027-02-12")).toEqual({ extras: [extra(319, 1)], pool: null });
  expect(await made(maker, "7d", "2027-03-20")).toBeNull();
  expect(await made(friend, "all", "2027-03-20")).toBeNull();
  // One given back later is money less, and still one sold in the month it sold.
  await back(january, 1, "2027-02-25");
  expect(await made(maker, "7d", "2027-02-28")).toEqual({ extras: [extra(-319, 0)], pool: null });
  // February's play time is said when February is final, and each person has their own part.
  await db.poolRun.create({
    data: {
      period: "2027-02",
      poolCents: 1001n,
      carryCents: 0n,
      members: 2,
      inputsHash: "h",
      sharedAt: new Date("2027-03-10T18:00:00Z"),
      shares: {
        create: { kind: "play", makerUserId: maker, gameId: game.id, weight: 1n, amountCents: 1001n, seconds: 60 },
      },
    },
  });
  expect(await made(maker, "7d", "2027-03-12")).toEqual({ extras: [], pool: 1001 });
  const ask = await db.shareAsk.create({ data: { studioUserId: maker, state: "agreed", askedAt: at, endedAt: at } });
  await db.splitVersion.create({
    data: {
      studioUserId: maker,
      fromPeriod: "2027-02",
      askId: ask.id,
      at,
      shares: {
        create: [
          { userId: maker, percent: 60 },
          { userId: friend, percent: 40 },
        ],
      },
    },
  });
  const parts = await Promise.all([maker, friend].map(async id => (await made(id, "7d", "2027-03-12"))!.pool!));
  expect(parts).toEqual([601, 400]);
});

it("has nothing to say in Numbers of a game that never sold anything", async () => {
  const maker = await books.person(),
    game = { id: await books.game(maker), makerUserId: maker };
  for (const period of ["7d", "all"] as const)
    expect(await within(game, maker, period, "2027-03-05T18:00:00Z")).toBeNull();
  // Nor of one whose first sale isn't counted yet.
  await books.sale(game.id, maker, "2027-03-05T17:00:00Z");
  expect(await within(game, maker, "7d", "2027-03-05T18:00:00Z")).toBeNull();
});

it("shows a maker who gave their whole share away only what they made before", async () => {
  const { maker, friend, game } = await shop(),
    at = new Date("2027-01-20T18:00:00Z");
  const ask = await db.shareAsk.create({ data: { studioUserId: maker, state: "agreed", askedAt: at, endedAt: at } });
  await db.splitVersion.create({
    data: {
      studioUserId: maker,
      fromPeriod: "2027-02",
      askId: ask.id,
      at,
      shares: { create: [{ userId: friend, percent: 100 }] },
    },
  });
  expect([await each(game, maker), await each(game, friend)]).toEqual([{ [game.id]: 319 }, { [game.id]: 319 }]);
  expect(await within(game, maker, "7d", "2027-02-12T18:00:00Z")).toBeNull();
  expect(await within(game, friend, "7d", "2027-02-12T18:00:00Z")).toEqual({ cents: 319, change: null });
  expect(await within(game, maker, "all", "2027-02-12T18:00:00Z")).toEqual({ cents: 319, change: null });
});

it("puts them in both rooms, shut in production, and shows the rooms without them when they can't be read", async () => {
  const { slug } = await db.game.findUniqueOrThrow({ where: { id: LANTERN.id }, select: { slug: true } });
  const see = (production = false) =>
    asRequest(db, async () => {
      const url = new URL(`https://ruken.test/make/${slug}/numbers?period=all`);
      const event = {
        url,
        request: new Request(url),
        params: { game: slug, extra: OIL },
        setHeaders() {},
        locals: {
          viewer: { userId: LANTERN.makerUserId },
          root: { files: new MemoryFileStore(), auth: { production } },
        },
      } as never;
      const [store, one, all] = [await room(event), await onePage(event), await numbers(event)] as {
        yours: unknown;
        earned: unknown;
        extras: { sold: number }[] | null;
      }[];
      return {
        sold: store!.extras?.map(({ sold }) => sold),
        store: store!.yours,
        one: one!.yours,
        numbers: all!.earned,
      };
    });
  expect(await see()).toEqual({ sold: [9], store: { [OIL]: 3552 }, one: 3552, numbers: { cents: 3552, change: null } });
  // A game that was taken off and came back has a new first day, and still all that it earned.
  const { releasedAt } = await db.game.findUniqueOrThrow({ where: { id: LANTERN.id }, select: { releasedAt: true } });
  await db.game.update({ where: { id: LANTERN.id }, data: { releasedAt: new Date() } });
  expect((await see()).numbers).toEqual({ cents: 3552, change: null });
  await db.game.update({ where: { id: LANTERN.id }, data: { releasedAt } });
  expect(await see(true)).toEqual({ sold: [9], store: {}, one: undefined, numbers: null });

  const heard = spyOn(sentry, "captureException").mockImplementation(() => "");
  await db.$executeRawUnsafe('ALTER TABLE "MoneyBack" RENAME TO "Away"');
  try {
    expect(await see()).toEqual({ sold: [9], store: {}, one: undefined, numbers: "failed" });
    // Only the kind of failure is told, never what the database said.
    expect(heard.mock.calls.map(([cause]) => String(cause))).toEqual(
      Array(4).fill(expect.stringMatching(/^Error: What was earned didn't load: \w+$/)),
    );
  } finally {
    await db.$executeRawUnsafe('ALTER TABLE "Away" RENAME TO "MoneyBack"');
    heard.mockRestore();
  }
});
