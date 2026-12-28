import { systemClock, type Clock } from "../../lib/clock.ts";
import { pickMakerWords } from "../../lib/words/maker/index.ts";
import { pickChangesWords } from "../../lib/words/changes/index.ts";
import { GameError, text } from "./fields.ts";
import type { MakerGame } from "./ports.ts";
import { mayTakeOut, mediaRepository } from "./repository.ts";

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
        if (input.tellFollowers !== undefined && typeof input.tellFollowers !== "boolean")
          throw new GameError(words.questions.offline);
        const post = { title, body, pictureKey, tellFollowers: input.tellFollowers ?? old?.tellFollowers ?? false };
        const now = new Date(clock.epochMs());
        const live = game.state === "live";
        if (!old) return store.createPost(post, live, now);
        const held = live && !old.waiting;
        // Whether followers hear of it is no part of what an Owner is asked about, so it can't change on news that is out.
        if (held && game.hand?.edits && post.tellFollowers !== old.tellFollowers) throw new GameError(pickChangesWords("en").wrong.owner, 403);
        if (held && old.heldTitle === null && old.heldBody === null && old.heldPictureKey === null &&
          title === old.title && body === old.body && pictureKey === old.pictureKey) {
          await store.saveTell(old.id, post.tellFollowers, now);
          return { ...old, tellFollowers: post.tellFollowers };
        }
        return store.editPost(old.id, post, held, now);
      });
    },
    remove: (id: string) => repo.edit(owner, "updates", clock, async (store, game) => {
      mayTakeOut(game, !(await store.updates()).find(post => post.id === id)?.waiting);
      await store.deletePost(id);
    }),
  };
}
