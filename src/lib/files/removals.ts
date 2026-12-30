import type { FileStore } from "./store.ts";

/** What a game no longer has, but a look or a move still needs. No address serves these notes. */
export const LATER = "undo/later/";

export async function namedIn(files: FileStore, note: string): Promise<string[]> {
  const found = await files.get(note);
  return found ? await new Response(found.body).json() : [];
}

/** These originals no longer need sizes. Neither the hourly job nor the encoder should wait for them. */
export const waitsToGo = async (files: FileStore) =>
  new Set((await Promise.all((await files.list(LATER)).map(note => namedIn(files, note)))).flat());
