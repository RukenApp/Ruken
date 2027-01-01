// A game's files: who may see one, and those a look holds.
import { fileIdOf } from "../../../lib/files/file-id.ts";
import type { FileStore } from "../../../lib/files/store.ts";
import { prisma } from "../../../lib/server/db.ts";
import type { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import { editsAs, type Viewer } from "../../accounts/accounts.ts";
import { mustStay } from "../../record/record.ts";
import { deleteLadderOf, isClipKey } from "../ladders.ts";
import { holds, publicIdOf, shows } from "./rows.ts";

/**
 * Where a game's store has a picture: on an extra, also one that was taken out, and on what its maker works on. Who may load one of
 * those is for the store to say, so `pictureAccess` doesn't ask here.
 */
const sells = (key: string) => [
  { extras: { some: { pictureKey: key } } },
  { extraDrafts: { some: { pictureKey: key } } },
];

// A file can exist before its transaction commits, or after a cleanup fails.
// Only a published reference makes a picture public.
/** `staff` is a staff session whose job looks at games. A member's own sign-in opens nothing here, whoever they are. */
export async function pictureAccess(
  key: string,
  viewer: Viewer | null,
  staff = false,
): Promise<"public" | "private" | null> {
  const publicId = publicIdOf(key);
  const published = await prisma().game.findFirst({
    where: { publicId, state: "live", OR: shows(key) },
    select: { id: true },
  });
  if (published) return "public";
  if (!viewer && !staff) return null;
  const preview = await prisma().game.findFirst({
    where: {
      publicId,
      ...(staff ? {} : { makerUserId: { in: editsAs(viewer!) } }),
      OR: [...shows(key), ...holds(key)],
    },
    select: { id: true },
  });
  return preview ? "private" : null;
}

/** The game that has this clip or picture now, wherever in it or in its store, and who made the game. */
export const gameOfFile = (key: string, db: Prisma.TransactionClient = prisma()) =>
  db.game.findFirst({
    where: {
      publicId: publicIdOf(key),
      state: { not: "thrown_away" },
      OR: [...shows(key), ...holds(key), ...sells(key)],
    },
    select: { id: true, makerUserId: true },
  });

/**
 * The key of the clip or picture with this id (`fileIdOf`) and its game, or null when no game has it any more. `sentAt` is when it came,
 * which nothing says of a banner or of an extra's picture, and `isUp` whether players have it now.
 */
export async function fileById(
  id: string,
  db: Prisma.TransactionClient = prisma(),
): Promise<{ key: string; gameId: string; sentAt: Date | null; isUp: boolean } | null> {
  const key = { contains: id.slice(11) },
    file = { where: { key }, select: { key: true, createdAt: true } },
    sold = { where: { pictureKey: key }, select: { pictureKey: true } };
  const game = await db.game.findFirst({
    where: { publicId: id.slice(0, 10), state: { not: "thrown_away" } },
    select: {
      id: true,
      state: true,
      bannerKey: true,
      heldBannerKey: true,
      clips: file,
      heldClips: file,
      pictures: file,
      heldPictures: file,
      extras: sold,
      extraDrafts: sold,
      updates: {
        where: { OR: [{ pictureKey: key }, { heldPictureKey: key }] },
        select: { pictureKey: true, heldPictureKey: true, waiting: true },
      },
    },
  });
  if (!game) return null;
  const { clips, heldClips, pictures, heldPictures, updates, extras, extraDrafts } = game,
    rows = [...clips, ...pictures, ...heldClips, ...heldPictures];
  const out = [
    game.bannerKey,
    ...updates.map(post => (post.waiting ? null : post.pictureKey)),
    ...extras.map(extra => extra.pictureKey),
    ...[...clips, ...pictures].map(row => row.key),
  ];
  const found = [
    ...out,
    game.heldBannerKey,
    ...updates.flatMap(post => [post.pictureKey, post.heldPictureKey]),
    ...extraDrafts.map(draft => draft.pictureKey),
    ...rows.map(row => row.key),
  ].find(one => one && fileIdOf(one) === id);
  return found
    ? {
        key: found,
        gameId: game.id,
        sentAt: rows.find(row => row.key === found)?.createdAt ?? null,
        isUp: game.state === "live" && out.includes(found),
      }
    : null;
}

/**
 * What makers put in their games since then, and whose each is. `ready` is false for a clip that has no sizes yet, however long ago it came.
 * A picture that only news has is new when the news last changed, and one of an extra when its maker last changed what they work on, or
 * when a person let it in. A banner has no time of its own: one that waits for a check is always among them, and one that is in the game is
 * while the game changed since then.
 */
export async function newFiles(since: Date, db = prisma()) {
  const made = { OR: [{ encodedAt: null }, { encodedAt: { gte: since } }] },
    added = { createdAt: { gte: since } };
  const clip = { where: made, select: { key: true, encodedAt: true } },
    picture = { where: added, select: { key: true } };
  const news = { updatedAt: { gte: since }, OR: [{ pictureKey: { not: null } }, { heldPictureKey: { not: null } }] };
  const sold = { pictureKey: { not: null }, acceptedAt: { gte: since } },
    drafted = { pictureKey: { not: null }, updatedAt: { gte: since } };
  const games = await db.game.findMany({
    where: {
      state: { not: "thrown_away" },
      OR: [
        { clips: { some: made } },
        { heldClips: { some: made } },
        { pictures: { some: added } },
        { heldPictures: { some: added } },
        { updates: { some: news } },
        { extras: { some: sold } },
        { extraDrafts: { some: drafted } },
        { heldBannerKey: { not: null } },
        { bannerKey: { not: null }, updatedAt: { gte: since } },
      ],
    },
    select: {
      bannerKey: true,
      heldBannerKey: true,
      updatedAt: true,
      maker: { select: { id: true, adultOn: true } },
      clips: clip,
      heldClips: clip,
      pictures: picture,
      heldPictures: picture,
      updates: { where: news, select: { pictureKey: true, heldPictureKey: true } },
      extras: { where: sold, select: { pictureKey: true } },
      extraDrafts: { where: drafted, select: { pictureKey: true } },
    },
  });
  return games.flatMap(
    ({
      bannerKey,
      heldBannerKey,
      updatedAt,
      maker,
      clips,
      heldClips,
      pictures,
      heldPictures,
      updates,
      extras,
      extraDrafts,
    }) => [
      ...[...clips, ...heldClips].map(({ key, encodedAt }) => ({ key, maker, ready: !!encodedAt })),
      ...[
        ...new Set([
          ...[...pictures, ...heldPictures].map(({ key }) => key),
          ...updates.flatMap(post => [post.pictureKey, post.heldPictureKey]),
          ...[...extras, ...extraDrafts].map(({ pictureKey }) => pictureKey),
          heldBannerKey,
          updatedAt >= since ? bannerKey : null,
        ]),
      ].flatMap(key => (key ? [{ key, maker, ready: true }] : [])),
    ],
  );
}

/** Holds a game until the transaction ends, so nothing in it is added, sent, let in or taken away meanwhile. */
export const holdGame = (tx: Prisma.TransactionClient, id: string) =>
  tx.$queryRaw`SELECT id FROM "Game" WHERE id = ${id} FOR UPDATE`;
/** The same for the game that this file was put in, whatever became of either. Answers the game when it has the file now. */
export async function holdGameOf(tx: Prisma.TransactionClient, key: string) {
  await tx.$queryRaw`SELECT id FROM "Game" WHERE "publicId" = ${publicIdOf(key)} FOR UPDATE`;
  return gameOfFile(key, tx);
}
/**
 * Deletes a clip or a picture that left its game, unless it must stay (`mustStay`), and answers whether it does. Its game is held, so one
 * that was locked by mistake and is back in it isn't deleted. A clip's sizes go either way: anyone is served those, and the encoder can
 * have made them again while the clip was taken out. Nothing new can name this file, so what only names the game, as a like or a new
 * play does, needn't wait for the bucket.
 */
export const dropRemoved = (key: string, files: FileStore, now: Date) =>
  prisma().$transaction(
    async tx => {
      await tx.$queryRaw`SELECT id FROM "Game" WHERE "publicId" = ${publicIdOf(key)} FOR NO KEY UPDATE`;
      if (await gameOfFile(key, tx)) return false;
      const stays = (await mustStay(files, [key], now, tx)).size > 0;
      if (!stays) await files.delete(key);
      if (isClipKey(key)) await deleteLadderOf(files, key);
      return stays;
    },
    { maxWait: 10_000, timeout: 30_000 },
  );
