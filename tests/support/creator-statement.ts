import { hashOf } from "../../src/features/money/store/ledger.ts";
import type { PrismaClient } from "../../src/lib/server/db.ts";
import type { PrismaClient as JourneyClient } from "./generated/prisma/client.ts";

export async function creatorMonth(
  client: PrismaClient | JourneyClient,
  creatorUserId: string,
  period: string | null,
  studioUserId: string,
  gameId: string,
  at = new Date(),
) {
  const db = client as PrismaClient;
  if (period) await db.ledgerPeriod.create({ data: { period, state: "closed", closedAt: at } });
  else {
    // A fresh month even when browsers share one journey database. A final can never be reopened.
    for (let year = 1600; year < 1800 && !period; year++) {
      const candidate = year + "-01";
      const { count } = await db.ledgerPeriod.createMany({
        data: { period: candidate, state: "closed", closedAt: at },
        skipDuplicates: true,
      });
      if (count) period = candidate;
    }
    if (!period) throw new Error("No unused statement month");
  }
  const document = {
    creatorUserId,
    month: period,
    cents: 1700,
    lines: [
      { key: "clips:" + studioUserId + ":" + gameId, studioUserId, gameId, players: 11, cents: 1800 },
      { key: "players-back", players: "few", cents: -150 },
      { key: "players-again", players: "few", cents: 50 },
    ],
  };
  const { id } = await db.creatorStatement.create({
    data: { creatorUserId, period, document, totalsHash: hashOf(document), at },
  });
  await db.ledgerPeriod.update({ where: { period }, data: { state: "final", finalAt: at } });
  return id;
}
