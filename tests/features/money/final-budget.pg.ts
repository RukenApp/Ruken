import { afterAll, beforeAll, expect, it } from "bun:test";
import { toMonth } from "../../../src/features/money/calendar.ts";
import { inLedger } from "../../../src/features/money/store/ledger.ts";
import { makeFinal } from "../../../src/features/money/store/statements.ts";
import { asRequest, booksIn } from "../../support/books.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

// How long a month takes to go final (spec slice 10, section 10): nobody else can post anything meanwhile. A longer time means
// splitting the job, not a bigger limit.

let database: TestDatabase, db: TestDatabase["prisma"];
beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
}, 60_000);
afterAll(async () => {
  await database?.stop();
});

const SALES = 20,
  PLAYS = 25;
interface Size {
  month: string;
  name: string;
  studios: number;
  members: number;
}

/**
 * A closed month in the books. Each studio has one game and 20 sales of $4.99, and one in ten shares with a second person. Each member
 * paid $9.99, plays 5 games on 5 days, and every other one was brought by a studio. The rows are the ones the daily job would have
 * written, all at once: triggers step aside while they go in.
 */
async function fill({ month, name, studios, members }: Size) {
  const at = new Date(`${month}-02T18:00:00Z`);
  await db.$transaction(
    async tx => {
      await tx.$executeRaw`SET LOCAL session_replication_role = replica`;
      await tx.$executeRaw`INSERT INTO "LedgerPeriod" ("period", "state", "closedAt") VALUES (${month}, 'closed', now())`;
      await tx.$executeRaw`INSERT INTO "User" ("id", "name", "email", "updatedAt")
      SELECT p.id, 'Someone', p.id || '@test.ruken.invalid', now() FROM (SELECT ${`${name}-studio-`}::text || n AS id FROM generate_series(1, ${studios}::int) n
        UNION ALL SELECT ${`${name}-member-`}::text || n FROM generate_series(1, ${members}::int) n) p`;
      await tx.$executeRaw`INSERT INTO "Game" ("id", "publicId", "slug", "makerUserId", "name", "updatedAt")
      SELECT ${`${name}-game-`}::text || n, ${name}::text || translate(lpad(n::text, 6, '0'), '0123456789', 'abcdefghij'), ${`${name}-game-`}::text || n, ${`${name}-studio-`}::text || n, 'A game', now()
      FROM generate_series(1, ${studios}::int) n`;

      await tx.$executeRaw`INSERT INTO "ShareAsk" ("id", "studioUserId", "state", "askedAt", "endedAt")
      SELECT ${`${name}-split-`}::text || n, ${`${name}-studio-`}::text || n, 'agreed', '2027-01-05T18:00:00Z', '2027-01-05T18:00:00Z' FROM generate_series(1, ${studios}::int, 10) n`;
      await tx.$executeRaw`INSERT INTO "SplitVersion" ("id", "studioUserId", "fromPeriod", "askId", "at")
      SELECT "id", "studioUserId", '2027-02', "id", "endedAt" FROM "ShareAsk" WHERE "id" LIKE ${`${name}-split-%`}`;
      await tx.$executeRaw`INSERT INTO "SplitShare" ("versionId", "userId", "percent")
      SELECT v."id", p.id, p.percent FROM "SplitVersion" v CROSS JOIN LATERAL (VALUES (v."studioUserId", 70), (${`${name}-member-1`}::text, 30)) p(id, percent) WHERE v."id" LIKE ${`${name}-split-%`}`;

      await tx.$executeRaw`INSERT INTO "MembershipCharge" ("id", "userId", "provider", "providerPaymentId", "cents", "periodStart", "periodEnd", "paidAt")
      SELECT ${`${name}-charge-`}::text || n, ${`${name}-member-`}::text || n, 'fake', ${`${name}-pay-`}::text || n, 999, ${at}::timestamptz, ${at}::timestamptz + interval '30 days', ${at}::timestamptz
      FROM generate_series(1, ${members}::int) n`;
      await tx.$executeRaw`INSERT INTO "MembershipStart" ("id", "checkoutIntentId", "userId", "provider", "providerSubscriptionId", "plan", "startedAt", "broughtByUserId", "arrivalPath", "arrivedAt")
      SELECT ${`${name}-start-`}::text || n, ${`${name}-start-`}::text || n, ${`${name}-member-`}::text || n, 'fake', ${`${name}-start-`}::text || n, 'monthly', ${at}::timestamptz, ${`${name}-studio-`}::text || n % ${studios}::int + 1, '/join', ${at}::timestamptz
      FROM generate_series(2, ${members}::int, 2) n`;
      await tx.$executeRaw`INSERT INTO "PlayDay" ("id", "day", "userId", "gameId", "seconds")
      SELECT ${`${name}-play-`}::text || n || '-' || p, ${`${month}-03`}::date + p / 5, ${`${name}-member-`}::text || n, ${`${name}-game-`}::text || (n * 5 + p % 5) % ${studios}::int + 1, 600 + n % 60
      FROM generate_series(1, ${members}::int) n CROSS JOIN generate_series(0, ${PLAYS - 1}::int) p`;

      await tx.$executeRaw`INSERT INTO "MoneyIn" ("id", "kind", "sourceId", "paymentId", "gameId", "makerUserId", "period", "cents", "taxCents", "feeCents", "makersCents", "rukenCents", "rules", "at")
      SELECT "id", 'membership'::"MoneyInKind", "id", "providerPaymentId", NULL, NULL, ${month}::text, 999, 0, 59, 470, 470, 1, ${at}::timestamptz FROM "MembershipCharge" WHERE "id" LIKE ${`${name}-charge-%`}
      UNION ALL SELECT s.id, 'extra'::"MoneyInKind", s.id, 'pay-' || s.id, ${`${name}-game-`}::text || s.studio, ${`${name}-studio-`}::text || s.studio, ${month}::text, 499, 0, 44, 319, 136, 1, ${at}::timestamptz
      FROM (SELECT ${`${name}-sale-`}::text || n AS id, n % ${studios}::int + 1 AS studio FROM generate_series(1, ${studios * SALES}::int) n) s`;
      await tx.$executeRaw`INSERT INTO "JournalEntry" ("id", "idempotencyKey", "period", "kind", "gameId", "linesHash")
      SELECT "id", "kind"::text || ':' || "sourceId", "period", 'payment', "gameId", 'made at once' FROM "MoneyIn" WHERE "period" = ${month}`;
      await tx.$executeRaw`INSERT INTO "JournalLine" ("id", "entryId", "account", "amount")
      SELECT m."id" || '-' || l.n, m."id", l.account, l.amount FROM "MoneyIn" m CROSS JOIN LATERAL (VALUES
        (1, 'coinflow:held', m."cents" - m."feeCents"),
        (2, CASE m."kind" WHEN 'extra' THEN 'studios:' ELSE 'pool:premium:' END || m."period", -m."makersCents"),
        (3, CASE m."kind" WHEN 'extra' THEN 'platform:revenue:extras' ELSE 'platform:revenue:premium' END, -m."rukenCents")) l(n, account, amount)
      WHERE m."period" = ${month}`;
    },
    { timeout: 60_000 },
  );
}

