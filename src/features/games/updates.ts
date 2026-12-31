import { systemClock, type Clock } from "../../lib/clock.ts";
import { asked, inAsked } from "../../lib/words/asked.ts";
import { pickMakerWords } from "../../lib/words/maker/index.ts";
import { pickHistoryWords } from "../../lib/words/history/index.ts";
import { pickChangesWords } from "../../lib/words/changes/index.ts";
import { AGAIN_MS, GameError, text } from "./fields.ts";
import { hasUndo, same, undoneAtOnce } from "./history.ts";
import { forOwner } from "./own-game.ts";
import type { MakerGame } from "./ports.ts";
import { mayTakeOut, mediaRepository } from "./repository.ts";

const words = inAsked(pickMakerWords);

type Post = Awaited<ReturnType<ReturnType<ReturnType<typeof mediaRepository>["forGame"]>["updates"]>>[number];

/** The news as it is asked for: what isn't sent stays as it was. */
function postFrom(input: Record<string, unknown>, old?: Post) {
  const { title: named, body: said, pictureKey: picked, tellFollowers } = input,
    title = text(named === undefined ? (old?.heldTitle ?? old?.title ?? "") : named).trim(),
    body = text(said === undefined ? (old?.heldBody ?? old?.body ?? "") : said).trim();
  if (!title || [...title].length > 60) throw new GameError(words.media.title);
  if (!body || [...body].length > 500) throw new GameError(words.media.body);
  const was = (old?.heldTitle ? old.heldPictureKey : old?.pictureKey) ?? null,
    pictureKey = picked === undefined ? was : picked === null ? null : text(picked);
  return { title, body, pictureKey, tellFollowers };
}

/** Whether news that is out, with no change of it waiting, says this already. */
const saysTheSame = (post: Pick<Post, "title" | "body" | "pictureKey">, old: Post) =>
  old.heldTitle === null &&
  old.heldBody === null &&
  old.heldPictureKey === null &&
  post.title === old.title &&
  post.body === old.body &&
  post.pictureKey === old.pictureKey;

export function updatesOf(owner: MakerGame, clock: Clock = systemClock) {
  const repo = mediaRepository();
  return {
    list: () => repo.forGame(owner.id).updates(),
    save(input: Record<string, unknown>, id?: string) {
      return repo.edit(owner, "updates", clock, async (store, game) => {
        const old = id === undefined ? undefined : (await store.updates()).find(post => post.id === id);
        if (id !== undefined && !old) throw new GameError(words.questions.missing, 404);
        const { tellFollowers, ...asks } = postFrom(input, old),
          { pictureKey } = asks;
        if (pictureKey !== null && pictureKey !== old?.pictureKey && pictureKey !== old?.heldPictureKey) {
          const rows = await store.pictures();
          if (![...rows.public, ...rows.held].some(p => p.key === pictureKey)) throw new GameError(words.media.picture);
        }
        if (tellFollowers !== undefined && typeof tellFollowers !== "boolean")
          throw new GameError(words.questions.offline);
        const post = { ...asks, tellFollowers: tellFollowers ?? old?.tellFollowers ?? false };
        const now = new Date(clock.epochMs());
        const live = game.state === "live";
        if (!old) {
          // Pressed again after the answer got lost, it doesn't go up twice. The game is held, so two at once can't either.
          const [last] = await store.updates();
          if (last && saysTheSame(post, last) && +now - +last.publishedAt < AGAIN_MS) {
            if (post.tellFollowers === last.tellFollowers || game.hand?.edits) return last;
            await store.saveTell(last.id, post.tellFollowers, now);
            return { ...last, tellFollowers: post.tellFollowers };
          }
          return store.createPost(post, live, now);
        }
        const held = live && !old.waiting;
        // Whether followers hear of it is no part of what an Owner is asked about, so it can't change on news that is out.
        if (held && game.hand?.edits && post.tellFollowers !== old.tellFollowers)
          throw new GameError(pickChangesWords(asked()).wrong.owner, 403);
        if (held && saysTheSame(post, old)) {
          await store.saveTell(old.id, post.tellFollowers, now);
          return { ...old, tellFollowers: post.tellFollowers };
        }
        return store.editPost(old.id, post, held, now);
      });
    },
    /** An Owner puts news back to what it said before a line of its history: at once when players had that before. */
    undo: (id: number) =>
      repo.edit(
        owner,
        "updates",
        clock,
        async (store, game, games) => {
          forOwner(game);
          const found = await games.lineOf(game.id, id),
            newer = () => new GameError(pickHistoryWords(asked()).wrong.newer, 409);
          if (!found?.newest || !hasUndo(found.line)) throw newer();
          const { line } = found;
          const post = (await store.updates()).find(post => post.id === line.subjectId),
            before = line.before as { title: string; body: string },
            live = game.state === "live";
          if (!post) throw newer();
          const changed = post.heldTitle !== null || post.heldBody !== null || post.heldPictureKey !== null,
            pictureKey = changed ? post.heldPictureKey : post.pictureKey;
          if (
            !same(line.after, {
              title: post.heldTitle ?? post.title,
              body: post.heldBody ?? post.body,
              picture: pictureKey,
            })
          )
            throw newer();
          const next = { title: before.title, body: before.body, pictureKey, tellFollowers: post.tellFollowers },
            now = new Date(clock.epochMs());
          const atOnce = undoneAtOnce(line, live),
            had = next.title === post.title && next.body === post.body && pictureKey === post.pictureKey;
          if (changed && had) await store.dropHeld(post.id);
          else await store.editPost(post.id, next, live && !post.waiting && !atOnce, now);
          return { atOnce: atOnce || (changed && had) };
        },
        id,
      ),
    remove: (id: string) =>
      repo.edit(owner, "updates", clock, async (store, game) => {
        mayTakeOut(game, !(await store.updates()).find(post => post.id === id)?.waiting);
        await store.deletePost(id);
      }),
  };
}
