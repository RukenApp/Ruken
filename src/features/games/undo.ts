import { captureException } from "@sentry/sveltekit";
import { systemClock, type Clock } from "../../lib/clock.ts";
import type { FileStore } from "../../lib/files/store.ts";
import type { AppRoot } from "../../lib/server/root.ts";
import { pickMakerWords } from "../../lib/words/maker/index.ts";
import { deleteBut, mustStay } from "../record/record.ts";
import { GameError } from "./fields.ts";
import { deleteLadderOf, isClipKey } from "./ladders.ts";
import { CLIPS_MOST, nextPosition, PICTURES_MOST } from "./media.ts";
import type { MakerGame } from "./ports.ts";
import { dropRemoved, mediaRepository } from "./repository.ts";

type Root = Pick<AppRoot, "files" | "runInBackground">;
type Store = ReturnType<ReturnType<typeof mediaRepository>["forGame"]>;
type Item = Awaited<ReturnType<Store["pictures"]>>["public"][number] | Awaited<ReturnType<Store["clips"]>>["public"][number];
type Receipt = { item: Item; state: string; held: boolean; expires: number };
const words = pickMakerWords("en");
const expired = () => new GameError(words.rooms.expired, 409);
const path = (game: MakerGame, token: string) => "undo/" + game.publicId + "/" + token;
/** Where it is written down what still has to go. No game's id is that short, and no address serves it. */
const LATER = "undo/later/";

/**
 * Deletes files and whole folders that a game has no more, and the sizes of each clip with it, as those are served to anyone. What must
 * stay for now (`mustStay`) is written down first, and the hourly job deletes it (`finishRemovals`).
 */
export async function deleteRemoved(files: FileStore, names: readonly string[], clock: Pick<Clock, "epochMs"> = systemClock): Promise<void> {
  const stays = await mustStay(files, names, new Date(clock.epochMs()));
  if (stays.size) await files.put(LATER + crypto.randomUUID(), new TextEncoder().encode(JSON.stringify([...stays])));
  for (const name of names) {
    await deleteBut(files, name, stays);
    if (isClipKey(name)) await deleteLadderOf(files, name);
  }
}

/** The files that a note says still have to go. */
async function namedIn(files: FileStore, note: string): Promise<string[]> {
  const found = await files.get(note);
  return found ? await new Response(found.body).json() : [];
}
/** All of them. A clip among them has no sizes any more, and gets no new ones. */
export const waitsToGo = async (files: FileStore) => new Set((await Promise.all((await files.list(LATER)).map(note => namedIn(files, note)))).flat());

/** Deletes what had to stay, once the look or the move that it stayed for is over. */
export async function finishRemovals(files: FileStore, clock: Pick<Clock, "epochMs"> = systemClock): Promise<void> {
  for (const note of await files.list(LATER)) {
    try {
      let stays = false;
      for (const key of await namedIn(files, note)) if (await dropRemoved(key, files, new Date(clock.epochMs()))) stays = true;
      if (!stays) await files.delete(note);
    } catch { captureException(new Error("What was taken out of a game isn't deleted yet")); }
  }
}

// Keep the original slot and encoding server-side. Only the opaque receipt goes to the browser.
export async function keepForUndo(root: Root, game: MakerGame, item: Item, held: boolean, clock: Clock) {
  const token = crypto.randomUUID();
  const key = path(game, token);
  // The button stays up for ten seconds. Allow two more for the round trip.
  const receipt: Receipt = { item, held, state: game.state, expires: clock.epochMs() + 12000 };
  await root.files.put(key, new TextEncoder().encode(JSON.stringify(receipt)));
  root.runInBackground(async () => {
    while (clock === systemClock && clock.epochMs() < receipt.expires) {
      await new Promise(resolve => setTimeout(resolve, receipt.expires - clock.epochMs()));
    }
    // Wait for a concurrent restore to commit before deciding which bytes are unused.
    if (!await mediaRepository().inUse(game.id, item.key)) await deleteRemoved(root.files, [item.key], clock);
    await root.files.delete(key);
  });
  return { token };
}

export async function undoRemoval(root: Root, game: MakerGame, token: string, clock: Clock = systemClock) {
  if (!/^[a-f0-9-]{36}$/.test(token)) throw expired();
  const key = path(game, token);
  const file = await root.files.get(key);
  if (!file) throw expired();
  const { item, state, held, expires }: Receipt = await new Response(file.body).json();
  const part = "shape" in item ? item.shape === "wide" ? "wide_video" : "upright_video" : "pictures";
  await mediaRepository().edit(game, part, clock, async (store, current) => {
    // Our AI can have found possible harm to a child in it since. Then the Owner has it.
    if (current.id !== item.gameId || current.state !== state || clock.epochMs() >= expires || await store.wasLocked(item.key)) throw expired();
    const rows = "shape" in item ? await store.clips(item.shape) : await store.pictures();
    const items = [...rows.public, ...rows.held];
    if (items.some(row => row.key === item.key)) throw expired();
    if (items.some(row => row.position === item.position))
      item.position = nextPosition(rows, "shape" in item ? CLIPS_MOST : PICTURES_MOST, words.rooms.expired);
    if ("shape" in item) await store.addClip(held, item);
    else await store.addPicture(held, item);
  });
  await root.files.delete(key);
}
