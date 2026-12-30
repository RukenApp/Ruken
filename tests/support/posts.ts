import type { PrismaClient } from "./generated/prisma/client.ts";

// Posts that people can see, made by their own moves, for tests of what comes after. No post is ever deleted from the database, and neither is
// whoever made one, so each test has people of its own.

/** Somebody over 18. */
export async function grownUp(db: PrismaClient): Promise<string> {
  const id = crypto.randomUUID();
  await db.user.create({
    data: { id, name: "Test Creator", email: id + "@test.ruken.invalid", adultOn: new Date("2000-01-01") },
  });
  return id;
}

/** A clip of this game that is up. It answers its id. */
export async function shownClip(
  db: PrismaClient,
  creatorUserId: string,
  gameId: string,
  at = new Date(),
): Promise<string> {
  const { id } = await db.creatorPost.create({
    data: {
      kind: "clip",
      creatorUserId,
      gameId,
      state: "draft",
      createdAt: at,
      clip: { create: { uploads: 1, round: 1, cameAt: at, type: "video/mp4", bytes: 1000 } },
    },
  });
  await db.$transaction(async tx => {
    await tx.fanClipSent.create({ data: { postId: id, round: 1, at } });
    await tx.creatorPost.update({ where: { id }, data: { state: "making", sentAt: at } });
  });
  await db.fanClip.update({
    where: { postId: id },
    data: { sizes: [240], encodedAt: at, durationMs: 16_000, width: 720, height: 1280, tries: 1 },
  });
  await db.creatorPost.update({ where: { id }, data: { state: "waiting" } });
  await db.creatorPost.update({ where: { id }, data: { state: "shown", shownAt: at } });
  return id;
}

/** The layouts share an append-only upload history. Existing clips predate today's actual upload journeys. */
export function earlierClip(db: PrismaClient, creatorUserId: string, gameId: string) {
  return shownClip(db, creatorUserId, gameId, new Date(Date.now() - 2 * 86_400_000));
}

/** A stream of this game that is on now, on a channel of its own. One person has one channel at each place. */
export async function liveStream(
  db: PrismaClient,
  creatorUserId: string,
  gameId: string,
  place: "twitch" | "kick" = "twitch",
): Promise<string> {
  const at = new Date();
  const channel = await db.creatorChannel.create({
    data: { userId: creatorUserId, place, placeUserId: crypto.randomUUID(), name: "test_plays", linkedAt: at },
  });
  // The post and its stream agree at COMMIT.
  return db.$transaction(async tx => {
    const { id } = await tx.creatorPost.create({
      data: { kind: "stream", creatorUserId, gameId, state: "live", createdAt: at, shownAt: at },
    });
    await tx.liveStream.create({ data: { postId: id, channelId: channel.id, place, startedAt: at, seenAt: at } });
    return id;
  });
}

/** A takedown ends the broadcast and stops the creator in the same transaction. */
export async function stopStream(db: PrismaClient, postId: string) {
  await db.$transaction(async tx => {
    const at = new Date();
    const { creatorUserId } = await tx.creatorPost.update({
      where: { id: postId },
      data: { state: "taken_down", why: "other", downAt: at, downById: "staff" },
    });
    await tx.liveStream.update({ where: { postId }, data: { endedAt: at } });
    await tx.streamsStopped.create({ data: { postId, userId: creatorUserId, at } });
  });
}
