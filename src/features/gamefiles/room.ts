import { systemClock, type Clock } from "../../lib/clock.ts";
import type { FileStore } from "../../lib/files/store.ts";
import { asked } from "../../lib/words/asked.ts";
import { pickSellingWords } from "../../lib/words/selling/index.ts";
import { deleteRemoved, GameError } from "../games/games.ts";
import { megabytes, refusal } from "./files-check.ts";
import type { GameFilesRepository } from "./ports.ts";
import { promisedTo } from "./uploads.ts";
import { copiesKept } from "./repository.ts";

/** All that the games of one maker may take up together, with every copy of their files that is still there. */
export const MAX_MAKER_BYTES = 20_000_000_000;
const DAY = 24 * 60 * 60 * 1000;
/** How many copies one run takes away, so a first run doesn't start with all of them. */
const MOST = 50;
const home = "files/";

export type RoomRepository = Pick<GameFilesRepository, "mayCopy" | "gamesOf">;

/** A maker may ask for so many copies in an hour, whatever comes of them. */
export async function mustBeCalm(repository: RoomRepository, makerUserId: string) {
  if (!(await repository.mayCopy(makerUserId))) throw new GameError(pickSellingWords(asked()).wait, 429, "files");
}

/**
 * Asked before a new copy of a game's files is written, whichever way it comes in: all games of a maker together may take up so much. It goes
 * by what is really in the bucket, with the whole of every .zip that is still coming in for another game. Two at once can each find the last
 * room, and then the next is refused.
 */
export async function noRoomFor(
  files: Pick<FileStore, "measure" | "list" | "get">,
  repository: RoomRepository,
  makerUserId: string,
  bytes: number,
  /** The game this is for. A .zip that waits for it is this one, or is dropped for it. */
  publicId: string,
) {
  const sizes = await Promise.all(
    (await repository.gamesOf(makerUserId)).flatMap(id => [
      files.measure(`${home}${id}/`).then(({ bytes }) => bytes),
      id === publicId ? 0 : promisedTo(files, id),
    ]),
  );
  const all = sizes.reduce((sum, one) => sum + one, bytes);
  return all > MAX_MAKER_BYTES ? refusal((w, language) => w.room(megabytes(MAX_MAKER_BYTES, language))) : null;
}

/**
 * Takes away copies of games' files that nobody can open: ones that never became a game's, because the Worker stopped halfway, after a day,
 * and ones that were never sent for a check and that newer files took the place of, after 30 days. What was sent, checked, is being played or
 * is in use stays. The next run goes on where this one stopped.
 */
export async function tidyCopies(files: FileStore, clock: Clock = systemClock): Promise<number> {
  const now = clock.epochMs(),
    { all, old } = await copiesKept(new Date(now), new Date(now - 30 * DAY));
  // A database that knows no copy at all is the wrong one, or one put back to before them. Then everything would look like nobody's.
  if (!all.size) return 0;
  let gone = 0;
  for (const game of await files.folders(home))
    for (const folder of await files.folders(game)) {
      if (gone >= MOST) return gone;
      const id = folder.split("/")[2]!;
      if (all.has(id) ? !old.has(id) : ((await files.measure(folder)).newest ?? now) > now - DAY) continue;
      await deleteRemoved(files, [folder], clock);
      gone++;
    }
  return gone;
}
