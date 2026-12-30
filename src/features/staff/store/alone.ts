import { prisma } from "../../../lib/server/db.ts";
import type { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import { whole } from "../../../lib/whole.ts";
import { selvesOfAll } from "../../accounts/accounts.ts";
import { ownOf, type Whose } from "../../actions/actions.ts";
import { may, type Power } from "../jobs.ts";

/**
 * Whether nobody else on staff could decide this case: someone at work, whose account is active, with one of `powers`, by job or
 * by tick, for whom the case is not their own too. Without that last part, a game of the Owner's that the only Checker reported
 * would stay open for good.
 * A second yes asks the same, with whoever asked as a reporter and the member it is about as the writer.
 * `solo` in `locals.staff` counts only the Owner and Leads. It chooses words on a page and decides nothing.
 */
export async function aloneWith(
  powers: readonly Power[],
  whose: Whose,
  db: Prisma.TransactionClient = prisma(),
): Promise<boolean> {
  const can = await atWork(db),
    able = [...new Set(powers.flatMap(can))],
    selves = await selvesOfAll(able, db);
  return able.every(userId => ownOf(whose, selves.get(userId)!));
}

/** Everyone at work with an active account, by what they may do. */
export async function atWork(db: Prisma.TransactionClient = prisma()): Promise<(power: Power) => string[]> {
  const team = (
    await db.staffMember.findMany({
      where: { endedAt: null, pausedAt: null, user: { status: "active" } },
      select: { userId: true, job: true, user: { select: { staffTicks: { select: { room: true } } } } },
    })
  ).filter(row => whole(row, "user"));
  return power =>
    team
      .filter(({ job, user }) =>
        may(
          job,
          user.staffTicks.map(({ room }) => room),
          power,
        ),
      )
      .map(({ userId }) => userId);
}
