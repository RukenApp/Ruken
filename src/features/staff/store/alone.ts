import { prisma } from "../../../lib/server/db.ts";
import type { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import { ownOf, type Whose } from "../../actions/actions.ts";
import { may, type Power } from "../jobs.ts";

/**
 * Whether nobody else on staff could decide this case: someone at work, whose account is active, with one of `powers`, by job or
 * by tick, for whom the case is not their own too. Without that last part, a game of the Owner's that the only Checker reported
 * would stay open for good.
 * `solo` in `locals.staff` is another question: it asks only for a second person who could answer an ask.
 */
export async function aloneWith(powers: readonly Power[], whose: Whose, db: Prisma.TransactionClient = prisma()): Promise<boolean> {
  const team = await db.staffMember.findMany({ where: { endedAt: null, pausedAt: null, user: { status: "active" } },
    select: { userId: true, job: true, user: { select: { staffTicks: { select: { room: true } } } } } });
  return !team.some(({ userId, job, user }) =>
    !ownOf(whose, userId) && powers.some(power => may(job, user.staffTicks.map(({ room }) => room), power)));
}
