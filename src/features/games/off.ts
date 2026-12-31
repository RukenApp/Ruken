import { markOff, OFF, offKey } from "../../lib/files/off.ts";
import type { FileStore } from "../../lib/files/store.ts";
import { takenDown } from "./repository.ts";

/**
 * Makes the marks say what the database says: one for each game that is taken down, and none for a game that was put back. The marks are
 * listed first, so one that a take-down wrote in between is never deleted.
 */
export async function keepOff(files: FileStore): Promise<void> {
  const marked = new Set(await files.list(OFF)),
    down = await takenDown();
  for (const publicId of down) if (!marked.delete(offKey(publicId))) await markOff(files, publicId);
  for (const key of marked) await files.delete(key);
}
