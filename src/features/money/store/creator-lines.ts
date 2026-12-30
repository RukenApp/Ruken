import { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import type { Month } from "../calendar.ts";
import type { LedgerLine, LedgerTx } from "./ledger.ts";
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
export function settlePlayer(
  { cents, fake, elsewhere }: Pick<Player, "cents" | "fake" | "elsewhere">,
  givenBack: boolean,
): number {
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
const MAKER_HERE = Prisma.sql`
  NOT EXISTS (SELECT FROM "User" u WHERE u.id = p."studioUserId" AND u.status = 'deleted')
  AND NOT EXISTS (SELECT FROM "MoneyLeaving" l JOIN "LedgerPeriod" last_month
    ON last_month.period = to_char(l."lastDay", 'YYYY-MM') AND last_month.state = 'final' WHERE l."userId" = p."studioUserId")`;
const HERE = Prisma.sql`${MAKER_HERE} AND NOT EXISTS (SELECT FROM "User" u WHERE u.id = p."creatorUserId" AND u.status = 'deleted')`;

/** The row of a player is per game. The tap itself may have aged out by the time staff look. */
export const playersToHold = (tx: LedgerTx, creator: string, studio: string, month: Month) =>
  tx.$queryRaw<
    {
      gameId: string;
      playerUserId: string;
      cents: number;
      held: number;
      left: number;
      made: Date;
      came: Date | null;
    }[]
  >(Prisma.sql`
  SELECT p."gameId", p."playerUserId", p.cents, holds.held, u."createdAt" AS made, b.at AS came,
    p.cents - greatest(holds.fake, lines.taken + lines.elsewhere) AS "left"
  FROM "PlayerCounted" p JOIN "LedgerPeriod" l ON l.period = p.period AND l.state = 'final'
  JOIN "User" u ON u.id = p."playerUserId"
  LEFT JOIN "PlayerBrought" b ON b."gameId" = p."gameId" AND b."playerUserId" = p."playerUserId"
  ${PARTS}
  WHERE p."creatorUserId" = ${creator} AND p."studioUserId" = ${studio} AND p.period = ${month}
  ORDER BY p."playerUserId", p."gameId"`);

/** Read while this hold is still open, so holds.fake counts previous findings only. */
export async function fakeCreator(tx: LedgerTx, id: string, period: Month, at: Date, studioFake: boolean) {
  const players = await tx.$queryRaw<(Player & { here: boolean })[]>(Prisma.sql`
    SELECT p."gameId", p."playerUserId", p."creatorUserId", p."studioUserId", part.cents, lines.*, holds.fake, (${MAKER_HERE}) AS here
    FROM "CreatorHoldPlayer" part JOIN "PlayerCounted" p USING ("gameId", "playerUserId")
    ${PARTS} WHERE part."holdId" = ${id}`);
  const moves: LedgerLine[] = [],
    data: Prisma.CreatorLineCreateManyInput[] = [];
  for (const player of players) {
    const { gameId, playerUserId, creatorUserId, studioUserId, here } = player;
    const returned = Math.min(player.cents, player.taken - (player.fake - player.elsewhere));
    if (returned) moves.push([`maker:${creatorUserId}:payable`, -BigInt(returned)]);
    const cents = player.cents - returned;
    if (!cents) continue;
    const pool = studioFake || !here;
    moves.push([pool ? `pool:premium:${period}` : `studios:${period}`, -BigInt(cents)]);
    data.push({
      gameId,
      playerUserId,
      creatorUserId,
      studioUserId,
      cents,
      refId: id,
      period,
      at,
      kind: pool ? "fake_pool" : "fake",
    });
  }
  // The line trigger needs the ending before the lines. The caller does both under the same ledger lock.
  return { moves, data };
}

export async function postFake(tx: LedgerTx, data: Prisma.CreatorLineCreateManyInput[]) {
  if (data.length) await tx.creatorLine.createMany({ data });
}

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
    data.push({
      creatorUserId,
      studioUserId,
      gameId,
      playerUserId,
      refId,
      period,
      at,
      kind: delta > 0 ? "player_back" : "player_again",
      cents: Math.abs(delta),
    });
  }
  if (data.length) await tx.creatorLine.createMany({ data });
}

/**
 * One wait per counted player. Until their paid days end, keep back only what is still in the payable account.
 * After that, allow for what the next final will take, including a refund asked for in time that hasn't reached
 * the books yet. A reversal never adds to pay ahead of its statement.
 */
export async function payWaits(tx: LedgerTx, people: string[], now: Date): Promise<Map<string, bigint>> {
  return (await groupedWaits(tx, people, now, "creatorUserId")).waits;
}

export function waitsByMonth(tx: LedgerTx, userId: string, now: Date) {
  return groupedWaits(tx, [userId], now, "period");
}

async function groupedWaits(tx: LedgerTx, people: string[], now: Date, by: "creatorUserId" | "period") {
  const waits = new Map<string, bigint>(),
    ends = new Map<string, Date>();
  if (!people.length) return { waits, ends };
  type Waiting = Omit<Player, "studioUserId" | "gameId" | "playerUserId"> & {
    held: number;
    period: string;
    periodEnd: Date;
    waiting: boolean;
  };
  const waiting = Prisma.sql`(c."periodEnd" > ${now} OR NOT ${stood()}
    OR EXISTS (SELECT FROM "MembershipRefund" r WHERE r."chargeId" = c.id)
    OR EXISTS (SELECT FROM "MembershipRefundIntent" i WHERE i."chargeId" = c.id))`;
  const players = await tx.$queryRaw<Waiting[]>(Prisma.sql`
    SELECT p."creatorUserId", p.period, p.cents, lines.*, holds.*, c."periodEnd",
      ${by === "period" ? waiting : Prisma.sql`true`} AS waiting
    FROM "PlayerCounted" p JOIN "LedgerPeriod" prior ON prior.period = p.period AND prior.state = 'final'
    JOIN "MoneyIn" m ON m.id = p."moneyInId"
    JOIN "MembershipCharge" c ON c.id = m."sourceId"
    ${PARTS}
    WHERE p."creatorUserId" = ANY(${people}) AND p.cents > 0
      AND p.cents - lines.elsewhere - lines.taken > 0 AND ${HERE}
      AND ${by === "period" ? Prisma.sql`true` : waiting}`);
  for (const player of players) {
    const { held, taken } = player,
      key = player[by];
    // Once the wait ends, a list made before it ended still cannot have included this money.
    if (by === "period" && player.cents > player.fake && (!ends.has(key) || player.periodEnd > ends.get(key)!))
      ends.set(key, player.periodEnd);
    if (!player.waiting) continue;
    const cents = Math.max(0, settlePlayer(player, true) - taken - held);
    if (cents > 0) waits.set(key, (waits.get(key) ?? 0n) + BigInt(cents));
  }
  return { waits, ends };
}