it("makes a month of 500 studios and 50,000 rows of play final in under 20 seconds, with as many statements as one of 5 studios", async () => {
  const few = { month: "2027-03", name: "fews", studios: 5, members: 100 },
    many = { month: "2027-04", name: "many", studios: 500, members: 2000 };
  await fill(few);
  await fill(many);
  await db.$executeRaw`ANALYZE`;
  expect(await db.playDay.count({ where: { day: { gte: new Date("2027-04-01") } } })).toBe(50_000);

  const { PrismaClient } = await import("../../support/generated/prisma/client.ts"),
    { PrismaPg } = await import("@prisma/adapter-pg");
  const logged = new PrismaClient({
    adapter: new PrismaPg({ connectionString: database.url }),
    log: [{ emit: "event", level: "query" }],
  });
  let asked: string[] = [];
  logged.$on("query", ({ query }) => {
    asked.push(query);
  });
  /** Makes one final as the second yes does, and answers what it came to, how long that took and what was asked of the database. */
  async function finish({ month }: Size, now: Date) {
    const entries = await db.journalEntry.count({ where: { period: month } });
    await db.monthCheck.create({
      data: {
        period: month,
        oursCents: 0n,
        theirsCents: 0n,
        waitingCents: 0n,
        waitingBackCents: 0n,
        goneCents: 0n,
        backCents: 0n,
        entries,
        differences: [],
        agrees: true,
        byId: "staff",
        at: now,
      },
    });
    asked = [];
    const began = performance.now();
    const done = await asRequest(logged as unknown as typeof db, () =>
      inLedger(tx => makeFinal(tx, toMonth(month), now)),
    );
    return { done, took: performance.now() - began, asked };
  }
  try {
    const small = await finish(few, new Date("2027-04-10T18:00:00Z")),
      large = await finish(many, new Date("2027-05-10T18:00:00Z"));
    // $3.19 of each sale and $4.70 of each membership, to the cent.
    expect([small.done, large.done]).toEqual([
      { studios: 5, cents: 100 * 319 + 100 * 470 },
      { studios: 500, cents: 10_000 * 319 + 2000 * 470 },
    ]);
    expect(large.took).toBeLessThan(20_000);
    // One for each studio would be hundreds of trips to a database that isn't on this machine.
    const kinds = ({ asked }: typeof small) => asked.map(query => query.replace(/\s+/g, " ").slice(0, 60));
    expect(kinds(large)).toEqual(kinds(small));
    expect(large.asked.length).toBeLessThanOrEqual(60);
  } finally {
    await logged.$disconnect();
  }

  const accounts = await booksIn(db).accounts();
  expect(Object.entries(accounts).filter(([account]) => /^(studios|pool):/.test(account))).toEqual([]);
  expect(
    Object.entries(accounts).reduce((all, [account, cents]) => (account.startsWith("maker:") ? all - cents : all), 0),
  ).toBe(78_900 + 4_130_000);
  expect([await db.studioLine.count(), await db.poolShare.count(), await db.statement.count()]).toEqual([
    1050, 505, 505,
  ]);
}, 180_000);
