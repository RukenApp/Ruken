// The files of an account that goes: which of them others still need.
import type { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import { takeFile } from "../../record/record.ts";
import type { AccountDatabase } from "./rows.ts";

const keyed = { select: { key: true } };
const pictured = {
  id: true,
  bannerKey: true,
  heldBannerKey: true,
  clips: keyed,
  heldClips: keyed,
  pictures: keyed,
  heldPictures: keyed,
  updates: { select: { waiting: true, pictureKey: true, heldPictureKey: true } },
  extras: { select: { pictureKey: true } },
} satisfies Prisma.GameSelect;
type Pictured = Prisma.GameGetPayload<{ select: typeof pictured }>;
type Keys = (string | null)[];
/** The files a game shows, and those that only wait on it. */
const shownOn = (game: Pictured): Keys => [
  game.bannerKey,
  ...[...game.clips, ...game.pictures].map(row => row.key),
  ...game.updates.map(update => (update.waiting ? null : update.pictureKey)),
  ...game.extras.map(extra => extra.pictureKey),
];
const waitingOn = (game: Pictured): Keys => [
  game.heldBannerKey,
  ...[...game.heldClips, ...game.heldPictures].map(row => row.key),
  ...game.updates.flatMap(update => [update.heldPictureKey, update.waiting ? update.pictureKey : null]),
];

/**
 * The files that only wait on this person's live games, and the pictures of those games' extra drafts, each with its game. None is up, on
 * another game or in a case of a locked file: a change to an extra that keeps its picture has the accepted one's key. A case that the Owner
 * closed as no harm keeps no file: what came back to waiting goes like all else that waits.
 */
async function heldFiles(prisma: AccountDatabase, makerUserId: string): Promise<{ key: string; gameId: string }[]> {
  const live = await prisma.game.findMany({ where: { makerUserId, state: "live" }, select: pictured });
  const ids = live.map(game => game.id);
  const drafts = await prisma.extraDraft.findMany({
    where: { gameId: { in: ids } },
    select: { gameId: true, pictureKey: true },
  });
  const waits = [
    ...live.flatMap(game => waitingOn(game).map(key => ({ key, gameId: game.id }))),
    ...drafts.map(({ pictureKey: key, gameId }) => ({ key, gameId })),
  ];
  const held = new Map(waits.flatMap(({ key, gameId }) => (key === null ? [] : [[key, gameId] as const])));
  if (!held.size) return [];
  const named = { in: [...held.keys()] },
    some = { some: { key: named } };
  const others = await prisma.game.findMany({
    select: pictured,
    where: {
      id: { notIn: ids },
      OR: [
        { bannerKey: named },
        { heldBannerKey: named },
        { clips: some },
        { heldClips: some },
        { pictures: some },
        { heldPictures: some },
        { updates: { some: { OR: [{ pictureKey: named }, { heldPictureKey: named }] } } },
        { extras: { some: { pictureKey: named } } },
      ],
    },
  });
  const otherDrafts = await prisma.extraDraft.findMany({
    where: { gameId: { notIn: ids }, pictureKey: named },
    select: { pictureKey: true },
  });
  const cases = await prisma.childSafetyCase.findMany({
    where: { notHarmAt: null, OR: [{ key: named }, { lockedKey: named }] },
    select: { key: true, lockedKey: true },
  });
  const used = new Set([
    ...live.flatMap(shownOn),
    ...others.flatMap(game => [...shownOn(game), ...waitingOn(game)]),
    ...otherDrafts.map(draft => draft.pictureKey),
    ...cases.flatMap(found => [found.key, found.lockedKey]),
  ]);
  return [...held].flatMap(([key, gameId]) => (used.has(key) ? [] : [{ key, gameId }]));
}
/**
 * Deletes a file that `heldFiles` found, unless it was locked since. Its game is held as a lock holds it, so none lands between the
 * question and the end of `remove`. The file leaves its game first, so a lock that waited finds it gone and opens no case about a file
 * that isn't there. When `remove` fails it is back in its game, and the next run finds it again.
 */
export const unlessLocked = (
  prisma: AccountDatabase,
  { key, gameId }: { key: string; gameId: string },
  remove: () => Promise<void>,
) =>
  prisma.$transaction(
    async tx => {
      // Anyone's like or new play names the game, and FOR UPDATE would make them wait for the bucket.
      await tx.$queryRaw`SELECT id FROM "Game" WHERE id = ${gameId} FOR NO KEY UPDATE`;
      if (await tx.childSafetyCase.count({ where: { key, notHarmAt: null } })) return;
      await takeFile(tx, key, gameId);
      await remove();
    },
    { maxWait: 10_000, timeout: 30_000 },
  );

export async function accountFiles(prisma: AccountDatabase, userId: string) {
  const page = await prisma.makerPage.findUnique({
    where: { userId },
    select: { photoKey: true, extra: { select: { bannerKey: true } } },
  });
  // A link's key is the link's id and names no object, so only pictures and banners are asked for.
  const checks = await prisma.mediaCheck.findMany({
    where: { ownerId: userId, kind: { in: ["photo", "banner"] } },
    select: { key: true },
  });
  return {
    checkedKeys: checks.map(check => check.key),
    photoKey: page?.photoKey,
    bannerKey: page?.extra?.bannerKey,
    held: await heldFiles(prisma, userId),
  };
}
