import { systemClock, type Clock } from "../../lib/clock.ts";
import { pickMakerWords } from "../../lib/words/maker/index.ts";
import { GameError, text } from "./fields.ts";
import type { MakerGame } from "./ports.ts";
import { mediaRepository } from "./repository.ts";

const words = pickMakerWords("en");

export function updatesOf(owner: MakerGame, clock: Clock = systemClock) {
  const repo = mediaRepository();
  return {
    list: () => repo.forGame(owner.id).updates(),
    save(input: Record<string, unknown>, id?: string) {
      return repo.edit(owner, "updates", clock, async (store, game) => {
        const old = id === undefined ? undefined : (await store.updates()).find(post => post.id === id);
        if (id !== undefined && !old) throw new GameError(words.questions.missing, 404);
        const title = text(input.title === undefined ? old?.heldTitle ?? old?.title ?? "" : input.title).trim();
        const body = text(input.body === undefined ? old?.heldBody ?? old?.body ?? "" : input.body).trim();
        if (!title || [...title].length > 60) throw new GameError(words.media.title);
        if (!body || [...body].length > 500) throw new GameError(words.media.body);
        const pictureKey = input.pictureKey === undefined
          ? (old?.heldTitle ? old.heldPictureKey : old?.pictureKey) ?? null
          : input.pictureKey === null ? null : text(input.pictureKey);
        if (pictureKey !== null && pictureKey !== old?.pictureKey && pictureKey !== old?.heldPictureKey) {
          const rows = await store.pictures();
          if (![...rows.public, ...rows.held].some(p => p.key === pictureKey))
            throw new GameError(words.media.picture);
        }
        const post = { title, body, pictureKey };
        const live = game.state === "live";
        return old ? store.editPost(old.id, post, live && !old.waiting)
          : store.createPost(post, live, new Date(clock.epochMs()));
      });
    },
    remove: (id: string) => repo.edit(owner, "updates", clock, store => store.deletePost(id)),
  };
}
