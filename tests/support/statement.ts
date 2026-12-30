import { createHash } from "node:crypto";
import { toMonth } from "../../src/features/money/calendar.ts";
import type { StatementDocument } from "../../src/features/money/month.ts";
import type { PrismaClient } from "../../src/lib/server/db.ts";
import type { PrismaClient as JourneyClient } from "./generated/prisma/client.ts";

const sorted = (_: string, part: unknown) =>
  part && typeof part === "object" && !Array.isArray(part)
    ? Object.fromEntries(Object.entries(part).sort(([a], [b]) => (a < b ? -1 : 1)))
    : part;

/**
 * A studio's statement of a final month, as making the month final writes it: $8.80 from fans less a fix of $1.00, shared out 60 and 40, or all
 * to its maker. With `games`, each of them also has fees of $1.00 that its sales just paid. It answers the statement's id. A statement is never deleted, so its people have to stay too.
 */
export async function aStatement(
  db: PrismaClient | JourneyClient,
  {
    maker,
    other,
    period,
    finalAt = new Date(),
    games = [],
  }: { maker: string; other?: string; period: string; finalAt?: Date; games?: string[] },
): Promise<string> {
  const month = toMonth(period),
    document: StatementDocument = {
      month,
      makerUserId: maker,
      cents: 780,
      rates: [],
      lines: [
        ...games.flatMap(gameId => [
          { key: "sales:" + gameId, gameId, cents: 100, sales: 1 },
          { key: "fees:" + gameId, gameId, cents: -100 },
        ]),
        { key: "fans", cents: 880, fans: 4 },
        { key: "fix:one", cents: -100, says: "Counted twice", aboutPeriod: month },
      ],
      people: other
        ? [
            { userId: maker, percent: 60, cents: 468 },
            { userId: other, percent: 40, cents: 312 },
          ]
        : [{ userId: maker, percent: 100, cents: 780 }],
    };
  const { ledgerPeriod, statement } = db as PrismaClient;
  await ledgerPeriod.createMany({ data: { period, state: "final", closedAt: finalAt, finalAt }, skipDuplicates: true });
  const { id } = await statement.create({
    data: {
      makerUserId: maker,
      period,
      document: document as object,
      totalsHash: createHash("sha256").update(JSON.stringify(document, sorted)).digest("hex"),
    },
  });
  return id;
}
