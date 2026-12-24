import { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import type { Month } from "../calendar.ts";
import type { LedgerTx } from "./ledger.ts";
import { stood } from "./months.ts";

/** All amounts are parts of one player's cents, even if the payment changed hands many times. */
interface Player {
  gameId: string;
  playerUserId: string;
  creatorUserId: string;
  studioUserId: string;
  cents: number;
  /** Net taken by earlier player_back and player_again lines. */
  taken: number;
  /** What holds found fake, including what they returned to offset an earlier player_back. */
  fake: number;
  /** The part of that fake money that went to the studio or the makers' pool. */
  elsewhere: number;
}

/** The net amount the player's lines should have taken by now. A reversal never restores play found fake. */
export function settlePlayer({ cents, fake, elsewhere }: Pick<Player, "cents" | "fake" | "elsewhere">, givenBack: boolean): number {
  return (givenBack ? cents : fake) - elsewhere;
}

// Sum lines and holds separately. Joining both to the player at once would multiply them by one another.
const PARTS = Prisma.sql`
  CROSS JOIN LATERAL (
    SELECT coalesce(sum(CASE l.kind WHEN 'player_back' THEN l.cents WHEN 'player_again' THEN -l.cents END), 0)::int AS taken,
      coalesce(sum(l.cents) FILTER (WHERE l.kind IN ('fake', 'fake_pool')), 0)::int AS elsewhere
    FROM "CreatorLine" l WHERE l."gameId" = p."gameId" AND l."playerUserId" = p."playerUserId"
  ) lines
  CROSS JOIN LATERAL (
    SELECT coalesce(sum(part.cents) FILTER (WHERE h.state = 'fake'), 0)::int AS fake,
      coalesce(sum(part.cents) FILTER (WHERE h.state = 'held'), 0)::int AS held
    FROM "CreatorHoldPlayer" part JOIN "MoneyHold" h ON h.id = part."holdId"
    WHERE part."gameId" = p."gameId" AND part."playerUserId" = p."playerUserId"
  ) holds`;

// A creator is here until their account is cleared. The maker gets one last statement for the month of their last day.
const HERE = Prisma.sql`
  NOT EXISTS (SELECT FROM "User" u WHERE u.id IN (p."creatorUserId", p."studioUserId") AND u.status = 'deleted')
  AND NOT EXISTS (SELECT FROM "MoneyLeaving" l JOIN "LedgerPeriod" last_month
    ON last_month.period = to_char(l."lastDay", 'YYYY-MM') AND last_month.state = 'final' WHERE l."userId" = p."studioUserId")`;

/** Under the ledger lock in makeFinal. The latest turn at the time of the final counts, even if it was posted into a later month. */
export async function postCreatorLines(tx: LedgerTx, period: Month, at: Date): Promise<void> {
  const players = await tx.$queryRaw<(Player & { refId: string; givenBack: boolean })[]>(Prisma.sql`
    SELECT p."gameId", p."playerUserId", p."creatorUserId", p."studioUserId", p.cents, lines.*, holds.fake,
      turn.id AS "refId", turn.kind <> 'reversed' AS "givenBack"
    FROM (SELECT DISTINCT ON ("moneyInId") "moneyInId", id, kind FROM "MoneyBack" ORDER BY "moneyInId", turn DESC) turn
    JOIN "PlayerCounted" p ON p."moneyInId" = turn."moneyInId"
    JOIN "LedgerPeriod" prior ON prior.period = p.period AND prior.state = 'final'
    ${PARTS}
    WHERE p.cents > 0 AND p.period < ${period} AND ${HERE}
      AND EXISTS (SELECT FROM "LedgerPeriod" WHERE period = ${period} AND state = 'closed')`);
  const data: Prisma.CreatorLineCreateManyInput[] = [];
  for (const player of players) {
    const delta = settlePlayer(player, player.givenBack) - player.taken;
    if (!delta) continue;
    const { creatorUserId, studioUserId, gameId, playerUserId, refId } = player;
    data.push({ creatorUserId, studioUserId, gameId, playerUserId, refId, period, at,
      kind: delta > 0 ? "player_back" : "player_again", cents: Math.abs(delta) });
  }
  if (data.length) await tx.creatorLine.createMany({ data });
}

/**
 * One wait per counted player. Until their paid days end, keep back only what is still in the payable account.
 * After that, allow for what the next final will take, including a refund asked for in time that hasn't reached
 * the books yet. A reversal never adds to pay ahead of its statement.
 */
export async function payWaits(tx: LedgerTx, people: string[], now: Date): Promise<Map<string, bigint>> {
  const waits = new Map<string, bigint>();
  if (!people.length) return waits;
  type Waiting = Omit<Player, "studioUserId" | "gameId" | "playerUserId"> & { active: boolean; held: number };
  const players = await tx.$queryRaw<Waiting[]>(Prisma.sql`
    SELECT p."creatorUserId", p.cents, lines.*, holds.*, c."periodEnd" > ${now} AS active
    FROM "PlayerCounted" p JOIN "LedgerPeriod" prior ON prior.period = p.period AND prior.state = 'final'
    JOIN "MoneyIn" m ON m.id = p."moneyInId"
    JOIN "MembershipCharge" c ON c.id = m."sourceId"
    ${PARTS}
    WHERE p."creatorUserId" = ANY(${people}) AND p.cents > 0
      AND (c."periodEnd" > ${now} OR (${HERE} AND (
        NOT ${stood()}
        OR EXISTS (SELECT FROM "MembershipRefund" r WHERE r."chargeId" = c.id)
        OR EXISTS (SELECT FROM "MembershipRefundIntent" i WHERE i."chargeId" = c.id)
      )))`);
  for (const player of players) {
    const { creatorUserId, active, held, taken } = player;
    const cents = settlePlayer(player, true) - taken - (active ? held : 0);
    if (cents > 0) waits.set(creatorUserId, (waits.get(creatorUserId) ?? 0n) + BigInt(cents));
  }
  return waits;
}
