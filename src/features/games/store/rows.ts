// What more than one of these files reads of a game: its clip, its folder and who a file is for.
import type { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import { inAsked } from "../../../lib/words/asked.ts";
import { pickChangesWords } from "../../../lib/words/changes/index.ts";
import { pickMakerWords } from "../../../lib/words/maker/index.ts";
import { ladderFolderOf } from "../ladders.ts";

export const words = inAsked(pickMakerWords),
  changesWords = inAsked(pickChangesWords);

export const clip = {
  where: { encodedAt: { not: null }, ladder: { isEmpty: false } },
  orderBy: [{ shape: "desc" as const }, { position: "asc" as const }],
  select: { key: true, ladder: true, durationMs: true },
} satisfies Prisma.Game$clipsArgs;
export const folder = (key: string) => "/media/" + ladderFolderOf(key);
/** A clip that has its sizes: its first picture, and the size to watch it in. */
export const posterOf = (key: string, ladder: number[]) => ({
  poster: folder(key) + "poster.jpg",
  video: folder(key) + String(ladder.find(size => size >= 720) ?? ladder.at(-1)) + ".mp4",
});

export const publicIdOf = (key: string) => key.split("/")[1] ?? "";
/** Where a game shows a clip or a picture to players, once it is live, and where one waits for a check or for the maker to send it. */
export const shows = (key: string) => [
  { bannerKey: key },
  { pictures: { some: { key } } },
  { clips: { some: { key } } },
  { updates: { some: { pictureKey: key, waiting: false } } },
];
export const holds = (key: string) => [
  { heldBannerKey: key },
  { heldPictures: { some: { key } } },
  { heldClips: { some: { key } } },
  { updates: { some: { OR: [{ pictureKey: key }, { heldPictureKey: key }] } } },
];

type Placed = readonly { position: number }[];
/** How many of the pictures that wait go where a game has none now. The others take the place of one. */
export const addedTo = (pictures: Placed, held: Placed) =>
  held.filter(({ position }) => !pictures.some(one => one.position === position)).length;
