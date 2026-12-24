import type { FileStore } from "../../lib/files/store.ts";
import { pickMakerWords } from "../../lib/words/maker/index.ts";
import { GameError } from "./fields.ts";

const words = pickMakerWords("en");
/** How many clips of one shape a game can have, and how many pictures. The database holds to both. */
export const CLIPS_MOST = 5, PICTURES_MOST = 10;

export function nextPosition(rows: { public: { position: number }[]; held: { position: number }[] }, limit: number, full: string) {
  const taken = new Set([...rows.public, ...rows.held].map(row => row.position));
  for (let n = 0; n < limit; n++) if (!taken.has(n)) return n;
  throw new GameError(full);
}

export function isHeld(rows: { public: { key: string }[]; held: { key: string }[] }, key: string) {
  if (rows.held.some(row => row.key === key)) return true;
  if (rows.public.some(row => row.key === key)) return false;
  throw new GameError(words.questions.missing, 404);
}

export const randomKey = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), b => b.toString(16).padStart(2, "0")).join("");

/**
 * The id of a clip or a picture of a game, from its key: the game's own id and the file's. A record refuses digits that could be a phone
 * number, and none can start one behind the letter between the two.
 */
export function fileIdOf(key: string) {
  const [, game, name] = key.split("/");
  return game + "x" + name!.split(/[-.]/).at(-2)!;
}

export async function storeUpload<T>(files: FileStore, key: string, bytes: Uint8Array, insert: () => Promise<T>) {
  await files.put(key, bytes);
  try {
    return await insert();
  } catch (error) {
    await files.delete(key);
    throw error;
  }
}

export function checkedLength(request: Request, limit: number, problem: (size: number) => string) {
  const length = request.headers.get("content-length");
  if (!length || !/^\d+$/.test(length)) throw new GameError(words.questions.invalid, 411);
  const size = Number(length);
  if (size > limit) throw new GameError(problem(size), 413);
  return size;
}

export async function uploadBytes(request: Request, limit: number, problem: (size: number) => string) {
  const size = checkedLength(request, limit, problem);
  const bytes = new Uint8Array(size);
  const reader = request.body?.getReader();
  let offset = 0;
  while (reader) {
    const { value, done } = await reader.read();
    if (done) break;
    if (offset + value.length > size) {
      void reader.cancel().catch(() => {});
      throw new GameError(problem(offset + value.length), 413);
    }
    bytes.set(value, offset);
    offset += value.length;
  }
  if (offset !== size) throw new GameError(words.questions.invalid);
  return bytes;
}
