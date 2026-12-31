// What becomes of the studios someone leaves.
import { chicagoDayOf } from "../../../lib/clock.ts";
import type { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import { keptRole } from "../teams.ts";
import { lockPostsOf, recountPostsOf } from "./deletion.ts";
import { dropHelperKeys, stopSends } from "./helpers.ts";
import { type AccountTx, heldAt } from "./rows.ts";

/**
 * Closes a studio that nobody runs any more: its team is let go, and its account is deleted by the next hourly run, with no wait and no way
 * back. That run moves the games that are up to Ruken, so players keep them. Whoever calls this holds the studio's account.
 */
export async function closeStudio(tx: AccountTx, studioId: string, now: Date) {
  await tx.studioInvite.deleteMany({ where: { studioId } });
  await tx.studioMember.deleteMany({ where: { studioId } });
  await stopUsing(tx, studioId);
  // After its team, so nobody who is still changing a game leaves their name in it.
  await unsignAll(tx, studioId);
  if (
    !(await tx.user.updateMany({ where: { id: studioId, status: "active" }, data: { status: "pending_deletion" } }))
      .count
  )
    return;
  // It has to be asked for before it is due (SQL: "DeletionRequest" checks).
  await tx.deletionRequest.create({ data: { userId: studioId, requestedAt: new Date(+now - 1), purgeAfter: now } });
  await recountPostsOf(tx, await lockPostsOf(tx, studioId));
}

/** Nobody is left on a studio's team to say yes. What was changed stays in its games, with nobody's name on it. */
export async function unsignAll(tx: AccountTx, studioId: string) {
  await tx.ownerAsk.deleteMany({ where: { game: { makerUserId: studioId } } });
  await tx.gameEdit.deleteMany({ where: { game: { makerUserId: studioId } } });
  await dropHistory(tx, studioId);
}
/** Its history, the keys for it and its sends from GitHub go with a maker: nobody is left to read or use them. */
async function dropHistory(tx: AccountTx, makerId: string) {
  await tx.studioAct.deleteMany({ where: { studioId: makerId } });
  await tx.gameChange.deleteMany({ where: { game: { makerUserId: makerId } } });
  await tx.helperKey.deleteMany({ where: { makerId } });
  await tx.computerSignIn.deleteMany({ where: { makerId } });
  await stopSends(tx, { OR: [{ makerId }, { byId: makerId }] });
}
/** Everyone, or one person, is themselves again wherever they used Ruken as this studio. */
export const stopUsing = (tx: AccountTx, studioId: string, userId?: string) =>
  tx.session.updateMany({ where: { usingId: studioId, userId }, data: { usingId: null } });
/** Takes someone's name off what they changed in a studio's games and did as the studio, as they leave its team. What they changed, and asked an Owner about, stays. */
export async function unsign(tx: AccountTx, studioId: string, userId: string) {
  const game = { makerUserId: studioId };
  // The studio stands in for them, so that someone else changed it is still known.
  await tx.gameEdit.updateMany({ where: { game, byId: userId }, data: { byId: studioId } });
  await tx.ownerAsk.updateMany({ where: { game, byId: userId }, data: { byId: null } });
  await tx.ownerAsk.updateMany({ where: { game, backBy: userId }, data: { backBy: null } });
  await tx.gameChange.updateMany({ where: { game, byId: userId }, data: { byId: null, helper: null } });
  await tx.gameChange.updateMany({ where: { game, okById: userId }, data: { okById: null } });
  await tx.studioAct.updateMany({ where: { studioId, byId: userId }, data: { byId: null } });
  await stopUsing(tx, studioId, userId);
  await dropHelperKeys(tx, userId, studioId);
  await stopSends(tx, { makerId: studioId, byId: userId });
}

/** Not on hold for good. An Owner on a hold that ends keeps their studio through it. */
export const notForGood = { holds: { none: { liftedAt: null, until: null } } } satisfies Prisma.UserWhereInput;
/** Who can be the Owner of a studio: a grown-up who is here and not on hold. */
export const mayOwn = (now: Date) =>
  ({
    status: "active",
    adultOn: { lte: new Date(chicagoDayOf(now.getTime())) },
    holds: { none: heldAt(now) },
  }) satisfies Prisma.UserWhereInput;

/**
 * Takes someone who is being deleted off every team. A studio they alone owned goes to whoever has been on its team the longest and may
 * own it. With nobody, it closes and its games go to Ruken. Another Owner who asked to be deleted counts until they are: they can still come
 * back, and when they don't, this runs for them.
 */
export async function leaveStudios(tx: AccountTx, userId: string, now: Date) {
  await tx.studioInvite.deleteMany({ where: { OR: [{ userId }, { byId: userId }] } });
  const theirs = await tx.studioMember.findMany({
    where: { userId },
    orderBy: { studioId: "asc" },
    select: { studioId: true },
  });
  for (const { studioId } of theirs) {
    // Every change to a team holds the studio's account first.
    await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${studioId} FOR NO KEY UPDATE`;
    const { count } = await tx.studioMember.deleteMany({ where: { studioId, userId } });
    await unsign(tx, studioId, userId);
    if (
      !count ||
      (await tx.studioMember.count({
        where: { studioId, role: "owner", user: { status: { in: ["active", "pending_deletion"] }, ...notForGood } },
      }))
    )
      continue;
    const next = await tx.studioMember.findFirst({
      where: { studioId, user: mayOwn(now) },
      orderBy: [{ joinedAt: "asc" }, { userId: "asc" }],
      select: { userId: true },
    });
    if (next)
      await tx.studioMember.update({
        where: { studioId_userId: { studioId, userId: next.userId } },
        data: { ...keptRole("owner"), handedAt: now },
      });
    else await closeStudio(tx, studioId, now);
  }
}
