// What a maker writes about a game, and sending it to be checked.
import { type Clock, systemClock } from "../../../lib/clock.ts";
import { prisma } from "../../../lib/server/db.ts";
import { Prisma as values } from "../../../lib/server/generated/prisma/browser.ts";
import type { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import { createRateLimiter } from "../../../lib/server/rate-limit.ts";
import { emptyEditions, heldParts, unsendEditions } from "../../accounts/accounts.ts";
import { freeSlug, GameError, hasFiles, slugProblem } from "../fields.ts";
import { same } from "../history.ts";
import { ladderFolderOf } from "../ladders.ts";
import type { GamesRepository, GameStore, Hand, MakerGame } from "../ports.ts";
import type { Part } from "../questions.ts";
import { ITSELF, noteGame, noteLines, noteOut, noteTakenBack, noteYes, undoSelect } from "./history.ts";
import { addedTo, changesWords, folder, words } from "./rows.ts";

/** The parts of a game that an Owner's change writes anew. The others hold more than one answer, and a change can leave the rest as it was. */
const WHOLE: readonly Part[] = ["one_line", "about", "kind", "release", "files", "other_websites"];

export function gameStore(db: Prisma.TransactionClient, hand?: Hand): GameStore {
  const theirs = (gameId: string) => ({ gameId, awardId: null, languageId: null });
  return {
    async credit(gameId, parts, at) {
      if (!hand || hand.own) return;
      const data = { byId: hand.personId, at };
      for (const part of new Set(parts)) {
        const where = { gameId_part: { gameId, part } },
          kept =
            hand.edits || WHOLE.includes(part)
              ? null
              : await db.gameEdit.findUnique({
                  where,
                  select: { byId: true, game: { select: { makerUserId: true } } },
                });
        // What someone else changed in the others is still in there after an Owner's change, so it stays theirs until an Owner looked at it. Another
        // Owner could pass it all then, so the studio's name stands for both, and nobody does without looking.
        if (!kept) await db.gameEdit.upsert({ where, create: { gameId, part, ...data }, update: data });
        else if (
          kept.byId !== hand.personId &&
          (await db.studioMember.count({
            where: { studioId: kept.game.makerUserId, userId: kept.byId, role: "owner" },
          }))
        )
          await db.gameEdit.update({ where, data: { byId: kept.game.makerUserId, at } });
      }
    },
    async creditBack({ id: gameId, makerUserId }, { id, what, before, wasOut }, part, at) {
      if (!hand || hand.own) return;
      // Words that players had were let in once. Others are whose they were, and the studio's when nothing says whose.
      const older = wasOut
        ? []
        : await db.gameChange.findMany({
            where: { gameId, what, id: { lt: id }, isUndo: false },
            orderBy: { id: "desc" },
            select: { after: true, byId: true, okById: true },
          });
      const from = older.find(({ after }) => same(after, before)),
        byId = wasOut || from?.okById ? hand.personId : (from?.byId ?? makerUserId);
      if (byId === hand.personId) return this.credit(gameId, [part], at);
      // The other parts hold more than one answer, and more than one person can have words in there. Then nobody passes it without looking.
      const kept = WHOLE.includes(part)
          ? null
          : await db.gameEdit.findUnique({ where: { gameId_part: { gameId, part } }, select: { byId: true } }),
        whose = kept && kept.byId !== byId ? makerUserId : byId;
      await db.gameEdit.upsert({
        where: { gameId_part: { gameId, part } },
        create: { gameId, part, byId: whose, at },
        update: { byId: whose, at },
      });
    },
    async uncredit(gameId, parts) {
      await db.gameEdit.deleteMany({ where: { gameId, ...(parts && { part: { in: [...parts] } }) } });
    },
    async askOwner(gameId, at) {
      await db.ownerAsk.deleteMany({ where: theirs(gameId) });
      await db.ownerAsk.create({ data: { gameId, byId: hand?.personId, at } });
    },
    sendBackAsk: async (gameId, words, backAt) =>
      (
        await db.ownerAsk.updateMany({
          where: { ...theirs(gameId), words: null },
          data: { words, backAt, backBy: hand?.personId },
        })
      ).count > 0,
    noted: (was, now, at, how) => noteGame(db, was, now, hand, at, how),
    notedLines: (game, lines, at) => noteLines(db, game, hand, lines, at),
    async notedSent(game, newPullId, at) {
      const version =
        newPullId && (await db.gameVersion.findUnique({ where: { pullId: newPullId }, select: { number: true } }));
      await noteYes(db, game, hand);
      await noteLines(
        db,
        game,
        hand,
        [{ what: "sent", after: version ? { version: version.number } : null, out: true }],
        at,
      );
    },
    // A change to an extra or an achievement waits apart from its game, so a take-down leaves it.
    notedThrown: (id, at) => noteTakenBack(db, id, { what: { notIn: ITSELF } }, at),
    notedOut: (id, at) => noteOut(db, id, at),
    async lineOf(gameId, id) {
      const line = await db.gameChange.findFirst({ where: { id, gameId }, select: undoSelect });
      if (!line) return null;
      // What takes an extra out of the store stands apart from what it says, and an undo is no newer change.
      const since = await db.gameChange.findMany({
        where: { gameId, what: line.what, subjectId: line.subjectId, id: { gt: id }, undoneAt: null, isUndo: false },
        select: { after: true },
      });
      const off = (after: unknown) => !!after && typeof after === "object" && "off" in after;
      return { line, newest: !since.some(({ after }) => off(after) === off(line.after)) };
    },
    async undid(id, undoneAt) {
      await db.gameChange.update({ where: { id }, data: { undoneAt } });
    },
    async dropAsk(gameId) {
      await db.ownerAsk.deleteMany({ where: theirs(gameId) });
    },
    async othersWork(gameId) {
      if (!hand || hand.own) return false;
      // While Ruken checks a game, an Owner has said yes to what is in it, and only Owners change it.
      if (await db.game.count({ where: { id: gameId, pendingSince: { not: null } } })) return false;
      if (await db.ownerAsk.count({ where: { ...theirs(gameId), words: null } })) return true;
      const parts = await heldParts(db, gameId);
      // In a game that isn't live nothing is held apart, so what was changed since it was last sent is all there is to go by.
      if (!parts) return !!(await db.gameEdit.count({ where: { gameId, byId: { not: hand.personId } } }));
      // The studio's name stands beside what someone changed who left since, so that counts as theirs too. What an Owner said yes to is nobody's.
      const theirsIn = new Set<string>(
        (await db.gameEdit.findMany({ where: { gameId, byId: { not: hand.personId } }, select: { part: true } })).map(
          ({ part }) => part,
        ),
      );
      return parts.some(part => theirsIn.has(part));
    },
    async gameForMaker(slug, makerUserId) {
      const row = await db.game.findFirst({
        where: { slug, makerUserId, state: { not: "thrown_away" } },
        include: {
          maker: { select: { adultOn: true } },
          pulls: {
            where: { editionId: null },
            select: { id: true },
            orderBy: [{ pulledAt: "desc" }, { id: "desc" }],
            take: 1,
          },
          clips: {
            select: { key: true, encodedAt: true, ladder: true },
            orderBy: [{ shape: "desc" }, { position: "asc" }],
          },
          heldClips: { select: { encodedAt: true, ladder: true } },
          pictures: { select: { position: true } },
          heldPictures: { select: { position: true } },
          _count: {
            select: {
              reviews: {
                where: { decision: "accepted", OR: [{ goesOutOn: null }, { outcome: { result: "applied" } }] },
              },
              updates: {
                where: {
                  OR: [
                    { waiting: true },
                    { heldTitle: { not: null } },
                    { heldBody: { not: null } },
                    { heldPictureKey: { not: null } },
                  ],
                },
              },
            },
          },
        },
      });
      if (!row) return null;
      const {
        maker,
        pulls,
        clips,
        heldClips,
        pictures,
        heldPictures,
        _count,
        heldAnswers,
        contentAnswers: stored,
        ...game
      } = row;
      const { rightAway, ...topics } = (stored ?? {}) as Prisma.JsonObject;
      const contentAnswers = Object.keys(topics).length ? topics : null;
      const newestPullId = pulls[0]?.id ?? null;
      const encoded = clips.filter(c => c.encodedAt && c.ladder.length);
      return {
        ...game,
        adultOn: maker.adultOn,
        newestPullId,
        contentAnswers,
        heldAnswers: heldAnswers as MakerGame["heldAnswers"],
        hasFiles: hasFiles(game, !!newestPullId),
        everLive: !!game.livePullId || _count.reviews > 0,
        clipCount: clips.length,
        encodedClips: encoded.length,
        poster: encoded[0] ? folder(encoded[0].key) + "poster.jpg" : undefined,
        pictures: pictures.length,
        hasHeldMedia: !!(heldClips.length || heldPictures.length || _count.updates),
        heldClipCount: heldClips.length,
        heldEncodedClips: heldClips.filter(c => c.encodedAt && c.ladder.length).length,
        addedPictures: addedTo(pictures, heldPictures),
        releaseAnswered: game.state !== "draft" || !!game.releasedAt || rightAway === true,
        ...(hand && { hand }),
      };
    },
    async taken(candidates) {
      const games = await db.game.findMany({ where: { slug: { in: candidates } }, select: { slug: true } });
      return games.map(game => game.slug);
    },
    gameCount: makerUserId => db.game.count({ where: { makerUserId, state: { not: "thrown_away" } } }),
    async create(data) {
      const [made] = await db.game.createManyAndReturn({
        data: [data],
        skipDuplicates: true,
        select: { slug: true, id: true },
      });
      if (!made) {
        const other = await freeSlug(data.slug, this.taken);
        throw new GameError(words.questions.taken(data.slug, other), 409, "name", other);
      }
      return made;
    },
    justBegun: (makerUserId, name, since) =>
      db.game.findFirst({
        where: { makerUserId, name, state: "draft", createdAt: { gt: since } },
        orderBy: { createdAt: "desc" },
        select: { id: true, slug: true },
      }),
    async save(id, { heldAnswers, contentAnswers, look, ...data }) {
      await db.game.update({
        where: { id },
        data: {
          ...data,
          ...(look !== undefined && { look: look === null ? values.DbNull : { ...look } }),
          ...(heldAnswers !== undefined && { heldAnswers: heldAnswers ?? values.DbNull }),
          ...(contentAnswers !== undefined && { contentAnswers: contentAnswers ?? values.DbNull }),
        },
      });
    },
    async agreed(userId, version) {
      return !!(await db.makerAgreement.count({ where: { userId, version } }));
    },
    async record(userId, version, acceptedAt) {
      await db.makerAgreement.createMany({ data: [{ userId, version, acceptedAt }], skipDuplicates: true });
    },
    async pullIds(gameId) {
      const pulls = await db.gamePull.findMany({ where: { gameId }, select: { id: true } });
      return pulls.map(pull => pull.id);
    },
    async ownsPull(gameId, id) {
      return !!(await db.gamePull.count({ where: { gameId, id, editionId: null } }));
    },
    async versionSent(gameId, pullId, sentAt) {
      if (await db.gameVersion.count({ where: { pullId } })) return;
      const { _max } = await db.gameVersion.aggregate({ where: { gameId }, _max: { number: true } });
      await db.gameVersion.create({ data: { gameId, pullId, sentAt, number: (_max.number ?? -1) + 1 } });
    },
    async versionLive(gameId, pullId, at, { ageRating, contentMarks }) {
      // The Worker before versions could have sent it, with no number.
      await this.versionSent(gameId, pullId, at);
      await db.gameVersionLive.create({ data: { gameId, pullId, at, ageRating, contentMarks } });
    },
    async versionNamed(gameId, pullId, name) {
      await db.gameVersion.updateMany({ where: { gameId, pullId }, data: { name } });
    },
    async versionsGone(gameId, goneAt) {
      await db.gameVersion.updateMany({ where: { gameId, goneAt: null }, data: { goneAt } });
      await emptyEditions(db, { id: gameId });
    },
    versionsUnsent: async gameId => {
      await unsendEditions(db, { id: gameId });
    },
    async versions(gameId) {
      const rows = await db.gameVersion.findMany({
        where: { gameId },
        orderBy: { number: "desc" },
        select: {
          pullId: true,
          number: true,
          name: true,
          sentAt: true,
          goneAt: true,
          pull: {
            select: {
              title: true,
              totalBytes: true,
              reviews: {
                where: { OR: [{ goesOutOn: null }, { outcome: { result: "applied" } }] },
                orderBy: [{ decidedAt: "desc" }, { createdAt: "desc" }],
                take: 1,
                select: {
                  decision: true,
                  decidedAt: true,
                  parts: { select: { part: true, reason: true, note: true } },
                },
              },
            },
          },
        },
      });
      const live = await db.gameVersionLive.findMany({
        where: { gameId },
        orderBy: { id: "desc" },
        select: { pullId: true, at: true, ageRating: true, contentMarks: true },
      });
      return {
        live,
        sent: rows.map(({ pull: { title, totalBytes, reviews }, ...row }) => ({
          ...row,
          name: row.name ?? title,
          bytes: Number(totalBytes),
          review: reviews[0] ?? null,
        })),
      };
    },
    async promoteMedia(gameId, publishedAt) {
      const removed: string[] = [];
      for (const { id } of await db.gameHeldClip.findMany({ where: { gameId }, select: { id: true } })) {
        const data = await db.gameHeldClip.delete({ where: { id } });
        const slot = { gameId, shape: data.shape, position: data.position };
        const old = await db.gameClip.findFirst({ where: slot });
        if (old) {
          await db.gameClip.delete({ where: { id: old.id } });
          removed.push(old.key, ladderFolderOf(old.key));
        }
        await db.gameClip.create({ data });
      }
      await db.gameUpdate.updateMany({ where: { gameId, waiting: true }, data: { waiting: false, publishedAt } });
      await db.$executeRaw`UPDATE "GameUpdate" SET
        title = coalesce("heldTitle", title), body = coalesce("heldBody", body),
        "pictureKey" = "heldPictureKey", "heldTitle" = NULL, "heldBody" = NULL, "heldPictureKey" = NULL,
        "updatedAt" = ${publishedAt}
        WHERE "gameId" = ${gameId} AND ("heldTitle" IS NOT NULL OR "heldBody" IS NOT NULL OR "heldPictureKey" IS NOT NULL)`;
      for (const data of await db.gameHeldPicture.findMany({ where: { gameId } })) {
        const old = await db.gamePicture.findFirst({ where: { gameId, position: data.position } });
        if (old) await db.gamePicture.delete({ where: { id: old.id } });
        await db.gamePicture.create({ data });
        await db.gameHeldPicture.delete({ where: { id: data.id } });
        if (old && !(await db.gameUpdate.count({ where: { gameId, pictureKey: old.key } }))) removed.push(old.key);
      }
      return removed;
    },
    async discardHeld(gameId, keepWho = false) {
      await this.dropAsk(gameId);
      if (!keepWho) await this.uncredit(gameId);
      const clips = await db.gameHeldClip.findMany({ where: { gameId }, select: { key: true } });
      const pictures = await db.gameHeldPicture.findMany({ where: { gameId }, select: { key: true } });
      const updates = await db.gameUpdate.findMany({
        where: { gameId },
        select: {
          heldPictureKey: true,
          pictureKey: true,
          waiting: true,
        },
      });
      await db.gameHeldClip.deleteMany({ where: { gameId } });
      await db.gameHeldPicture.deleteMany({ where: { gameId } });
      await db.gameUpdate.deleteMany({ where: { gameId, waiting: true } });
      await db.gameUpdate.updateMany({
        where: {
          gameId,
          OR: [{ heldTitle: { not: null } }, { heldBody: { not: null } }, { heldPictureKey: { not: null } }],
        },
        data: { heldTitle: null, heldBody: null, heldPictureKey: null },
      });
      const kept = new Set([
        ...(await db.gamePicture.findMany({ where: { gameId }, select: { key: true } })).map(row => row.key),
        ...updates.filter(u => !u.waiting).map(u => u.pictureKey),
      ]);
      return [
        ...clips.flatMap(({ key }) => [key, ladderFolderOf(key)]),
        ...pictures.map(p => p.key),
        ...updates
          .flatMap(u => [u.heldPictureKey, u.waiting ? u.pictureKey : null])
          .filter((key): key is string => !!key && !kept.has(key)),
      ];
    },
  };
}

/** Throws, with what the maker reads, when games can't be sent any more. It asks in the transaction that would send this one. */
export type StillOpen = (tx: Prisma.TransactionClient) => Promise<void>;

/**
 * Whether someone may still do what they could when their request began. It holds their place on the team, and whoever lets them go takes that
 * place away before their name goes off what they changed. So a slow upload can't leave a name behind.
 */
async function stillMay(tx: Prisma.TransactionClient, studioId: string, { personId, edits, own }: Hand) {
  if (own) return personId === studioId;
  const [now] = await tx.$queryRaw<{ role: string; edits: boolean }[]>`SELECT role::text, edits FROM "StudioMember"
    WHERE "studioId" = ${studioId} AND "userId" = ${personId} FOR SHARE`;
  return !!now && (now.role === "owner" || (edits && now.edits));
}

/** Whether a maker may change one more thing in Studio this minute. The API and the terminal count their own calls. */
export const mayChange = async (userId: string, clock: Clock = systemClock) =>
  (await createRateLimiter(prisma(), clock).hit("api:make:" + userId, { max: 60, windowMs: 60_000 })).allowed;

/** Whether a maker may send one more picture or clip in Studio. Each clip starts a machine that costs money while it runs. */
export const mayUpload = async (userId: string, clock: Clock = systemClock) =>
  (await createRateLimiter(prisma(), clock).hit("api:make-upload:" + userId, { max: 60, windowMs: 3_600_000 })).allowed;

export function gamesRepository(
  client = prisma(),
  transaction?: Prisma.TransactionClient,
  hand?: Hand,
): GamesRepository {
  function run<T>(work: (tx: Prisma.TransactionClient) => Promise<T>) {
    return transaction ? work(transaction) : client.$transaction(work);
  }
  return {
    ...gameStore(transaction ?? client, hand),
    async locked(slug, userId, action) {
      if (slugProblem(slug)) throw new GameError(words.questions.missing, 404);
      return run(async tx => {
        const rows = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM "Game"
          WHERE slug = ${slug} AND "makerUserId" = ${userId} AND state <> 'thrown_away' FOR UPDATE`;
        if (!rows.length) throw new GameError(words.questions.missing, 404);
        if (hand && !(await stillMay(tx, userId, hand))) throw new GameError(changesWords.wrong.left, 403);
        return action(gameStore(tx, hand), tx);
      });
    },
    byId: (id, action) =>
      run(async tx => {
        const [row] = await tx.$queryRaw<{ slug: string; makerUserId: string }[]>`SELECT slug, "makerUserId" FROM "Game"
        WHERE id = ${id} FOR UPDATE`;
        if (hand && row && !(await stillMay(tx, row.makerUserId, hand)))
          throw new GameError(changesWords.wrong.left, 403);
        const store = gameStore(tx, hand);
        const game = row && (await store.gameForMaker(row.slug, row.makerUserId));
        if (!game) throw new GameError(words.questions.missing, 404);
        return action(store, game);
      }),
  };
}
