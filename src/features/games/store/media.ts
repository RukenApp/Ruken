// A game's pictures and clips, as its maker adds, moves and removes them.
import type { Clock } from "../../../lib/clock.ts";
import { prisma } from "../../../lib/server/db.ts";
import type { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import type { GameFrom } from "../../record/record.ts";
import { GameError } from "../fields.ts";
import { hasChanges } from "../held.ts";
import type { Thing } from "../history.ts";
import { CLIPS_MOST, PICTURES_MOST } from "../media.ts";
import type { GameStore, MakerGame } from "../ports.ts";
import { gamesRepository } from "./game.ts";
import { noteLines, noteThings } from "./history.ts";
import { changesWords, words } from "./rows.ts";

type Shape = "upright" | "wide";
type Upload = { key: string; bytes: number; contentType: string; position: number };
type Post = { tellFollowers: boolean; title: string; body: string; pictureKey: string | null };

function mediaStore(db: Prisma.TransactionClient, gameId: string) {
  async function saveTell(updateId: string, on: boolean, askedAt: Date) {
    if (on) await db.updateTell.upsert({ where: { updateId }, create: { updateId, askedAt }, update: { askedAt } });
    else await db.updateTell.deleteMany({ where: { updateId } });
  }

  return {
    async clips(shape: Shape) {
      const query = { where: { gameId, shape }, orderBy: { position: "asc" as const } };
      return { public: await db.gameClip.findMany(query), held: await db.gameHeldClip.findMany(query) };
    },
    async pictures() {
      const query = { where: { gameId }, orderBy: { position: "asc" as const } };
      return { public: await db.gamePicture.findMany(query), held: await db.gameHeldPicture.findMany(query) };
    },
    async addClip(held: boolean, clip: Upload & { shape: Shape }) {
      const data = { gameId, ...clip };
      return held ? db.gameHeldClip.create({ data }) : db.gameClip.create({ data });
    },
    async addPicture(held: boolean, picture: Upload & { width: number | null; height: number | null; alt: string }) {
      const data = { gameId, ...picture };
      return held ? db.gameHeldPicture.create({ data }) : db.gamePicture.create({ data });
    },
    /** Whether a file was ever locked as possible harm to a child. */
    wasLocked: async (key: string) => (await db.childSafetyCase.count({ where: { key } })) > 0,
    async removeClip(held: boolean, key: string) {
      const where = { gameId, key };
      if (held) await db.gameHeldClip.delete({ where });
      else await db.gameClip.delete({ where });
    },
    async removePicture(held: boolean, key: string) {
      const where = { gameId, key };
      if (held) await db.gameHeldPicture.delete({ where });
      else await db.gamePicture.delete({ where });
      return !(await db.gameUpdate.count({ where: { gameId, OR: [{ pictureKey: key }, { heldPictureKey: key }] } }));
    },
    async updates() {
      const rows = await db.gameUpdate.findMany({
        where: { gameId },
        orderBy: { publishedAt: "desc" },
        include: { tell: { select: { updateId: true } } },
      });
      return rows.map(({ tell, ...post }) => ({ ...post, tellFollowers: !!tell }));
    },
    saveTell,
    async createPost({ tellFollowers, ...post }: Post, waiting: boolean, publishedAt: Date) {
      const row = await db.gameUpdate.create({ data: { ...post, gameId, waiting, publishedAt } });
      await saveTell(row.id, tellFollowers, publishedAt);
      return { ...row, tellFollowers };
    },
    async editPost(id: string, { tellFollowers, ...post }: Post, held: boolean, now: Date) {
      const row = await db.gameUpdate.update({
        where: { gameId, id },
        data: held ? { heldTitle: post.title, heldBody: post.body, heldPictureKey: post.pictureKey } : post,
      });
      await saveTell(id, tellFollowers, now);
      return { ...row, tellFollowers };
    },
    /** The news says again what players have of it. */
    async dropHeld(id: string) {
      await db.gameUpdate.update({
        where: { gameId, id },
        data: { heldTitle: null, heldBody: null, heldPictureKey: null },
      });
    },
    async deletePost(id: string) {
      if (!(await db.gameUpdate.deleteMany({ where: { gameId, id } })).count)
        throw new GameError(words.questions.missing, 404);
    },
  };
}

/**
 * How to put such a file back where it was, or null when its game is gone or has no place left for it. One that players had shows to them
 * again. In a live game any other waits, as nobody has let it in. Its sizes are made again by the hourly job, since a lock deletes them.
 * One that was only on what its maker works on for the store never goes into the store by itself: once that was let in or deleted, it has
 * no place. The game is held, and a check that is open says that something changed.
 */
export async function roomFor(
  tx: Prisma.TransactionClient,
  key: string,
  { gameId, places }: GameFrom,
  at: Date,
): Promise<(() => Promise<void>) | null> {
  const game = await tx.game.findUnique({
    where: { id: gameId },
    select: { state: true, bannerKey: true, heldBannerKey: true, pendingSince: true, changedAt: true },
  });
  if (!game || game.state === "thrown_away") return null;
  const store = mediaStore(tx, gameId),
    puts: (() => Promise<unknown>)[] = [];
  for (const place of places) {
    const held = game.state === "live" && !place.up;
    if (place.as === "banner") {
      if (!(held ? game.heldBannerKey : game.bannerKey))
        puts.push(() =>
          tx.game.update({ where: { id: gameId }, data: held ? { heldBannerKey: key } : { bannerKey: key } }),
        );
    } else if (place.as === "update") {
      const post = await tx.gameUpdate.findFirst({ where: { id: place.id, gameId } }),
        waits = held && !post?.waiting;
      if (post && (waits ? post.heldTitle !== null && !post.heldPictureKey : !post.pictureKey))
        puts.push(() =>
          tx.gameUpdate.update({ where: { id: post.id }, data: waits ? { heldPictureKey: key } : { pictureKey: key } }),
        );
    } else if (place.as === "extra") {
      const extra = await tx.gameExtra.findFirst({
        where: { id: place.id, gameId, pictureKey: null },
        select: { id: true },
      });
      if (extra) puts.push(() => tx.gameExtra.update({ where: extra, data: { pictureKey: key } }));
    } else if (place.as === "extra_draft") {
      const draft = await tx.extraDraft.findFirst({
        where: { id: place.id, gameId, pictureKey: null },
        select: { id: true, state: true },
      });
      // Whoever has its check open sees no picture, so an answer from there is about the version before.
      if (draft)
        puts.push(() =>
          tx.extraDraft.update({
            where: { id: draft.id },
            data: { pictureKey: key, ...(draft.state === "waiting" && { version: { increment: 1 } }) },
          }),
        );
    } else {
      const rows = place.as === "clip" ? await store.clips(place.shape) : await store.pictures(),
        taken = [...rows.public, ...rows.held].map(row => row.position);
      const position = [place.position, ...Array(place.as === "clip" ? CLIPS_MOST : PICTURES_MOST).keys()].find(
        n => !taken.includes(n),
      );
      if (position === undefined) continue;
      const { contentType, bytes } = place,
        file = { key, contentType, bytes, position };
      puts.push(
        place.as === "clip"
          ? () => store.addClip(held, { ...file, shape: place.shape })
          : () => store.addPicture(held, { ...file, width: place.width, height: place.height, alt: place.alt }),
      );
    }
  }
  if (!puts.length) return null;
  return async () => {
    for (const put of puts) await put();
    if (game.pendingSince)
      await tx.game.update({
        where: { id: gameId },
        data: { changedAt: new Date(Math.max(at.getTime(), Number(game.changedAt) + 1)) },
      });
  };
}

/**
 * Someone who can edit changes nothing in a game that Ruken is checking: what an Owner said yes to is what gets checked. Nor in one an Owner took
 * off: what waits is kept apart only in a live game, so their words would go up with it.
 */
export function mayEditNow(game: MakerGame) {
  if (game.hand?.edits && game.state === "taken_off") throw new GameError(changesWords.wrong.off, 409);
  if (game.hand?.edits && game.pendingSince) throw new GameError(changesWords.wrong.checking, 409);
}
/** What players have already seen is for an Owner to take out, as that happens at once. */
export function mayTakeOut(game: MakerGame, up: boolean) {
  if (game.hand?.edits && up && game.state === "live") throw new GameError(changesWords.wrong.up, 403);
}

/** A game's news for its history. In a game that isn't live nobody has it yet. */
const newsIn = ({ state }: MakerGame, posts: Awaited<ReturnType<ReturnType<typeof mediaStore>["updates"]>>): Thing[] =>
  posts.map(post => {
    const changed = post.heldTitle !== null || post.heldBody !== null || post.heldPictureKey !== null;
    const said = {
      title: post.heldTitle ?? post.title,
      body: post.heldBody ?? post.body,
      picture: changed ? post.heldPictureKey : post.pictureKey,
    };
    return {
      id: post.id,
      name: said.title,
      said,
      out: state === "live" && !post.waiting ? { title: post.title, body: post.body, picture: post.pictureKey } : null,
    };
  });

/** Whether a live game has the pictures and the clip it needs, counting those that wait. */
const isPictured = (game: MakerGame) =>
  game.pictures + (game.addedPictures ?? 0) >= 3 && game.encodedClips + (game.heldEncodedClips ?? 0) > 0;

export function mediaRepository(client = prisma()) {
  return {
    forGame: (id: string) => mediaStore(client, id),
    inUse: (gameId: string, key: string) =>
      client.$transaction(async tx => {
        await tx.$queryRaw`SELECT id FROM "Game" WHERE id = ${gameId} FOR UPDATE`;
        const where = { gameId, key };
        return !!(
          (await tx.gameClip.count({ where })) ||
          (await tx.gameHeldClip.count({ where })) ||
          (await tx.gamePicture.count({ where })) ||
          (await tx.gameHeldPicture.count({ where })) ||
          (await tx.gameUpdate.count({ where: { gameId, OR: [{ pictureKey: key }, { heldPictureKey: key }] } }))
        );
      }),
    edit<T>(
      owner: MakerGame,
      part: MakerGame["toFix"][number],
      clock: Clock,
      work: (store: ReturnType<typeof mediaStore>, game: MakerGame, games: GameStore) => Promise<T>,
      undoesId?: number,
    ) {
      return client.$transaction(tx =>
        gamesRepository(client, tx, owner.hand).locked(owner.slug, owner.makerUserId, async store => {
          const game = await store.gameForMaker(owner.slug, owner.makerUserId);
          if (!game || game.id !== owner.id) throw new GameError(words.questions.missing, 404);
          if (game.state === "taken_down") throw new GameError(words.questions.locked);
          mayEditNow(game);
          const media = mediaStore(tx, game.id),
            at = new Date(clock.epochMs()),
            news = part === "updates";
          const was = news ? newsIn(game, await media.updates()) : [],
            result = await work(media, game, store);
          if (undoesId) await store.undid(undoesId, at);
          if (news)
            await noteThings(tx, game, owner.hand, part, was, newsIn(game, await media.updates()), at, undoesId);
          else await noteLines(tx, game, owner.hand, [{ what: part === "pictures" ? part : "clips" }], at);
          await store.save(game.id, {
            changedAt: new Date(Math.max(clock.epochMs(), Number(game.changedAt) + 1)),
            toFix: game.toFix.filter(p => p !== part),
          });
          await store.credit(game.id, [part], at);
          if (game.state === "live") {
            const after = (await store.gameForMaker(owner.slug, owner.makerUserId))!;
            // The last thing that waited can have been taken out just now.
            if (!hasChanges(after)) {
              await store.dropAsk(game.id);
              await store.uncredit(game.id);
              if (game.pendingSince) await store.save(game.id, { pendingSince: null, pendingPullId: null, toFix: [] });
            } else if (game.pendingSince && isPictured(game) && !isPictured(after)) {
              // What waits was sent as a whole, so it stays one until a person has looked at it.
              throw new GameError(part === "pictures" ? words.media.keepPictures : words.media.keepClip);
            }
          }
          return result;
        }),
      );
    },
  };
}
