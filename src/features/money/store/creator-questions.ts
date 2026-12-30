import { chicagoDayOf, systemClock, type Clock } from "../../../lib/clock.ts";
import { prisma } from "../../../lib/server/db.ts";
import { createRateLimiter } from "../../../lib/server/rate-limit.ts";
import { asksUntil } from "../calendar.ts";
import { heldId, type AskedLine } from "../questions.ts";
import { creatorFields, readCreator } from "./creator-earned.ts";
import { usedToday } from "./questions.ts";

export const takeCreatorQuestion = (userId: string, clock: Clock = systemClock) =>
  createRateLimiter(prisma(), clock).hit("api:money:creator-questions:" + userId, { max: 20, windowMs: 60 * 60_000 });

export function askCreator(
  userId: string,
  statementId: string,
  lineKey: string,
  says: string,
  clock: Clock = systemClock,
) {
  return prisma().$transaction(async (tx): Promise<AskedLine | null> => {
    const [there] = await tx.$queryRaw<
      { id: string }[]
    >`SELECT id FROM "User" WHERE id = ${userId} AND status = 'active' FOR NO KEY UPDATE`;
    const row =
      there &&
      (await tx.creatorStatement.findFirst({
        where: { id: statementId, creatorUserId: userId, ledgerPeriod: { state: "final" } },
        select: { ...creatorFields, ledgerPeriod: { select: { finalAt: true } } },
      }));
    if (!row?.ledgerPeriod.finalAt) return null;
    const doc = readCreator(row),
      id = heldId(lineKey);
    if (
      id === null
        ? !doc.lines.some(line => line.key === lineKey)
        : !(await tx.moneyHold.count({
            where: { id, studioUserId: userId, period: row.period, state: "held", creator: { isNot: null } },
          }))
    )
      return null;
    const waits = await tx.creatorQuestion.findFirst({
      where: { statementId, lineKey, userId, answeredAt: null },
      select: { says: true },
    });
    if (waits) return waits.says === says ? "sent" : "asked";
    const now = new Date(clock.epochMs()),
      today = chicagoDayOf(+now);
    if (today > asksUntil(chicagoDayOf(+row.ledgerPeriod.finalAt))) return "late";
    if (await usedToday(tx, userId, today)) return "many";
    await tx.creatorQuestion.create({ data: { statementId, lineKey, userId, says, askedAt: now } });
    return "sent";
  });
}
