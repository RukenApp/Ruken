import type { FileStore } from "../../lib/files/store.ts";
import type { Taken } from "./ports.ts";
import { packStills, STILLS } from "./stills.ts";

// Moves a locked file. A file store has no move of its own, so each is a copy that is read back and compared before the
// other one goes. Whatever stops one halfway, a whole copy is left, and doing it again finishes it. A clip can be 30 MB, so no more
// than a piece of each copy is held at once.

type Place = { key: string; lockedKey: string };
/** Throws once this press or job no longer holds the case. It is asked before anything is deleted. */
type StillHeld = () => Promise<void>;
export type Files = Pick<FileStore, "head" | "get" | "put" | "putStream" | "delete">;
/** The most that is read of a file at once. Any picture fits, so a clip alone is moved in more than one piece. */
const PIECE = 5_000_000;

async function read(files: Files, key: string, range?: Parameters<Files["get"]>[1]) {
  const found = await files.get(key, range);
  return found && new Uint8Array(await new Response(found.body).arrayBuffer());
}
const same = (one: Uint8Array, other: Uint8Array) =>
  one.length === other.length && one.every((byte, i) => byte === other[i]);
/** Whether both files are there and hold the same, piece by piece. */
async function sameFile(files: Files, one: string, other: string) {
  const [first, second] = await Promise.all([files.head(one), files.head(other)]);
  if (!first || first.size !== second?.size) return false;
  for (let offset = 0; offset < first.size; offset += PIECE) {
    const range = { offset, length: Math.min(PIECE, first.size - offset) };
    const [here, there] = await Promise.all([read(files, one, range), read(files, other, range)]);
    if (!here || !there || !same(here, there)) return false;
  }
  return true;
}
/** Writes a file at another key. One that fits in a piece goes in one write, which the store tries again by itself. */
async function write(files: Files, from: string, to: string) {
  const found = await files.get(from);
  if (!found) throw new Error("A locked file isn't there");
  const {
    file: { size },
    body,
  } = found;
  // It says whose it is, so the backups' Worker finds its own copies of that, and of what was made from it (cloudflare/backup/copy.ts).
  if (size > PIECE) await files.putStream(to, body, size, from);
  else await files.put(to, new Uint8Array(await new Response(body).arrayBuffer()), from);
}

/**
 * Makes sure the whole file is at `to`, and answers whether `from` has it too. A file already at `to` is never written over:
 * a move can stop in either direction, so when the two differ nothing says which is the real one, and both stay. No error
 * names a key: errors reach the logs.
 */
async function copy(files: Files, from: string, to: string, stillHeld: StillHeld) {
  const there = await files.head(to);
  if (there) {
    if (!(await files.head(from))) return false;
    if (await sameFile(files, from, to)) return true;
    throw new Error("The two copies of a locked file aren't the same");
  }
  await write(files, from, to);
  if (await sameFile(files, from, to)) return true;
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
  const isThere = async () => {
    const kept = await read(files, lockedKey);
    return !!kept && same(kept, bytes);
  };
  if (await isThere()) return;
  await files.put(lockedKey, bytes);
  if (!(await isThere())) throw new Error("A copy isn't the same as the words");
}

/** Where those copies are, each named by the kind and the id of its thing. No address serves it. */
export const TAKEN = "locked/taken/";
/**
 * Keeps a copy of what its owner took away: the file, which can go at any moment, or what our AI was sent of it once that is gone. It throws
 * when the file is there and can't be copied. The copy has one name for each thing, so when a run stopped before its case was written, the
 * next one finds it. Null when nothing is left.
 */
export async function keepTaken(
  files: Files,
  { kind, key, subjectId }: Taken,
  sent: readonly Uint8Array[],
): Promise<string | null> {
  const name = `${TAKEN}${kind}/${subjectId}.`,
    whole = name + key.split(".").at(-1),
    stills = name + STILLS;
  for (const copy of [whole, stills]) if (await files.head(copy)) return copy;
  if (await files.head(key)) {
    try {
      await write(files, key, whole);
      return whole;
    } catch (cause) {
      // It can go while it is copied. While it is still there, only our store failed, and the next run copies it. A store keeps no half of a file.
      if (await files.head(key)) throw cause;
    }
  }
  if (!sent.length) return null;
  await (kind === "clip" || kind === "fan_clip"
    ? files.put(stills, packStills(sent), key)
    : files.put(whole, sent[0]!, key));
  return kind === "clip" || kind === "fan_clip" ? stills : whole;
}

/** Makes sure the locked copy is there, whole, and answers whether the file is still at its old key too. */
export const keepLocked = (files: Files, { key, lockedKey }: Place, stillHeld: StillHeld) =>
  copy(files, key, lockedKey, stillHeld);

/** Puts the file where no address serves it. */
export async function quarantine(files: Files, place: Place, stillHeld: StillHeld) {
  if (!(await keepLocked(files, place, stillHeld))) return;
  await stillHeld();
  await files.delete(place.key);
}

/** Puts the file back where it was, and leaves the locked copy. */
export async function bringBack(files: Files, { key, lockedKey }: Place, stillHeld: StillHeld) {
  await copy(files, lockedKey, key, stillHeld);
}
