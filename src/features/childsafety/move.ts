import type { FileStore } from "../../lib/files/store.ts";

// Moves a locked file. A file store has no move of its own, so each is a copy that is read back and compared before the
// other one goes. Whatever stops one halfway, a whole copy is left, and doing it again finishes it.

type Place = { key: string; lockedKey: string };
export type Files = Pick<FileStore, "head" | "get" | "put" | "delete">;

async function read(files: Files, key: string) {
  const found = await files.get(key);
  return found && new Uint8Array(await new Response(found.body).arrayBuffer());
}

/** Answers whether there was a file to copy. No error names a key: errors reach the logs. */
async function copy(files: Files, from: string, to: string) {
  const bytes = await read(files, from);
  if (!bytes) return false;
  await files.put(to, bytes);
  const kept = await read(files, to);
  if (kept?.length !== bytes.length || kept.some((byte, i) => byte !== bytes[i])) throw new Error("A copy isn't the same as its file");
  return true;
}

/** Puts the file where no address serves it. `stillHeld` is asked before the old one goes. */
export async function quarantine(files: Files, { key, lockedKey }: Place, stillHeld: () => Promise<void>) {
  if (await copy(files, key, lockedKey)) {
    await stillHeld();
    await files.delete(key);
  } else if (!await files.head(lockedKey)) throw new Error("A locked file isn't there");
}

/** Puts the file back where it was, and leaves the locked copy. One whose move never finished can still be there. */
export async function bringBack(files: Files, { key, lockedKey, settledAt }: Place & { settledAt: Date | null }) {
  if (!settledAt && await files.head(key)) return;
  if (!await copy(files, lockedKey, key)) throw new Error("A locked file isn't there");
}
