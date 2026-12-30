import type { Clock } from "../../../lib/clock.ts";
import { prisma } from "../../../lib/server/db.ts";
import { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import { isAdultOn } from "../../accounts/accounts.ts";
import { apartSql } from "../../people/people.ts";
import { LONGEST_COUNTED_GAP_MS } from "../../play/play.ts";
import { chicagoDay } from "../../record/record.ts";
import { LIMITS } from "../limits.ts";
import type { Live, Place } from "../ports.ts";
import { harmHides, PLACES, type ChannelAnswer, type OpenHarm } from "../states.ts";
import { turn } from "./channels.ts";
import { openHarmOn } from "./posts.ts";
import { STREAMS_SWITCH } from "./settings.ts";

type Tx = Prisma.TransactionClient;
type Playing = { userId: string; gameId: string; session: string };
type Ask = { id: string; place: Place; placeUserId: string; askedAt: Date; linkedAt: Date };
type Details = Pick<Live, "title" | "watching" | "startedAt"> & { seenAt: Date };
type Open = Details & { postId: string; gameId: string };

/**
 * Part of the beat's existing session read (s), before it adds the beat. Only a linked owner needs the two
 * ends of the session's beat index. Count two-minute windows from the first accepted beat, even after a missed one.
 */
export const onAirAtBeat = (userId: string) => (at: Date) => Prisma.sql`
  CASE WHEN s."userId" = ${userId} AND s.basis <> 'playtest'
    AND EXISTS (SELECT FROM "CreatorChannel" c WHERE c."userId" = s."userId" AND c."unlinkedAt" IS NULL)
    THEN (SELECT min(b."receivedAt") IS NULL OR
      floor(extract(epoch FROM (${at}::timestamptz - min(b."receivedAt"))) / 120) >
      floor(extract(epoch FROM (max(b."receivedAt") - min(b."receivedAt"))) / 120)
      FROM "PlayBeat" b WHERE b."sessionId" = s.id)
    ELSE false END`;

/** Repeated after a place answers. A beat before a long absence cannot keep a stream up. */
async function eligible(tx: Tx, { userId, gameId, session }: Playing, clock: Clock) {
  const now = new Date(clock.epochMs()),
    fresh = new Date(+now - LONGEST_COUNTED_GAP_MS);
  const [row] = await tx.$queryRaw<{ adultOn: Date | null; harm: OpenHarm[] }[]>(Prisma.sql`
    SELECT u."adultOn", ${openHarmOn(Prisma.sql`ARRAY(SELECT p.id FROM "CreatorPost" p
      WHERE p."creatorUserId" = u.id AND p.kind = 'stream')`)} AS harm
    FROM "User" u JOIN "Game" g ON g.id = ${gameId}
    WHERE u.id = ${userId} AND u.status = 'active' AND g.state = 'live' AND g."livePullId" IS NOT NULL
      AND (g."releasedAt" IS NULL OR g."releasedAt" <= ${now})
      AND ${apartSql(Prisma.sql`u.id`, Prisma.sql`g."makerUserId"`)}
      AND NOT EXISTS (SELECT FROM "AccountHold" h WHERE h."userId" = u.id AND h."liftedAt" IS NULL AND (h.until IS NULL OR h.until > ${now}))
      AND NOT EXISTS (SELECT FROM "FanClipsOff" f WHERE f."gameId" = g.id)
      AND NOT EXISTS (SELECT FROM "StaffSwitch" w WHERE w.name = ${STREAMS_SWITCH} AND w.off)
      AND NOT EXISTS (SELECT FROM "StreamsStopped" s WHERE s."userId" = u.id AND s."endedAt" IS NULL)
      AND (SELECT b.attentive AND b."receivedAt" >= ${fresh} FROM "PlayBeat" b
        WHERE b."sessionId" = ${session} ORDER BY b."receivedAt" DESC LIMIT 1)`);
  return !!row && isAdultOn(row.adultOn, clock) && !harmHides(row.harm);
}

async function current(tx: Tx, channelId: string) {
  const [open] = await tx.$queryRaw<Open[]>`
    SELECT s."postId", p."gameId", s."startedAt", s."seenAt", s.title, s.watching
    FROM "LiveStream" s JOIN "CreatorPost" p ON p.id = s."postId"
    WHERE s."channelId" = ${channelId} AND s."endedAt" IS NULL AND p.state = 'live' FOR NO KEY UPDATE OF p`;
  return open;
}

async function end(tx: Tx, postId: string, endedAt: Date) {
  await tx.creatorPost.update({ where: { id: postId }, data: { state: "ended" } });
  await tx.liveStream.update({ where: { postId }, data: { endedAt, title: null, watching: null } });
}

/** A new game or a new broadcast gets a new post. A cached answer never moves seenAt forward. */
async function show(
  tx: Tx,
  { userId, gameId }: Playing,
  channelId: string,
  place: Place,
  open: Open | undefined,
  details: Details,
  now: Date,
) {
  const { startedAt, seenAt, title, watching } = details;
  if (open && open.gameId === gameId && +open.startedAt === +startedAt) {
    if (+seenAt > +open.seenAt)
      await tx.liveStream.update({ where: { postId: open.postId }, data: { seenAt, title, watching } });
    return true;
  }
  if (open) await end(tx, open.postId, now);
  const count = await tx.creatorPost.count({
    where: {
      creatorUserId: userId,
      kind: "stream",
      createdAt: { gte: chicagoDay(now).from },
      stream: { place },
    },
  });
  if (count >= LIMITS.streamsADay) return false;
  const post = await tx.creatorPost.create({
    data: { kind: "stream", creatorUserId: userId, gameId, state: "live", createdAt: now, shownAt: now },
  });
  await tx.liveStream.create({ data: { postId: post.id, channelId, place, startedAt, seenAt, title, watching } });
  return true;
}

/** The creator lock also protects an unlink. The first call reserves the minute. Until its answer arrives no other call can use the previous answer. */
export function askNow(playing: Playing, clock: Clock) {
  return prisma().$transaction(async tx => {
    const { userId } = playing;
    await turn(tx, userId);
    const asks: Ask[] = [];
    let live = false;
    if (!(await eligible(tx, playing, clock))) return { asks, live };
    const now = new Date(clock.epochMs()),
      since = new Date(+now - 60_000);
    const rows = await tx.creatorChannel.findMany({ where: { userId, unlinkedAt: null } });
    for (const place of PLACES) {
      const row = rows.find(one => one.place === place);
      if (!row) continue;
      const { id, placeUserId, linkedAt, askedAt, answer } = row;
      if (!askedAt || askedAt <= since) asks.push({ id, place, placeUserId, linkedAt, askedAt: now });
      else if (answer === "live") {
        const open = await current(tx, id);
        if (open && (await show(tx, playing, id, place, open, open, now))) live = true;
      }
    }
    if (asks.length)
      await tx.creatorChannel.updateMany({
        where: { id: { in: asks.map(one => one.id) } },
        data: { askedAt: now, answer: null },
      });
    return { asks, live };
  });
}

export function applyAnswer(
  playing: Playing,
  { ask, answer, stream }: { ask: Ask; answer: ChannelAnswer; stream: Live | null },
  clock: Clock,
) {
  return prisma().$transaction(async tx => {
    await turn(tx, playing.userId);
    const { id, place, askedAt, linkedAt } = ask;
    const channel = await tx.creatorChannel.findFirst({
      where: { id, userId: playing.userId, unlinkedAt: null, linkedAt, askedAt, answer: null },
      select: { goneAt: true },
    });
    if (!channel) return false;
    const now = new Date(clock.epochMs());
    let live = false;
    if (answer !== "down") {
      const open = await current(tx, id);
      if (answer === "live" && stream) {
        if (await eligible(tx, playing, clock))
          live = await show(tx, playing, id, place, open, { ...stream, seenAt: now }, now);
      } else if (open) await end(tx, open.postId, now);
    }
    await tx.creatorChannel.update({
      where: { id },
      data: {
        answer,
        name: stream?.name,
        goneAt: answer === "down" ? undefined : answer === "gone" ? (channel.goneAt ?? now) : null,
      },
    });
    return live;
  });
}
