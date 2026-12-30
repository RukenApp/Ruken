import { expect, it } from "bun:test";
import { toMonth } from "../../../src/features/money/calendar.ts";
import { payCreators } from "../../../src/features/money/store/creators.ts";
import { inLedger } from "../../../src/features/money/store/ledger.ts";
import { asRequest } from "../../support/books.ts";
import { startTestDatabase } from "../accounts/database.ts";

it("shares 1,000 studios among the creators who brought 50,000 players in less than six seconds", async () => {
  const database = await startTestDatabase(),
    db = database.prisma;
  try {
    // As in final-budget, load the inputs in bulk. All triggers are back on for the timed transaction.
    await db.$transaction(
      async tx => {
        await tx.$executeRaw`SET LOCAL session_replication_role = replica`;
        await tx.$executeRaw`INSERT INTO "LedgerPeriod" ("period", state, "closedAt") VALUES ('2027-03', 'closed', now())`;
        await tx.$executeRaw`INSERT INTO "User" (id, name, email, "updatedAt")
        SELECT id, id, id || '@test.ruken.invalid', now() FROM (
          SELECT 'player-' || n AS id FROM generate_series(1, 50000) n
          UNION ALL SELECT 'maker-' || n FROM generate_series(1, 1000) n
          UNION ALL SELECT 'creator-' || n FROM generate_series(1, 1000) n
        ) people`;
        await tx.$executeRaw`INSERT INTO "Game" (id, "publicId", slug, "makerUserId", name, "updatedAt")
        SELECT 'game-' || n, 'game' || translate(lpad(n::text, 6, '0'), '0123456789', 'abcdefghij'),
          'game-' || n, 'maker-' || n, 'Game', now() FROM generate_series(1, 1000) n`;
        await tx.$executeRaw`INSERT INTO "PoolAsk" (id, "studioUserId", percent, clips, state, "askedAt", "endedAt")
        SELECT id, "makerUserId", 10, 70, 'agreed', '2027-02-01', '2027-02-01' FROM "Game"`;
        await tx.$executeRaw`INSERT INTO "PoolAnswer" ("askId", "userId", answer, "answeredAt")
        SELECT id, "studioUserId", 'yes', "endedAt" FROM "PoolAsk"`;
        await tx.$executeRaw`INSERT INTO "PoolVersion" (id, "studioUserId", "fromPeriod", percent, clips, "askId", at)
        SELECT id, "studioUserId", '2027-03', percent, clips, id, "endedAt" FROM "PoolAsk"`;
        await tx.$executeRaw`INSERT INTO "CreatorPost" (id, kind, "creatorUserId", "gameId", state, "createdAt", "shownAt")
        SELECT 'game-' || n, 'stream', 'creator-' || n, 'game-' || n, 'ended', '2027-03-02', '2027-03-02' FROM generate_series(1, 1000) n`;
        await tx.$executeRaw`INSERT INTO "MembershipCharge" (id, "userId", provider, "providerPaymentId", cents, "periodStart", "periodEnd", "paidAt")
        SELECT id, id, 'fake', id, 999, '2027-03-02', '2027-04-01', '2027-03-02' FROM "User" WHERE id LIKE 'player-%'`;
        await tx.$executeRaw`INSERT INTO "MoneyIn" (id, kind, "sourceId", "paymentId", period, cents, "taxCents", "feeCents", "makersCents", "rukenCents", rules, at)
        SELECT id, 'membership', id, id, '2027-03', 999, 0, 59, 470, 470, 1, "paidAt" FROM "MembershipCharge"`;
        await tx.$executeRaw`INSERT INTO "PlayerBrought" ("gameId", "playerUserId", "postId", at)
        SELECT 'game-' || (1 + n % 1000), 'player-' || n, 'game-' || (1 + n % 1000), '2027-03-03T12:00:00Z' FROM generate_series(1, 50000) n`;
        await tx.$executeRaw`INSERT INTO "PlayDay" (id, day, "userId", "gameId", seconds)
        SELECT "playerUserId", '2027-03-03', "playerUserId", "gameId", 900 FROM "PlayerBrought"`;
      },
      { timeout: 60_000 },
    );
    await db.$executeRaw`ANALYZE`;
    const studios = Array.from({ length: 1000 }, (_, i) => ({
      makerUserId: "maker-" + (i + 1),
      rules: new Set<number>(),
      lines: [{ key: "pool:game-" + (i + 1), gameId: "game-" + (i + 1), cents: 23_500n }],
    }));
    const { PrismaClient } = await import("../../support/generated/prisma/client.ts"),
      { PrismaPg } = await import("@prisma/adapter-pg");
    const logged = new PrismaClient({
      adapter: new PrismaPg({ connectionString: database.url }),
      log: [{ emit: "event", level: "query" }],
    });
    const asked: string[] = [];
    logged.$on("query", ({ query }) => {
      asked.push(query);
    });
    try {
      const elapsed = await asRequest(logged as unknown as typeof db, () =>
        inLedger(async tx => {
          const start = performance.now();
          await payCreators(tx, toMonth("2027-03"), studios, new Set(), new Date("2027-04-10T18:00:00Z"));
          return performance.now() - start;
        }),
      );
      expect(asked.filter(query => query.includes('INSERT INTO "PlayerCounted"'))).toHaveLength(1);
      expect(asked.length).toBeLessThanOrEqual(20);
      console.log(`payCreators: ${elapsed} ms`);
      expect(elapsed).toBeLessThan(6000);
    } finally {
      await logged.$disconnect();
    }
    expect(await db.playerCounted.aggregate({ _count: true, _sum: { cents: true } })).toEqual({
      _count: 50_000,
      _sum: { cents: 2_350_000 },
    });
    expect(await db.creatorStatement.count()).toBe(1000);
  } finally {
    await database.stop();
  }
}, 180_000);
