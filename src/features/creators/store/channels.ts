import type { Clock } from "../../../lib/clock.ts";
import { prisma } from "../../../lib/server/db.ts";
import type { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import { heldAt, isAdultOn } from "../../accounts/accounts.ts";
import type { Place } from "../ports.ts";
import { STREAMS_SWITCH } from "./settings.ts";

type Ask = { userId: string; sessionId: string; place: Place; verifier: string; until: Date };
export const remember = (data: Ask & { stateHash: string }) =>
  prisma().channelAsk.create({ data, select: { id: true } });

// One statement, committed even if the session is wrong or the next call fails.
export async function consume(stateHash: string) {
  const [ask] = await prisma().$queryRaw<Ask[]>`DELETE FROM "ChannelAsk" WHERE "stateHash" = ${stateHash}
    RETURNING "userId", "sessionId", place, verifier, until`;
  return ask;
}

const own = (tx: Prisma.TransactionClient, userId: string, place: Place) =>
  tx.creatorChannel.findFirst({ where: { userId, place, unlinkedAt: null }, select: { id: true, goneAt: true } });
export const linked = async (userId: string, place: Place) => (await own(prisma(), userId, place))?.goneAt === null;

export async function streamsHidden(userId: string) {
  const [stop, setting] = await Promise.all([
    prisma().streamsStopped.findFirst({ where: { userId, endedAt: null }, select: { postId: true } }),
    prisma().staffSwitch.findUnique({ where: { name: STREAMS_SWITCH }, select: { off: true } }),
  ]);
  return !!stop || !!setting?.off;
}

/** Only the names used in this person's studio. No id there, or hidden channel. */
export async function myChannels(userId: string) {
  const rows = await prisma().creatorChannel.findMany({
    where: { userId, unlinkedAt: null },
    select: { place: true, name: true, goneAt: true },
  });
  const at = (place: Place) => {
    const row = rows.find(one => one.place === place);
    return row ? { name: row.name, gone: row.goneAt !== null } : null;
  };
  return { twitch: at("twitch"), kick: at("kick") };
}

export const turn = (tx: Prisma.TransactionClient, userId: string) =>
  tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`fan-clips:${userId}`}, 0))`;

export function keepChannel(userId: string, place: Place, who: { id: string; name: string }, clock: Clock) {
  return prisma().$transaction(async tx => {
    await turn(tx, userId);
    // The first two yeses may be from different people, before there's even a channel row to lock.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`channel:${place}:${who.id}`}, 0))`;
    const linkedAt = new Date(clock.epochMs());
    const person = await tx.user.findFirst({
      where: { id: userId, status: "active", holds: { none: heldAt(linkedAt) } },
      select: { adultOn: true },
    });
    if (!person || !isAdultOn(person.adultOn, clock)) return "stale" as const;
    const current = await own(tx, userId, place);
    const [row] = await tx.$queryRaw<{ id: string; userId: string; unlinkedAt: Date | null }[]>`
      SELECT id, "userId", "unlinkedAt" FROM "CreatorChannel"
      WHERE place = ${place} AND "placeUserId" = ${who.id} FOR NO KEY UPDATE`;
    // Only the sweep knows when the seven days AND any open case are over.
    if (row && row.userId !== userId) return row.unlinkedAt ? ("kept" as const) : ("taken" as const);
    const name = who.name;
    if (current) {
      // A fresh yes can recover a missing channel, never replace a different linked one.
      if (!current.goneAt || current.id !== row?.id) return "stale" as const;
      await tx.creatorChannel.update({
        where: { id: current.id },
        data: { name, askedAt: null, answer: null, goneAt: null },
      });
    } else if (row)
      await tx.creatorChannel.update({ where: { id: row.id }, data: { linkedAt, name, unlinkedAt: null } });
    else await tx.creatorChannel.create({ data: { userId, place, placeUserId: who.id, linkedAt, name } });
    return "linked" as const;
  });
}

export function unlink(userId: string, place: Place, clock: Clock) {
  return prisma().$transaction(async tx => {
    await turn(tx, userId);
    const channel = await own(tx, userId, place);
    if (!channel) return false;
    const at = new Date(clock.epochMs());
    // Hold posts in order before touching LiveStream and finally CreatorChannel. A stop belongs to the person and survives either change.
    const posts = await tx.$queryRaw<{ id: string; state: "live" | "locked" }[]>`
      SELECT p.id, p.state FROM "CreatorPost" p JOIN "LiveStream" s ON s."postId" = p.id
      WHERE s."channelId" = ${channel.id} AND p.state IN ('live', 'locked') ORDER BY p.id FOR NO KEY UPDATE OF p`;
    for (const { id, state } of posts) {
      if (state === "locked") await tx.lockedPostDeleted.createMany({ data: { postId: id, at }, skipDuplicates: true });
      else {
        await tx.creatorPost.update({ where: { id }, data: { state: "ended" } });
        await tx.liveStream.update({ where: { postId: id }, data: { endedAt: at, title: null, watching: null } });
      }
    }
    await tx.creatorChannel.update({
      where: { id: channel.id },
      data: { unlinkedAt: at, askedAt: null, goneAt: null, answer: null },
    });
    return true;
  });
}
