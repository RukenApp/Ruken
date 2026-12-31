import { systemClock, type Clock } from "../../lib/clock.ts";
import type { FileStore } from "../../lib/files/store.ts";
import type { Ranged } from "../../lib/files/zip.ts";
import { inAsked } from "../../lib/words/asked.ts";
import { pickVersionWords } from "../../lib/words/versions/index.ts";
import { checkedLength, GameError, randomKey, text, type MakerGame } from "../games/games.ts";
import { MAX_GAME_BYTES, megabytes } from "./files-check.ts";

// A .zip comes in parts, as one request may not carry a whole game (Cloudflare refuses a body over 100 MB on most plans).
// A lost connection costs one part. The parts are deleted once the game is unpacked, and after a day when it never was. That it was stays for a day too.

/** The most one request carries. */
export const PART_BYTES = 10_000_000;
const DAY = 24 * 60 * 60 * 1000;
const w = inAsked(language => pickVersionWords(language).zip);
const home = "uploads/";
const gone = () => new GameError(w.expired, 409, "files");

export interface Landed {
  name: string;
  bytes: number;
}
interface Info {
  name: string;
  size: number;
  /** Its files are the game's already. */ landed?: Landed;
}
export type Upload = Info & Ranged;

const idAt = (now: number) => String(now) + "-" + randomKey();
const madeAt = (id: string) => Number(id.split("-")[0]);

/** Where the parts of a game's .zip wait. */
const partsOf = (publicId: string) => home + publicId + "/";

/** What the .zip that is coming in for a game takes up once all of it is here. */
export async function promisedTo(files: Pick<FileStore, "list" | "get">, publicId: string) {
  let bytes = 0;
  for (const key of await files.list(partsOf(publicId))) {
    if (!key.endsWith("/info")) continue;
    const found = await files.get(key);
    const info = found && ((await new Response(found.body).json()) as Info);
    if (info && !info.landed) bytes += info.size;
  }
  return bytes;
}

export function uploadsOf(files: FileStore, { publicId }: Pick<MakerGame, "publicId">, clock: Clock = systemClock) {
  const all = partsOf(publicId);
  const folder = (id: string) => {
    if (!/^\d{13}-[0-9a-f]{16}$/.test(id) || madeAt(id) < clock.epochMs() - DAY) throw gone();
    return all + id + "/";
  };
  const keyOf = (id: string, n: number) => folder(id) + n;
  const partSize = (size: number, n: number) => Math.min(PART_BYTES, size - n * PART_BYTES);
  async function infoOf(id: string): Promise<Info> {
    const found = await files.get(folder(id) + "info");
    if (!found) throw gone();
    return new Response(found.body).json();
  }

  return {
    /** Makes room for a .zip, once `mayStart` lets one of its size in. One that was going up for this game before is dropped. */
    async start(input: Record<string, unknown>, mayStart?: (size: number) => Promise<void>) {
      const name = [
          ...text(input.name)
            .replace(/\p{Cc}/gu, "")
            .trim(),
        ]
          .slice(-200)
          .join(""),
        { size } = input;
      if (!/.\.zip$/i.test(name)) throw new GameError(w.notZip, 400, "files");
      if (typeof size !== "number" || !Number.isSafeInteger(size) || size < 1)
        throw new GameError(w.broken, 400, "files");
      if (size > MAX_GAME_BYTES) throw new GameError(w.big(megabytes(size)) + ". " + w.bigLine, 413, "files");
      await mayStart?.(size);
      await files.deleteAll(all);
      const id = idAt(clock.epochMs());
      await files.put(folder(id) + "info", new TextEncoder().encode(JSON.stringify({ name, size } satisfies Info)));
      return { id, part: PART_BYTES };
    },
    async part(id: string, n: number, request: Request) {
      const { size } = await infoOf(id),
        length = partSize(size, n);
      if (length < 1 || checkedLength(request, PART_BYTES, () => w.broken) !== length || !request.body)
        throw new GameError(w.broken, 400, "files");
      await files.putStream(keyOf(id, n), request.body, length);
    },
    /** The whole .zip, once every part is here. */
    async whole(id: string): Promise<Upload> {
      const info = await infoOf(id),
        count = Math.ceil(info.size / PART_BYTES);
      const heads = await Promise.all(Array.from({ length: count }, (_, n) => files.head(keyOf(id, n))));
      if (heads.some((head, n) => head?.size !== partSize(info.size, n))) throw gone();
      return {
        ...info,
        async read(offset, length) {
          let at = offset,
            reader: ReadableStreamDefaultReader<Uint8Array> | undefined;
          const end = offset + length;
          return new ReadableStream({
            async pull(controller) {
              for (;;) {
                if (!reader) {
                  if (at >= end) return controller.close();
                  const n = Math.floor(at / PART_BYTES),
                    from = at - n * PART_BYTES;
                  const part = await files.get(keyOf(id, n), {
                    offset: from,
                    length: Math.min(end - at, PART_BYTES - from),
                  });
                  if (!part) throw gone();
                  reader = part.body.getReader();
                }
                const { done, value } = await reader.read();
                if (done) {
                  reader = undefined;
                  continue;
                }
                at += value.length;
                return controller.enqueue(value as Uint8Array<ArrayBuffer>);
              }
            },
            cancel: reason => reader?.cancel(reason),
          });
        },
      };
    },
    landed: async (id: string) => (await infoOf(id)).landed ?? null,
    /** Deletes the parts and keeps that they are the game's files, for whoever asks again because the answer got lost. */
    async settle(id: string, landed: Landed) {
      const { name, size } = await infoOf(id),
        at = folder(id);
      await files.put(at + "info", new TextEncoder().encode(JSON.stringify({ name, size, landed } satisfies Info)));
      for (let n = 0; n * PART_BYTES < size; n++) await files.delete(at + n);
    },
    drop: async (id: string) => {
      await files.deleteAll(folder(id));
    },
  };
}

/** Deletes the parts of every .zip that nobody finished sending within a day. */
export async function dropOldUploads(files: FileStore, clock: Clock = systemClock) {
  const folders = new Set((await files.list(home)).map(key => key.split("/").slice(0, 3).join("/") + "/"));
  for (const folder of folders)
    if (!(madeAt(folder.split("/")[2]!) > clock.epochMs() - DAY)) await files.deleteAll(folder);
}
