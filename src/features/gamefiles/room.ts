import { systemClock, type Clock } from "../../lib/clock.ts";
import type { FileStore } from "../../lib/files/store.ts";
import { asked } from "../../lib/words/asked.ts";
import { pickSellingWords } from "../../lib/words/selling/index.ts";
import { deleteRemoved, GameError } from "../games/games.ts";
import { megabytes, refusal } from "./files-check.ts";
import type { GameFilesRepository } from "./ports.ts";
import { copiesKept } from "./repository.ts";

/** All that the games of one maker may take up together, with every copy of their files that is still there. */
export const MAX_MAKER_BYTES = 5_000_000_000;
const DAY = 24 * 60 * 60 * 1000;
/** How many copies one run takes away, so a first run doesn't start with all of them. */
const MOST = 50;
const home = "files/";

export type RoomRepository = Pick<GameFilesRepository, "mayCopy" | "gamesOf">;

/**
 * Asked before a new copy of a game's files is written, whichever way it comes in: the maker may make so many in an hour, and all their
 * games together may take up so much. It goes by what is really in the bucket. Two at once can each find the last room, and then the next is refused.
 */
export async function noRoomFor(
  files: Pick<FileStore, "measure">,
  repository: RoomRepository,
  makerUserId: string,
  bytes: number,
  /** Folders that count as well. */
  also: (publicId: string) => string[] = () => [],
) {
  if (!(await repository.mayCopy(makerUserId))) throw new GameError(pickSellingWords(asked()).wait, 429, "files");
  const sizes = await Promise.all(
    (await repository.gamesOf(makerUserId))
      .flatMap(publicId => [`${home}${publicId}/`, ...also(publicId)])
      .map(folder => files.measure(folder)),
  );
  const all = sizes.reduce((sum, one) => sum + one.bytes, bytes);
  return all > MAX_MAKER_BYTES ? refusal((w, language) => w.room(megabytes(MAX_MAKER_BYTES, language))) : null;
}

/**
 * Takes away copies of games' files that nobody can open: ones that never became a game's, because the Worker stopped halfway, after a day,
 * and ones that were never sent for a check and that newer files took the place of, after 30 days. What was sent, played, checked or is in
 * use stays. The next run goes on where this one stopped.
 */
export async function tidyCopies(files: FileStore, clock: Clock = systemClock): Promise<number> {
  const now = clock.epochMs(),
    { all, old } = await copiesKept(new Date(now), new Date(now - 30 * DAY));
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
