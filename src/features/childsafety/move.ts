import type { FileStore } from "../../lib/files/store.ts";

// Moves a locked file. A file store has no move of its own, so each is a copy that is read back and compared before the
// other one goes. Whatever stops one halfway, a whole copy is left, and doing it again finishes it.

type Place = { key: string; lockedKey: string };
/** Throws once this press or job no longer holds the case. It is asked before anything is deleted. */
type StillHeld = () => Promise<void>;
export type Files = Pick<FileStore, "get" | "put" | "delete">;

async function read(files: Files, key: string) {
  const found = await files.get(key);
  return found && new Uint8Array(await new Response(found.body).arrayBuffer());
}
const same = (one: Uint8Array, other: Uint8Array) => one.length === other.length && one.every((byte, i) => byte === other[i]);

/**
 * Makes sure the whole file is at `to`, and answers whether `from` has it too. A file already at `to` is never written over:
 * a move can stop in either direction, so when the two differ nothing says which is the real one, and both stay. No error
 * names a key: errors reach the logs.
 */
async function copy(files: Files, from: string, to: string, stillHeld: StillHeld) {
  const there = await read(files, to), bytes = await read(files, from);
  if (!bytes) {
    if (there) return false;
    throw new Error("A locked file isn't there");
  }
  if (there) {
    if (same(there, bytes)) return true;
    throw new Error("The two copies of a locked file aren't the same");
  }
  await files.put(to, bytes);
  const kept = await read(files, to);
  if (kept && same(kept, bytes)) return true;
  // While it is known which one is bad, it goes, so the next try starts from the good one.
  await stillHeld();
  await files.delete(to);
  throw new Error("A copy isn't the same as its file");
}

/**
 * Keeps what somebody wrote as a file where no address serves it. It throws unless the file reads back the same. Doing it again
 * writes only when the copy isn't there, or isn't whole.
 */
export async function keepWords(files: Files, lockedKey: string, words: string) {
  const bytes = new TextEncoder().encode(words);
  const isThere = async () => { const kept = await read(files, lockedKey); return !!kept && same(kept, bytes); };
  if (await isThere()) return;
  await files.put(lockedKey, bytes);
  if (!await isThere()) throw new Error("A copy isn't the same as the words");
}

/** Makes sure the locked copy is there, whole, and answers whether the file is still at its old key too. */
export const keepLocked = (files: Files, { key, lockedKey }: Place, stillHeld: StillHeld) => copy(files, key, lockedKey, stillHeld);

/** Puts the file where no address serves it. */
export async function quarantine(files: Files, place: Place, stillHeld: StillHeld) {
  if (!await keepLocked(files, place, stillHeld)) return;
  await stillHeld();
  await files.delete(place.key);
}

/** Puts the file back where it was, and leaves the locked copy. */
export async function bringBack(files: Files, { key, lockedKey }: Place, stillHeld: StillHeld) {
  await copy(files, lockedKey, key, stillHeld);
}
