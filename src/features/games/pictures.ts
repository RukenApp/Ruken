import { deleteRemoved, keepForUndo } from "./undo.ts";
import { systemClock, type Clock } from "../../lib/clock.ts";
import { cleanPicture } from "../../lib/files/picture.ts";
import type { FileStore } from "../../lib/files/store.ts";
import { asked, inAsked } from "../../lib/words/asked.ts";
import { pickMakerWords } from "../../lib/words/maker/index.ts";
import { GameError } from "./fields.ts";
import { isHeld, nextPosition, PICTURES_MOST, randomKey, storeUpload, uploadBytes } from "./media.ts";
import type { MakerGame } from "./ports.ts";
import { mayTakeOut, mediaRepository } from "./repository.ts";

const w = inAsked(language => pickMakerWords(language).media);
/** What a picture is of is kept, and everyone gets the same. */
const inEnglish = pickMakerWords("en").media;
export const PICTURE_MAX_BYTES = 5_000_000;

function header(bytes: Uint8Array) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const size = bytes.length;
  if (
    size >= 24 &&
    v.getUint32(0) === 0x89504e47 &&
    v.getUint32(4) === 0x0d0a1a0a &&
    v.getUint32(8) === 13 &&
    v.getUint32(12) === 0x49484452
  ) {
    return { ext: "png", contentType: "image/png", width: v.getUint32(16), height: v.getUint32(20) };
  }
  if (size >= 4 && v.getUint16(0) === 0xffd8) {
    for (let at = 2; at + 4 <= size && bytes[at] === 255;) {
      if (bytes[at + 1] === 255) {
        at++;
        continue;
      }
      const marker = v.getUint8(at + 1);
      const length = v.getUint16(at + 2);
      if (length < 2 || at + 2 + length > size || marker === 0xda || marker === 0xd9) break;
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker) && length >= 8)
        return { ext: "jpg", contentType: "image/jpeg", width: v.getUint16(at + 7), height: v.getUint16(at + 5) };
      at += 2 + length;
    }
  }
  if (size >= 25 && v.getUint32(0) === 0x52494646 && v.getUint32(8) === 0x57454250) {
    const type = { ext: "webp", contentType: "image/webp" };
    const chunk = v.getUint32(12);
    if (chunk === 0x5650384c && bytes[20] === 0x2f) {
      const bits = v.getUint32(21, true);
      return { ...type, width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
    }
    if (size >= 30 && chunk === 0x56503858)
      return { ...type, width: (v.getUint32(24, true) & 0xffffff) + 1, height: (v.getUint32(26, true) >>> 8) + 1 };
    if (size >= 30 && chunk === 0x56503820 && v.getUint16(23) === 0x9d01 && bytes[25] === 0x2a)
      return { ...type, width: v.getUint16(26, true) & 0x3fff, height: v.getUint16(28, true) & 0x3fff };
  }
}

export function pictureInfo(bytes: Uint8Array, banner = false) {
  const info = header(bytes);
  if (!info || Math.max(info.width, info.height) > 0x7fffffff) throw new GameError(w.picture);
  if (banner) {
    if (info.width < 1200 || info.height < 400) throw new GameError(pickMakerWords(asked()).look.size);
  } else if (Math.min(info.width, info.height) < 640) throw new GameError(w.smallPicture);
  return info;
}

/**
 * Every game picture and banner is stored here, cleaned of extra data first. Its size is read from the clean copy, where no
 * words are left to hold a false one. `insert` writes its row.
 */
export async function storePicture<T>(
  files: FileStore,
  game: MakerGame,
  upload: Uint8Array,
  random: () => string,
  insert: (stored: Omit<ReturnType<typeof pictureInfo>, "ext"> & { key: string; bytes: number }) => Promise<T>,
  banner = false,
) {
  if (upload.length > PICTURE_MAX_BYTES) throw new GameError(w.largePicture(upload.length), 413);
  const bytes = cleanPicture(upload);
  if (!bytes) throw new GameError(w.picture);
  const { ext, ...info } = pictureInfo(bytes, banner);
  const key = `pictures/${game.publicId}/${random()}.${ext}`;
  return storeUpload(files, key, bytes, () => insert({ key, ...info, bytes: bytes.length }));
}

export function picturesOf(files: FileStore, owner: MakerGame, clock: Clock = systemClock, random = randomKey) {
  const repo = mediaRepository();
  return {
    list: () => repo.forGame(owner.id).pictures(),
    async upload(request: Request) {
      const bytes = await uploadBytes(request, PICTURE_MAX_BYTES, w.largePicture);
      return storePicture(files, owner, bytes, random, stored =>
        repo.edit(owner, "pictures", clock, async (store, game) => {
          const position = nextPosition(await store.pictures(), PICTURES_MOST, w.picturesFull);
          return store.addPicture(game.state === "live", {
            ...stored,
            position,
            alt: inEnglish.alt(game.heldAnswers?.name ?? game.name, position + 1),
          });
        }),
      );
    },
    async remove(key: string, undo?: Parameters<typeof keepForUndo>[0]) {
      const { game, item, held, unused } = await repo.edit(owner, "pictures", clock, async (store, game) => {
        const rows = await store.pictures();
        const held = isHeld(rows, key);
        mayTakeOut(game, !held);
        if (!held && (game.state === "live" || game.state === "waiting") && rows.public.length <= 3)
          throw new GameError(w.keepPictures);
        const item = (held ? rows.held : rows.public).find(row => row.key === key)!;
        const unused = await store.removePicture(held, key);
        return { game, item, held, unused };
      });
      if (undo) return keepForUndo(undo, game, item, held, clock);
      if (unused) await deleteRemoved(files, [key], clock);
    },
  };
}
