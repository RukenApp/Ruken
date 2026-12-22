import { prisma } from "../../../lib/server/db.ts";
import type { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import { may, type Power } from "../jobs.ts";

/**
 * Whether nobody else active on staff has `power`, by job or by tick, so a case of this person's own has nobody else to go to.
 * `solo` in `locals.staff` is another question: it asks only for a second person who could answer an ask.
 */
export async function aloneWith(power: Power, userId: string, db: Prisma.TransactionClient = prisma()): Promise<boolean> {
  const others = await db.staffMember.findMany({ where: { endedAt: null, pausedAt: null, userId: { not: userId } },
    select: { job: true, user: { select: { staffTicks: { select: { room: true } } } } } });
  return !others.some(({ job, user }) => may(job, user.staffTicks.map(({ room }) => room), power));
}
