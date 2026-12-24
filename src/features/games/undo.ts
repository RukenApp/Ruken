import { systemClock, type Clock } from "../../lib/clock.ts";
import type { AppRoot } from "../../lib/server/root.ts";
import { pickMakerWords } from "../../lib/words/maker/index.ts";
import { notMoved } from "../record/record.ts";
import { GameError } from "./fields.ts";
import { deleteLadderOf } from "./ladders.ts";
import { CLIPS_MOST, nextPosition, PICTURES_MOST } from "./media.ts";
import type { MakerGame } from "./ports.ts";
import { mediaRepository } from "./repository.ts";

type Root = Pick<AppRoot, "files" | "runInBackground">;
type Store = ReturnType<ReturnType<typeof mediaRepository>["forGame"]>;
type Item = Awaited<ReturnType<Store["pictures"]>>["public"][number] | Awaited<ReturnType<Store["clips"]>>["public"][number];
type Receipt = { item: Item; state: string; held: boolean; expires: number };
const words = pickMakerWords("en");
const expired = () => new GameError(words.rooms.expired, 409);
const path = (game: MakerGame, token: string) => "undo/" + game.publicId + "/" + token;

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
    // One that was put back and then locked isn't in its game either. Until it has moved, this is the only copy its case has.
    if (!await mediaRepository().inUse(game.id, item.key) && !(await notMoved(item.key)).length) {
      await root.files.delete(item.key);
      if ("shape" in item) await deleteLadderOf(root.files, item.key);
    }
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
