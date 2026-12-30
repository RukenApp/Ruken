import type { PostState } from "../../src/features/creators/ports.ts";
import type { PrismaClient } from "../../src/lib/server/db.ts";

/** Somebody who posts, a maker with a game that is out, called `game`, somebody who looks, and these too. All are grown-ups. */
export async function creatorWorld(db: PrismaClient, ...others: string[]) {
  await db.user.createMany({
    data: ["creator", "maker", "viewer", ...others].map(id => ({
      id,
      name: id,
      email: id + "@example.test",
      adultOn: new Date("2020-01-01"),
    })),
  });
  await db.game.create({
    data: { id: "game", publicId: "testorbit2", name: "Moss Runner", slug: "moss-runner", makerUserId: "maker" },
  });
  await db.gamePull.create({
    data: {
      id: "pull",
      gameId: "game",
      commitSha: "a".repeat(40),
      fileCount: 1,
      totalBytes: 10n,
      connectHosts: [],
      pulledAt: new Date(),
    },
  });
  await db.game.update({
    where: { id: "game" },
    data: {
      state: "live",
      livePullId: "pull",
      oneLine: "A game.",
      playsOn: "phone_and_computer",
      repoFullName: "acme/game",
      ageRating: "age_3",
    },
  });
}

/** Moves a clip on, with all that the database wants beside it. */
export const moveClip = (db: PrismaClient, id: string, to: PostState, at = new Date()) =>
  db.$transaction(async tx => {
    const clip = { where: { postId: id } };
    if (to === "making")
      await tx.fanClipSent.create({
        data: { postId: id, round: (await tx.fanClip.findUniqueOrThrow(clip)).round, at },
      });
    if (to === "waiting")
      await tx.fanClip.update({
        ...clip,
        data: { sizes: [240], encodedAt: at, durationMs: 16_000, width: 720, height: 1280, tries: 1 },
      });
    await tx.creatorPost.update({
      where: { id },
      data: {
        state: to,
        ...(to === "making" && { sentAt: at, why: null }),
        ...(to === "sent_back" && { why: "other" }),
        ...(to === "shown" && { shownAt: at }),
        ...(to === "taken_down" && { why: "other", downAt: at, downById: "maker" }),
        ...(to === "locked" && { lockedAt: at }),
      },
    });
  });

const WAY: Partial<Record<PostState, PostState[]>> = {
  draft: [],
  making: ["making"],
  waiting: ["making", "waiting"],
  failed: ["making", "failed"],
  sent_back: ["making", "waiting", "sent_back"],
  shown: ["making", "waiting", "shown"],
  taken_down: ["making", "waiting", "shown", "taken_down"],
  locked: ["making", "waiting", "shown", "locked"],
  deleted: ["deleted"],
};
let made = 0;
/** A clip of `creator` that came to this state by its own moves. It answers its id. `empty`: a draft that has no file yet. */
export async function clipIn(db: PrismaClient, state: PostState, { empty = false } = {}) {
  const id = "c" + String((made += 1)).padStart(23, "0"),
    at = new Date(),
    file = empty ? { uploads: 0, round: 0 } : { uploads: 1, round: 1, cameAt: at };
  await db.creatorPost.create({
    data: {
      id,
      kind: "clip",
      creatorUserId: "creator",
      gameId: "game",
      state: "draft",
      createdAt: at,
      clip: { create: { ...file, type: "video/mp4", bytes: 1000, says: "Level 4" } },
    },
  });
  for (const to of WAY[state]!) await moveClip(db, id, to);
  return id;
}
