import type { ContentAnswers } from "./content.ts";
import type { AskedOwner, MediaToOk } from "./asked.ts";
import type { Part } from "./questions.ts";
import { createHmac } from "node:crypto";
import { gameLook, lookIn, offeredSets, readLook } from "./look.ts";
import { original, type Editor } from "./game-theme.ts";
import type { Prisma } from "../../lib/server/generated/prisma/client.ts";
import { Prisma as values } from "../../lib/server/generated/prisma/browser.ts";
import { asked, inAsked } from "../../lib/words/asked.ts";
import { pickMakerWords } from "../../lib/words/maker/index.ts";
import { pickChangesWords } from "../../lib/words/changes/index.ts";
import { GameError, hasFiles, languageNames, freeSlug, slugProblem } from "./fields.ts";
import type { GameStore, GamesRepository, Hand, MakerGame } from "./ports.ts";
import { hasChanges } from "./held.ts";
import { linesOfGame, linesOfThings, same, type Line, type Thing, type ThingKind } from "./history.ts";
import type { ChangeKind } from "./history-rows.ts";
import { createRateLimiter } from "../../lib/server/rate-limit.ts";
import type { ReportInput } from "./reports.ts";
import { tens } from "../../lib/tens.ts";
import { keepsHistory, prisma } from "../../lib/server/db.ts";
import { CALENDAR_ZONE, systemClock, type Clock } from "../../lib/clock.ts";
import {
  editsAs,
  emptyEditions,
  heldParts,
  isAdultOn,
  NEWS_WAITS,
  noFiles,
  notLive,
  unsendEditions,
  type Viewer,
} from "../accounts/accounts.ts";
import { deleteLadderOf, isClipKey, ladderFolderOf, type LadderRepository } from "./ladders.ts";
import { CLIPS_MOST, PICTURES_MOST } from "./media.ts";
import { fileIdOf } from "../../lib/files/file-id.ts";
import type { FileStore } from "../../lib/files/store.ts";
import { mustStay, type GameFrom } from "../record/record.ts";
import { achievement, duration, visibleAges, type GameGlance, type GameScreen, type Gate, type Media } from "./page.ts";

const words = inAsked(pickMakerWords),
  changesWords = inAsked(pickChangesWords);

const clip = {
  where: { encodedAt: { not: null }, ladder: { isEmpty: false } },
  orderBy: [{ shape: "desc" as const }, { position: "asc" as const }],
  select: { key: true, ladder: true, durationMs: true },
} satisfies Prisma.Game$clipsArgs;
const folder = (key: string) => "/media/" + ladderFolderOf(key);
/** A clip that has its sizes: its first picture, and the size to watch it in. */
export const posterOf = (key: string, ladder: number[]) => ({
  poster: folder(key) + "poster.jpg",
  video: folder(key) + String(ladder.find(size => size >= 720) ?? ladder.at(-1)) + ".mp4",
});

export async function themeEditor(slug: string, makers: readonly string[], owners = makers): Promise<Editor | null> {
  const game = await prisma().game.findFirst({
    where: { slug, makerUserId: { in: [...makers] }, state: "live" },
    select: { makerUserId: true, look: true, heldAnswers: true, heldBannerKey: true, toFix: true },
  });
  if (!game) return null;
  const rejected = game.toFix.includes("page_look");
  const waits = (game.heldAnswers as MakerGame["heldAnswers"])?.page_look,
    look = gameLook(waits) ? waits : game.look;
  return {
    sets: offeredSets(),
    look: gameLook(look) ? readLook(look) : original,
    held: !!game.heldBannerKey && !rejected,
    rejected,
    ...(!owners.includes(game.makerUserId) && { edits: true as const }),
  };
}

const publicIdOf = (key: string) => key.split("/")[1] ?? "";
/** Where a game shows a clip or a picture to players, once it is live, and where one waits for a check or for the maker to send it. */
const shows = (key: string) => [
  { bannerKey: key },
  { pictures: { some: { key } } },
  { clips: { some: { key } } },
  { updates: { some: { pictureKey: key, waiting: false } } },
];
const holds = (key: string) => [
  { heldBannerKey: key },
  { heldPictures: { some: { key } } },
  { heldClips: { some: { key } } },
  { updates: { some: { OR: [{ pictureKey: key }, { heldPictureKey: key }] } } },
];
/**
 * Where a game's store has a picture: on an extra, also one that was taken out, and on what its maker works on. Who may load one of
 * those is for the store to say, so `pictureAccess` doesn't ask here.
 */
const sells = (key: string) => [
  { extras: { some: { pictureKey: key } } },
  { extraDrafts: { some: { pictureKey: key } } },
];

// A file can exist before its transaction commits, or after a cleanup fails.
// Only a published reference makes a picture public.
export async function pictureAccess(key: string, viewer: Viewer | null): Promise<"public" | "private" | null> {
  const publicId = publicIdOf(key);
  const published = await prisma().game.findFirst({
    where: { publicId, state: "live", OR: shows(key) },
    select: { id: true },
  });
  if (published) return "public";
  if (!viewer) return null;
  const preview = await prisma().game.findFirst({
    where: {
      publicId,
      ...(viewer.isStaff ? {} : { makerUserId: { in: editsAs(viewer) } }),
      OR: [...shows(key), ...holds(key)],
    },
    select: { id: true },
  });
  return preview ? "private" : null;
}

/** How many people have played a game, ever and this week. Test plays count for nothing: its maker's, staff's and playtesters'. */
export async function playersOf(gameId: string, now: Date) {
  const since = new Date(now.getTime() - 7 * 86400000);
  const [counts] = await prisma().$queryRaw<{ total: number; week: number }[]>`
    SELECT count(DISTINCT "userId")::int AS total,
      count(DISTINCT "userId") FILTER (WHERE "startedAt" >= ${since} AND "startedAt" <= ${now})::int AS week
    FROM "PlaySession" WHERE "gameId" = ${gameId} AND basis IN ('member', 'free_game')`;
  return counts!;
}

/** What the feed's answer about a live game lacks: what it plays with, and up to three of its maker's own pictures. */
export async function glanceOf(slug: string): Promise<GameGlance | null> {
  const game = await prisma().game.findFirst({
    where: { slug, state: "live" },
    select: { controls: true, pictures: { orderBy: { position: "asc" }, take: 3, select: { key: true, alt: true } } },
  });
  return (
    game && { controls: game.controls, pictures: game.pictures.map(({ key, alt }) => ({ src: "/media/" + key, alt })) }
  );
}

export async function gamePage(slug: string, viewer: Viewer | null, clock: Clock = systemClock): Promise<GameScreen> {
  const db = prisma();
  const now = new Date(clock.epochMs());
  const ages = visibleAges(viewer);
  const mine = { userId: { in: viewer ? [viewer.userId] : [] } };
  const game = await db.game.findFirst({
    where: { slug, ageRating: { in: ages }, state: { in: ["live", "taken_off", "taken_down"] } },
    select: {
      id: true,
      look: true,
      bannerKey: true,
      name: true,
      state: true,
      makerUserId: true,
      oneLine: true,
      about: true,
      releasedAt: true,
      ageRating: true,
      contentMarks: true,
      controls: true,
      playerModes: true,
      languages: true,
      genres: true,
      moods: true,
      showsPlayerCount: true,
      livePull: { select: { totalBytes: true } },
      editions: {
        where: openEditions(viewer),
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        select: { code: true, liveName: true, liveLine: true },
      },
      maker: {
        select: {
          name: true,
          status: true,
          adultOn: true,
          makerPage: { select: { name: true, photoKey: true, listed: true } },
        },
      },
      clips: clip,
      pictures: { orderBy: { position: "asc" }, select: { key: true, alt: true } },
      updates: {
        orderBy: [{ publishedAt: "desc" }, { id: "asc" }],
        where: { waiting: false, publishedAt: { lte: now } },
        select: { title: true, body: true, pictureKey: true, publishedAt: true },
      },
      // A retired one stays with the people who earned it, and nobody else sees it.
      achievements: {
        orderBy: [{ position: "asc" }, { id: "asc" }],
        where: { OR: [{ retired: false }, { players: { some: mine } }] },
        select: {
          title: true,
          description: true,
          hidden: true,
          retired: true,
          _count: { select: { players: true } },
          players: { where: mine, select: { earnedAt: true } },
        },
      },
    },
  });
  if (!game?.ageRating) return { state: "missing" };
  const { name, makerUserId, ageRating: age } = game;
  const maker = makerUserId === "ruken-custodian" ? "Ruken" : (game.maker.makerPage?.name ?? game.maker.name);
  const page = game.maker.makerPage;
  const photo =
    page?.listed && game.maker.status === "active" && isAdultOn(game.maker.adultOn, clock) ? page.photoKey : null;
  if (game.state !== "live") return { state: "gone", name, maker, removed: game.state === "taken_down" };
  const [other, counts] = await Promise.all([
    db.game.findMany({
      where: {
        makerUserId,
        slug: { not: slug },
        state: "live",
        ageRating: { in: ages },
        OR: [{ releasedAt: null }, { releasedAt: { lte: now } }],
      },
      orderBy: [{ releasedAt: "desc" }, { slug: "asc" }],
      select: { name: true, slug: true, clips: { ...clip, take: 1 } },
    }),
    playersOf(game.id, now),
  ]);
  const media: Media[] = game.clips.map(({ key, ladder, durationMs }) => ({
    kind: "video",
    folder: folder(key),
    ladder,
    label: name,
    poster: folder(key) + "poster.jpg",
    length: duration(durationMs ?? 0),
    src: folder(key) + String(ladder.find(size => size >= 720) ?? ladder.at(-1)) + ".mp4",
  }));
  for (const { alt, key } of game.pictures)
    media.push({ kind: "picture", label: alt, poster: "/media/" + key, src: "/media/" + key });
  const inTheirs = languageNames(asked());
  return {
    state: "ready",
    slug,
    name,
    maker,
    age,
    marks: game.contentMarks,
    signedIn: !!viewer,
    look: gameLook(game.look),
    banner: game.bannerKey && "/media/" + game.bannerKey,
    needsCheck: age === "age_18" && !viewer?.ageVerified,
    versions: game.editions.map(({ code, liveName, liveLine }) => ({ code, name: liveName!, line: liveLine! })),
    makerPhoto: photo && "/media/" + photo,
    line: game.about && game.about !== game.oneLine ? game.oneLine : null,
    about: [...(game.about ?? game.oneLine ?? "")].slice(0, 280).join(""),
    controls: game.controls,
    players: game.playerModes.map(
      code => words.questions.playerModes[code as keyof typeof words.questions.playerModes] ?? code,
    ),
    languages: game.languages.map(code => inTheirs[code] ?? code),
    tags: [...new Set([...game.genres, ...game.moods])],
    released: game.releasedAt,
    bytes: Number(game.livePull?.totalBytes ?? 0),
    week: !game.showsPlayerCount ? null : (tens(counts.week) ?? words.numbers.few),
    media,
    updates: game.updates.map(({ title, body, publishedAt, pictureKey }) => ({
      title,
      body,
      date: publishedAt,
      picture: pictureKey && "/media/" + pictureKey,
    })),
    achievements: game.achievements.map(row =>
      achievement(row, !!row.players.length, row._count.players, counts.total),
    ),
    more: other.map(({ name, slug, clips }) => ({
      name,
      slug,
      poster: clips[0] ? folder(clips[0].key) + "poster.jpg" : null,
    })),
  };
}

// Didit's browser return can precede its webhook. Never send the provider's refusal reason to the browser.
export async function checkResult(viewer: Viewer): Promise<Gate> {
  if (viewer.ageVerified) return "passed";
  const attempt = await prisma().ageCheckAttempt.findFirst({
    where: { userId: viewer.userId },
    orderBy: { createdAt: "desc" },
    select: { status: true },
  });
  if (!attempt) return "unavailable";
  return attempt.status === "failed" || attempt.status === "banned_face" ? "failed" : "waiting";
}

export function reportRepository(clock: Clock, db = prisma()) {
  return {
    limiter: createRateLimiter(db, clock),
    visibleGame: (slug: string, viewer: Viewer) =>
      db.game.findFirst({
        where: { slug, state: "live", livePullId: { not: null }, ageRating: { in: visibleAges(viewer) } },
        select: { id: true, makerUserId: true },
      }),
    mine: (userId: string, gameId: string) =>
      db.gameReport.findUnique({
        where: { userId_gameId: { userId, gameId } },
        select: { reason: true, note: true },
      }),
    async save(userId: string, gameId: string, input: ReportInput, changedAt: Date) {
      const data = { ...input, changedAt };
      const made = await db.gameReport.createMany({
        data: [{ userId, gameId, madeAt: changedAt, ...data }],
        skipDuplicates: true,
      });
      if (made.count) return "made" as const;
      await db.gameReport.update({ where: { userId_gameId: { userId, gameId } }, data });
      return "changed" as const;
    },
    async withdraw(userId: string, gameId: string) {
      await db.gameReport.deleteMany({ where: { userId, gameId } });
    },
    forReview: () =>
      db.gameReport.findMany({
        orderBy: { changedAt: "desc" },
        select: {
          reason: true,
          note: true,
          changedAt: true,
          game: { select: { id: true, slug: true, name: true, state: true } },
        },
      }),
  };
}

/** The parts of a game that an Owner's change writes anew. The others hold more than one answer, and a change can leave the rest as it was. */
const WHOLE: readonly Part[] = ["one_line", "about", "kind", "release", "files", "other_websites"];

function gameStore(db: Prisma.TransactionClient, hand?: Hand): GameStore {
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

export function ladderRepository(clock: Clock = systemClock, db = prisma()) {
  return {
    async unrecorded(gameId?: string) {
      const query = { where: { gameId, encodedAt: null }, select: { key: true } };
      return [...(await db.gameHeldClip.findMany(query)), ...(await db.gameClip.findMany(query))];
    },
    async updateGameClip(key, facts) {
      const where = { key, encodedAt: null };
      const data = { ...facts, encodedAt: new Date(clock.epochMs()) };
      // Promotion moves a key from held to public. Look in that order even if approval races the job.
      if (!(await db.gameHeldClip.updateMany({ where, data })).count) await db.gameClip.updateMany({ where, data });
    },
    /** Those of these clips that are in a game by an adult. */
    async byAdults(keys: string[]) {
      const games = await db.game.findMany({
        where: { publicId: { in: keys.map(publicIdOf) } },
        select: { publicId: true, maker: { select: { adultOn: true } } },
      });
      const adults = games.flatMap(({ publicId, maker }) => (isAdultOn(maker.adultOn, clock) ? publicId : []));
      return keys.filter(key => adults.includes(publicIdOf(key)));
    },
  } satisfies LadderRepository & {
    unrecorded(gameId?: string): Promise<{ key: string }[]>;
    byAdults(keys: string[]): Promise<string[]>;
  };
}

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

/** The game that has this clip or picture now, wherever in it or in its store, and who made the game. */
export const gameOfFile = (key: string, db: Prisma.TransactionClient = prisma()) =>
  db.game.findFirst({
    where: {
      publicId: publicIdOf(key),
      state: { not: "thrown_away" },
      OR: [...shows(key), ...holds(key), ...sells(key)],
    },
    select: { id: true, makerUserId: true },
  });

/**
 * The key of the clip or picture with this id (`fileIdOf`) and its game, or null when no game has it any more. `sentAt` is when it came,
 * which nothing says of a banner or of an extra's picture, and `isUp` whether players have it now.
 */
export async function fileById(
  id: string,
  db: Prisma.TransactionClient = prisma(),
): Promise<{ key: string; gameId: string; sentAt: Date | null; isUp: boolean } | null> {
  const key = { contains: id.slice(11) },
    file = { where: { key }, select: { key: true, createdAt: true } },
    sold = { where: { pictureKey: key }, select: { pictureKey: true } };
  const game = await db.game.findFirst({
    where: { publicId: id.slice(0, 10), state: { not: "thrown_away" } },
    select: {
      id: true,
      state: true,
      bannerKey: true,
      heldBannerKey: true,
      clips: file,
      heldClips: file,
      pictures: file,
      heldPictures: file,
      extras: sold,
      extraDrafts: sold,
      updates: {
        where: { OR: [{ pictureKey: key }, { heldPictureKey: key }] },
        select: { pictureKey: true, heldPictureKey: true, waiting: true },
      },
    },
  });
  if (!game) return null;
  const { clips, heldClips, pictures, heldPictures, updates, extras, extraDrafts } = game,
    rows = [...clips, ...pictures, ...heldClips, ...heldPictures];
  const out = [
    game.bannerKey,
    ...updates.map(post => (post.waiting ? null : post.pictureKey)),
    ...extras.map(extra => extra.pictureKey),
    ...[...clips, ...pictures].map(row => row.key),
  ];
  const found = [
    ...out,
    game.heldBannerKey,
    ...updates.flatMap(post => [post.pictureKey, post.heldPictureKey]),
    ...extraDrafts.map(draft => draft.pictureKey),
    ...rows.map(row => row.key),
  ].find(one => one && fileIdOf(one) === id);
  return found
    ? {
        key: found,
        gameId: game.id,
        sentAt: rows.find(row => row.key === found)?.createdAt ?? null,
        isUp: game.state === "live" && out.includes(found),
      }
    : null;
}

/**
 * What makers put in their games since then, and whose each is. `ready` is false for a clip that has no sizes yet, however long ago it came.
 * A picture that only news has is new when the news last changed, and one of an extra when its maker last changed what they work on, or
 * when a person let it in. A banner has no time of its own: one that waits for a check is always among them, and one that is in the game is
 * while the game changed since then.
 */
export async function newFiles(since: Date, db = prisma()) {
  const made = { OR: [{ encodedAt: null }, { encodedAt: { gte: since } }] },
    added = { createdAt: { gte: since } };
  const clip = { where: made, select: { key: true, encodedAt: true } },
    picture = { where: added, select: { key: true } };
  const news = { updatedAt: { gte: since }, OR: [{ pictureKey: { not: null } }, { heldPictureKey: { not: null } }] };
  const sold = { pictureKey: { not: null }, acceptedAt: { gte: since } },
    drafted = { pictureKey: { not: null }, updatedAt: { gte: since } };
  const games = await db.game.findMany({
    where: {
      state: { not: "thrown_away" },
      OR: [
        { clips: { some: made } },
        { heldClips: { some: made } },
        { pictures: { some: added } },
        { heldPictures: { some: added } },
        { updates: { some: news } },
        { extras: { some: sold } },
        { extraDrafts: { some: drafted } },
        { heldBannerKey: { not: null } },
        { bannerKey: { not: null }, updatedAt: { gte: since } },
      ],
    },
    select: {
      bannerKey: true,
      heldBannerKey: true,
      updatedAt: true,
      maker: { select: { id: true, adultOn: true } },
      clips: clip,
      heldClips: clip,
      pictures: picture,
      heldPictures: picture,
      updates: { where: news, select: { pictureKey: true, heldPictureKey: true } },
      extras: { where: sold, select: { pictureKey: true } },
      extraDrafts: { where: drafted, select: { pictureKey: true } },
    },
  });
  return games.flatMap(
    ({
      bannerKey,
      heldBannerKey,
      updatedAt,
      maker,
      clips,
      heldClips,
      pictures,
      heldPictures,
      updates,
      extras,
      extraDrafts,
    }) => [
      ...[...clips, ...heldClips].map(({ key, encodedAt }) => ({ key, maker, ready: !!encodedAt })),
      ...[
        ...new Set([
          ...[...pictures, ...heldPictures].map(({ key }) => key),
          ...updates.flatMap(post => [post.pictureKey, post.heldPictureKey]),
          ...[...extras, ...extraDrafts].map(({ pictureKey }) => pictureKey),
          heldBannerKey,
          updatedAt >= since ? bannerKey : null,
        ]),
      ].flatMap(key => (key ? [{ key, maker, ready: true }] : [])),
    ],
  );
}

/** Holds a game until the transaction ends, so nothing in it is added, sent, let in or taken away meanwhile. */
export const holdGame = (tx: Prisma.TransactionClient, id: string) =>
  tx.$queryRaw`SELECT id FROM "Game" WHERE id = ${id} FOR UPDATE`;
/** The same for the game that this file was put in, whatever became of either. Answers the game when it has the file now. */
export async function holdGameOf(tx: Prisma.TransactionClient, key: string) {
  await tx.$queryRaw`SELECT id FROM "Game" WHERE "publicId" = ${publicIdOf(key)} FOR UPDATE`;
  return gameOfFile(key, tx);
}
/**
 * Deletes a clip or a picture that left its game, unless it must stay (`mustStay`), and answers whether it does. Its game is held, so one
 * that was locked by mistake and is back in it isn't deleted. A clip's sizes go either way: anyone is served those, and the encoder can
 * have made them again while the clip was taken out.
 */
export const dropRemoved = (key: string, files: FileStore, now: Date) =>
  prisma().$transaction(
    async tx => {
      if (await holdGameOf(tx, key)) return false;
      const stays = (await mustStay(files, [key], now, tx)).size > 0;
      if (!stays) await files.delete(key);
      if (isClipKey(key)) await deleteLadderOf(files, key);
      return stays;
    },
    { maxWait: 10_000, timeout: 30_000 },
  );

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

export async function playerNumbers(gameId: string, start: Date, end: Date, inclusive: boolean) {
  type Summary = {
    ever: boolean;
    played: number;
    newcomers: number;
    ms: number;
    wishlists: number;
    daily: { day: string; people: number }[];
    retention: { days: number; eligible: number; returned: number }[];
  };
  const [row] = await prisma().$queryRaw<Summary[]>`
    WITH eligible AS (
      SELECT id, "userId", "startedAt", ("startedAt" AT TIME ZONE ${CALENDAR_ZONE})::date AS day,
        min("startedAt") OVER (PARTITION BY "userId") AS first
      FROM "PlaySession" WHERE "gameId" = ${gameId} AND "userId" IS NOT NULL AND basis IN ('member','free_game')
        AND ("startedAt" < ${end} OR (${inclusive} AND "startedAt" = ${end}))
    ), plays AS (
      SELECT * FROM eligible WHERE "startedAt" >= ${start}
    ), people AS (
      SELECT DISTINCT "userId", first, (first AT TIME ZONE ${CALENDAR_ZONE})::date AS joined FROM plays
    ), beats AS (
      SELECT attentive, "receivedAt" - lag("receivedAt", 1, "startedAt")
        OVER (PARTITION BY "sessionId" ORDER BY "receivedAt", b.id) AS gap
      FROM plays s JOIN "PlayBeat" b ON b."sessionId" = s.id
      WHERE "receivedAt" < ${end} OR (${inclusive} AND "receivedAt" = ${end})
    ), daily AS (
      SELECT to_char(day, 'YYYY-MM-DD') AS day, count(DISTINCT "userId") AS people FROM plays GROUP BY day
    ), retention AS (
      SELECT days, count(*) AS eligible, count(r."userId") AS returned
      FROM people p CROSS JOIN (VALUES (1),(7),(30)) AS offsets(days)
      LEFT JOIN (SELECT DISTINCT "userId", day FROM plays) r
        ON r."userId" = p."userId" AND r.day = joined + days
      WHERE first >= ${start} AND joined + days <= (${end}::timestamptz AT TIME ZONE ${CALENDAR_ZONE})::date
      GROUP BY days
    )
    SELECT EXISTS (SELECT FROM eligible) AS ever, count(*)::int AS played,
      count(*) FILTER (WHERE first >= ${start})::int AS newcomers,
      (SELECT coalesce(sum(least(45000, greatest(0, extract(epoch FROM gap) * 1000))), 0)::float8
        FROM beats WHERE attentive) AS ms,
      (SELECT count(*)::int FROM "Wishlist" w JOIN "Game" g ON g.id = w."gameId"
        WHERE w."gameId" = ${gameId} AND w."userId" <> g."makerUserId" AND "addedAt" >= ${start}
        AND ("addedAt" < ${end} OR (${inclusive} AND "addedAt" = ${end}))) AS wishlists,
      (SELECT coalesce(json_agg(daily ORDER BY day), '[]') FROM daily) AS daily,
      (SELECT coalesce(json_agg(retention), '[]') FROM retention) AS retention
    FROM people`;
  return row!;
}

/**
 * Whether a person can play a version of a game: the live one, or one that waits for a check and was copied whole. Whoever calls
 * holds the game. An extra or an achievement is sent, and let in, only while this is so.
 */
export async function hasPlayable(tx: Prisma.TransactionClient, id: string) {
  const waiting = { pendingPullId: { not: null }, pendingSince: { not: null }, pullProblem: null };
  return !!(await tx.game.count({ where: { id, OR: [{ livePullId: { not: null } }, waiting] } }));
}

type Placed = readonly { position: number }[];
/** How many of the pictures that wait go where a game has none now. The others take the place of one. */
export const addedTo = (pictures: Placed, held: Placed) =>
  held.filter(({ position }) => !pictures.some(one => one.position === position)).length;

// The maker's list and single-game read use the same effective review, never a decision held for Friday.
export function v1MakerGames(makerUserId: string, slug?: string) {
  const first = { where: { position: 0 }, select: { shape: true, bytes: true } };
  return prisma().game.findMany({
    where: { makerUserId, slug, state: { not: "thrown_away" } },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    select: {
      slug: true,
      name: true,
      state: true,
      stateReason: true,
      oneLine: true,
      ageRating: true,
      contentMarks: true,
      about: true,
      genres: true,
      moods: true,
      controls: true,
      playerModes: true,
      serverAreas: true,
      languages: true,
      playsOffline: true,
      goodToKnow: true,
      contentAnswers: true,
      contentNote: true,
      releasedAt: true,
      madeWith: true,
      heldAnswers: true,
      pictures: { select: { position: true } },
      heldPictures: { select: { position: true } },
      _count: { select: { clips: { where: clip.where }, heldClips: { where: clip.where } } },
      heldAgeRating: true,
      heldContentMarks: true,
      showsPlayerCount: true,
      repoFullName: true,
      zipName: true,
      repoBranch: true,
      repoFolder: true,
      connectHosts: true,
      pullProblem: true,
      pendingSince: true,
      pendingPullId: true,
      livePullId: true,
      toFix: true,
      clips: first,
      heldClips: first,
      pulls: { where: { editionId: null }, take: 1, select: { id: true } },
      reviews: {
        where: { OR: [{ goesOutOn: null }, { outcome: { result: "applied" } }] },
        orderBy: [{ decidedAt: "desc" }, { createdAt: "desc" }],
        take: 1,
        select: { decision: true, parts: { select: { part: true, reason: true, note: true } } },
      },
    },
  });
}

export function makerGameCount(makerUserId: string) {
  return prisma().game.count({ where: { makerUserId, state: { not: "thrown_away" } } });
}

/** The picture of their newest game that players can find. */
export async function makerPicture(makerUserId: string) {
  const game = await prisma().game.findFirst({
    where: { makerUserId, state: "live", livePullId: { not: null }, clips: { some: clip.where } },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    select: { clips: { ...clip, take: 1 } },
  });
  return game?.clips[0] ? folder(game.clips[0].key) + "poster.jpg" : null;
}

/** How many people played each of these games since a moment, counted as Numbers does, and how many have it on their wishlist. */
export async function gameCounts(ids: string[], since: Date) {
  if (!ids.length) return new Map<string, { played: number; wished: number }>();
  const rows = await prisma().$queryRaw<{ id: string; played: number; wished: number }[]>`
    SELECT g.id,
      (SELECT count(DISTINCT s."userId")::int FROM "PlaySession" s
        WHERE s."gameId" = g.id AND s."userId" IS NOT NULL AND s.basis IN ('member','free_game') AND s."startedAt" >= ${since}) AS played,
      (SELECT count(*)::int FROM "Wishlist" w WHERE w."gameId" = g.id AND w."userId" <> g."makerUserId") AS wished
    FROM "Game" g WHERE g.id = ANY(${ids}::text[])`;
  return new Map(rows.map(({ id, played, wished }) => [id, { played, wished }]));
}

export async function makerGames(makerUserId: string) {
  const games = await prisma().game.findMany({
    where: { makerUserId, state: { not: "thrown_away" } },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      slug: true,
      name: true,
      state: true,
      releasedAt: true,
      pendingSince: true,
      toFix: true,
      clips: { ...clip, take: 1 },
      oneLine: true,
      about: true,
      genres: true,
      moods: true,
      playerModes: true,
      playsOffline: true,
      contentAnswers: true,
      repoFullName: true,
      zipName: true,
      madeWith: true,
      pullProblem: true,
      _count: { select: { pictures: true, pulls: { where: { editionId: null } }, clips: { where: clip.where } } },
    },
  });
  return games.map(({ _count, contentAnswers, clips, ...game }) => {
    const { rightAway, ...answers } = (contentAnswers ?? {}) as Prisma.JsonObject;
    return {
      ...game,
      contentAnswers: Object.keys(answers).length ? answers : null,
      releaseAnswered: !!game.releasedAt || rightAway === true,
      hasFiles: hasFiles(game, _count.pulls > 0),
      encodedClips: _count.clips,
      pictures: _count.pictures,
      poster: clips[0] ? folder(clips[0].key) + "poster.jpg" : null,
    };
  });
}

export const gameCards: import("./ports.ts").ReadGameCards = async (viewer, ids, includeGone = false) => {
  if (!ids.length) return new Map();
  const games = await prisma().game.findMany({
    where: {
      id: { in: ids },
      ageRating: { in: visibleAges(viewer) },
      state: includeGone ? undefined : "live",
      livePullId: includeGone ? undefined : { not: null },
    },
    select: { id: true, name: true, slug: true, state: true, livePullId: true, clips: { ...clip, take: 1 } },
  });
  return new Map(
    games.map(({ id, name, slug, state, livePullId, clips }) => [
      id,
      {
        name,
        slug: state === "live" && livePullId ? slug : null,
        poster: state === "live" && livePullId && clips[0] ? folder(clips[0].key) + "poster.jpg" : null,
      },
    ]),
  );
};

// What someone who can edit changed in a studio's game, for the Owner who says yes to it and for the team.
const askerNamed = { select: { name: true, makerPage: { select: { name: true } } } } as const;
const askerName = (row: { name: string; makerPage: { name: string } | null } | null) =>
  row && (row.makerPage?.name ?? row.name);
const askSelect = { at: true, words: true, by: askerNamed, back: askerNamed } as const;
type AskRow = {
  at: Date;
  words: string | null;
  by: Parameters<typeof askerName>[0];
  back: Parameters<typeof askerName>[0];
};
/** An Owner's note, as whoever reads it sees it. With none, a line in their own language says that notes are off. */
export const noteIn = (words: string) => words || changesWords.sendBack.instead;
const askIn = ({ at, words, by, back }: AskRow) => ({
  by: askerName(by),
  at,
  back: words === null ? null : { by: askerName(back), words: noteIn(words) },
});

/** What an Owner is asked about a game, and who changed which part. Null for a maker's own game, where nobody asks. */
export async function askedOf({ id, hand, makerUserId }: MakerGame): Promise<AskedOwner | null> {
  if (!hand || hand.own) return null;
  const [row, edits, waits] = await Promise.all([
    prisma().ownerAsk.findFirst({ where: { gameId: id, awardId: null, languageId: null }, select: askSelect }),
    prisma().gameEdit.findMany({
      where: { gameId: id, byId: { not: makerUserId } },
      select: { part: true, by: askerNamed },
    }),
    !hand.edits && gameStore(prisma(), hand).othersWork(id),
  ]);
  return {
    edits: hand.edits,
    waits,
    ask: row && askIn(row),
    who: Object.fromEntries(edits.map(({ part, by }) => [part, askerName(by)!])) as Partial<Record<Part, string>>,
  };
}

const mediaAt = (key: string) => "/media/" + key;
/** The clips, pictures and news an Owner looks at: what waits in a live game, and all of them in one that was never out. */
export async function mediaToOk(game: MakerGame): Promise<MediaToOk> {
  const live = game.state === "live",
    gameId = game.id,
    db = prisma(),
    byPlace = [{ position: "asc" as const }];
  const clip = {
    where: { gameId },
    orderBy: [{ shape: "desc" as const }, ...byPlace],
    select: { key: true, shape: true, position: true, encodedAt: true, ladder: true },
  };
  const still = { where: { gameId }, orderBy: byPlace, select: { key: true, position: true, alt: true } };
  const [clips, pictures, posts, outClips, outPictures] = await Promise.all([
    live ? db.gameHeldClip.findMany(clip) : db.gameClip.findMany(clip),
    live ? db.gameHeldPicture.findMany(still) : db.gamePicture.findMany(still),
    db.gameUpdate.findMany({
      where: { gameId, ...(live && NEWS_WAITS) },
      orderBy: { publishedAt: "desc" },
      select: {
        id: true,
        title: true,
        body: true,
        pictureKey: true,
        heldTitle: true,
        heldBody: true,
        heldPictureKey: true,
        waiting: true,
        tell: { select: { updateId: true } },
      },
    }),
    live ? db.gameClip.findMany(clip) : [],
    live ? db.gamePicture.findMany(still) : [],
  ]);
  const shown = ({ key, encodedAt, ladder }: (typeof clips)[number]) =>
    encodedAt && ladder.length ? posterOf(key, ladder) : { poster: null, video: null };
  return {
    clips: clips.map(clip => {
      const old = outClips.find(({ shape, position }) => shape === clip.shape && position === clip.position);
      return { shape: clip.shape, ...shown(clip), was: old ? shown(old) : null };
    }),
    pictures: pictures.map(({ key, alt, position }) => {
      const old = outPictures.find(one => one.position === position);
      return { src: mediaAt(key), alt, was: old ? { src: mediaAt(old.key), alt: old.alt } : null };
    }),
    posts: posts.map(post => {
      const changed = live && !post.waiting,
        key = changed ? post.heldPictureKey : post.pictureKey;
      return {
        id: post.id,
        title: post.heldTitle ?? post.title,
        body: post.heldBody ?? post.body,
        picture: key && mediaAt(key),
        was: changed
          ? { title: post.title, body: post.body, picture: post.pictureKey && mediaAt(post.pictureKey) }
          : null,
        // News that is out was told already.
        tells: !changed && !!post.tell,
      };
    }),
    banner:
      live && game.heldBannerKey
        ? { now: game.bannerKey ? mediaAt(game.bannerKey) : null, next: mediaAt(game.heldBannerKey) }
        : null,
    look:
      live && game.heldAnswers?.page_look ? { now: lookIn(game.look), next: lookIn(game.heldAnswers.page_look) } : null,
  };
}

/** Everything a studio's team asked an Owner about, or had sent back, the newest first. An achievement and a language are each asked about by themselves. */
export async function asksIn(studioId: string) {
  const rows = await prisma().ownerAsk.findMany({
    where: { game: { makerUserId: studioId, state: { in: ["draft", "sent_back", "live", "waiting", "taken_off"] } } },
    orderBy: [{ at: "desc" }, { id: "desc" }],
    select: {
      id: true,
      ...askSelect,
      byId: true,
      backAt: true,
      game: { select: { slug: true, name: true, state: true } },
      award: { select: { id: true, code: true, title: true, achievementId: true } },
      language: { select: { code: true } },
    },
  });
  return rows.map(({ id, byId, backAt, game, award, language, ...row }) => ({
    id,
    byId,
    backAt,
    game,
    ...askIn(row),
    // The change to one that is out has that one's address.
    award: award && { id: award.achievementId ?? award.id, code: award.code, name: award.title },
    language: language && language.code,
  }));
}
export type AskIn = Awaited<ReturnType<typeof asksIn>>[number];

/** What waits for this person: an Owner has each ask that nobody answered, and someone who can edit has theirs that came back. */
export const asksFor = async (studioId: string, { personId, edits }: { personId: string; edits: boolean }) =>
  (await asksIn(studioId)).filter(one => (edits ? one.back && one.byId === personId : !one.back));

// The versions of a game that players pick from (editions.ts).

const editionPull = {
  select: { totalBytes: true, title: true, commitSha: true, connectHosts: true, pulledAt: true },
} as const;

/** Every version of a game beside the one for everyone, the oldest first, as its maker works on them. */
export async function editionRows(gameId: string, db: Prisma.TransactionClient = prisma()) {
  const rows = await db.gameEdition.findMany({
    where: { gameId, goneAt: null },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    include: { newPull: editionPull, livePull: editionPull },
  });
  return rows.map(({ contentAnswers, ...row }) => ({
    ...row,
    contentAnswers: contentAnswers as ContentAnswers | null,
  }));
}
export type EditionRow = Awaited<ReturnType<typeof editionRows>>[number];

/**
 * Which versions someone sees: those players have, for an age that is theirs. One for grown-ups only shows to someone who has shown
 * their age, so nobody else is told that there is one.
 */
export const openEditions = (viewer: Pick<Viewer, "ageBand" | "ageVerified"> | null) =>
  ({
    livePullId: { not: null },
    goneAt: null,
    liveAge: { in: visibleAges(viewer).filter(age => age !== "age_18" || viewer?.ageVerified) },
  }) satisfies Prisma.GameEditionWhereInput;

export function editionStore(tx: Prisma.TransactionClient, gameId: string) {
  return {
    rows: () => editionRows(gameId, tx),
    add: (data: { code: string; name: string; line: string; adults: boolean }, at: Date) =>
      tx.gameEdition.create({ data: { ...data, gameId, createdAt: at, changedAt: at } }),
    save: (
      id: string,
      data: Omit<Prisma.GameEditionUncheckedUpdateInput, "contentAnswers"> & { contentAnswers?: ContentAnswers },
    ) => tx.gameEdition.update({ where: { id }, data }),
    /** Throws one away, and answers the folders of its files. What was played and what staff answered keep pointing at it. */
    async drop(id: string, publicId: string, at: Date) {
      const pulls = await tx.gamePull.findMany({ where: { editionId: id }, select: { id: true } });
      await tx.gameEdition.update({ where: { id }, data: { ...notLive, ...noFiles, code: id, goneAt: at } });
      return pulls.map(one => `files/${publicId}/${one.id}/`);
    },
  };
}

/** Puts a version out as its maker sent it, for whoever may see one of its age. A person at Ruken said yes. */
export async function acceptEdition(tx: Prisma.TransactionClient, id: string, at: Date, clock: Clock) {
  const { name, line, adults, ageRating, contentMarks, newPullId, livePullId, game } =
    await tx.gameEdition.findUniqueOrThrow({
      where: { id },
      include: { game: { select: { maker: { select: { adultOn: true } } } } },
    });
  // Asked again, as for a game: a maker's age can be put right while theirs waits.
  if (adults && !isAdultOn(game.maker.adultOn, clock)) throw new GameError(words.content.adult);
  await tx.gameEdition.update({
    where: { id },
    data: {
      ...noFiles,
      livePullId: newPullId ?? livePullId,
      liveName: name,
      liveLine: line,
      liveAge: ageRating,
      liveMarks: contentMarks,
      liveAt: at,
      changedAt: at,
    },
  });
}

/** Files that came for a version take the place of what its maker had. One that waited for a check is theirs to send again. */
export async function editionLanded(
  tx: Prisma.TransactionClient,
  id: string,
  newPullId: string,
  from: Pick<EditionRow, "repoFullName" | "repoBranch" | "repoFolder" | "zipName">,
  at: Date,
) {
  await tx.gameEdition.update({
    where: { id },
    data: { ...from, newPullId, state: "draft", sentAt: null, changedAt: at },
  });
}

export interface ClipSeen {
  publicId: string;
  name: string;
  shown: boolean;
  watched: boolean;
  played: boolean;
}
/** Its own bucket, so that watching the feed can't spend anything else someone may do. The address is kept scrambled. */
export function clipCountLimit(
  userId: string | undefined,
  address: () => string,
  secret: string,
  clock: Clock = systemClock,
) {
  const key = userId ? "user:" + userId : "address:" + createHmac("sha256", secret).update(address()).digest("hex");
  return createRateLimiter(prisma(), clock).hit("api:clip-counts:" + key, { max: 60, windowMs: 60_000 });
}
/** Only a clip that is a live game's now has a count, and never by its own maker, or anyone on its studio's team. Rows are taken in one order, so two feeds never wait for each other. */
export async function addClipDays(seen: ClipSeen[], viewerId: string | null, day: string) {
  const sorted = [...seen].sort(
    (a, b) => a.publicId.localeCompare(b.publicId, "en") || a.name.localeCompare(b.name, "en"),
  );
  const list = <K extends keyof ClipSeen>(key: K) => sorted.map(one => one[key]);
  await prisma().$executeRaw`
    INSERT INTO "ClipDay" ("gameId", clip, day, shown, watched, played)
    SELECT g.id, s.name, ${day}::date, s.shown::int, s.watched::int, s.played::int
    FROM unnest(${list("publicId")}::text[], ${list("name")}::text[], ${list("shown")}::boolean[], ${list("watched")}::boolean[], ${list("played")}::boolean[])
      WITH ORDINALITY AS s(game, name, shown, watched, played, n)
    JOIN "Game" g ON g."publicId" = s.game AND g.state = 'live' AND g."makerUserId" IS DISTINCT FROM ${viewerId}
      AND NOT EXISTS (SELECT FROM "StudioMember" m WHERE m."studioId" = g."makerUserId" AND m."userId" = ${viewerId})
    WHERE EXISTS (SELECT FROM "GameClip" c WHERE c."gameId" = g.id AND c."encodedAt" IS NOT NULL
      AND c.key IN ('clips/' || s.game || '/' || s.name || '.mp4', 'clips/' || s.game || '/' || s.name || '.webm', 'clips/' || s.game || '/' || s.name || '.mov'))
    ORDER BY s.n
    ON CONFLICT ("gameId", clip, day) DO UPDATE SET shown = "ClipDay".shown + EXCLUDED.shown,
      watched = "ClipDay".watched + EXCLUDED.watched, played = "ClipDay".played + EXCLUDED.played`;
}
/** Every count of the game's days after `after`, or of all its days, also of clips that are gone, and of each clip it has now. */
export async function clipsWithDays(gameId: string, after: string | null) {
  const [days, clips] = await Promise.all([
    prisma().$queryRaw<{ clip: string; shown: number; watched: number; played: number }[]>`
      SELECT clip, sum(shown)::float8 AS shown, sum(watched)::float8 AS watched, sum(played)::float8 AS played
      FROM "ClipDay" WHERE "gameId" = ${gameId} AND (${after}::date IS NULL OR day > ${after}::date) GROUP BY clip`,
    prisma().gameClip.findMany({
      where: { ...clip.where, gameId },
      orderBy: clip.orderBy,
      select: { key: true, shape: true, position: true },
    }),
  ]);
  const none = { shown: 0, watched: 0, played: 0 },
    total = days.reduce(
      (sum, day) => ({
        shown: sum.shown + day.shown,
        watched: sum.watched + day.watched,
        played: sum.played + day.played,
      }),
      none,
    );
  return {
    total,
    clips: clips.map(({ key, shape, position }) => ({
      shape,
      n: position + 1,
      poster: folder(key) + "poster.jpg",
      ...(days.find(day => ladderFolderOf(key).endsWith(`/${day.clip}/`)) ?? none),
    })),
  };
}

/** Kept once for a play, and only for one that Numbers counts. */
export const keepCame = (sessionId: string, source: string, device: string) => prisma().$executeRaw`
  INSERT INTO "PlayCame" ("sessionId", source, device) SELECT id, ${source}::"CameFrom", ${device}::"PlayedOn"
  FROM "PlaySession" WHERE id = ${sessionId} AND "userId" IS NOT NULL AND basis IN ('member','free_game') ON CONFLICT DO NOTHING`;

export const cameOnTablet = (sessionId: string) =>
  prisma().playCame.updateMany({ where: { sessionId, device: "computer" }, data: { device: "tablet" } });

/** How many plays that began on a clip in the feed lasted 5 minutes, as Time per player counts them. */
export async function longFeedPlays(gameId: string, start: Date, end: Date): Promise<number> {
  const [row] = await prisma().$queryRaw<{ plays: number }[]>`
    WITH beats AS (
      SELECT s.id, b.attentive, b."receivedAt" - lag(b."receivedAt", 1, s."startedAt") OVER (PARTITION BY s.id ORDER BY b."receivedAt", b.id) AS gap
      FROM "PlaySession" s JOIN "PlayCame" c ON c."sessionId" = s.id JOIN "PlayBeat" b ON b."sessionId" = s.id
      WHERE s."gameId" = ${gameId} AND s."startedAt" >= ${start} AND s."startedAt" <= ${end} AND c.source = 'feed' AND s.basis IN ('member','free_game')
    )
    SELECT count(*)::int AS plays FROM (SELECT id FROM beats WHERE attentive GROUP BY id
      HAVING sum(least(45, greatest(0, extract(epoch FROM gap)))) >= 300) long`;
  return row!.plays;
}

/** Each player once, by the first of their plays in these days that says what brought them. */
export const cameGroups = (gameId: string, start: Date, end: Date) => prisma().$queryRaw<
  { what: string; key: string; people: number }[]
>`
  WITH first AS (
    SELECT DISTINCT ON (s."userId") CASE c.source WHEN 'feed_page' THEN 'feed' ELSE c.source::text END AS source, c.device::text AS device, u."countryCode" AS country
    FROM "PlaySession" s JOIN "PlayCame" c ON c."sessionId" = s.id JOIN "User" u ON u.id = s."userId"
    WHERE s."gameId" = ${gameId} AND s."startedAt" >= ${start} AND s."startedAt" <= ${end} AND s.basis IN ('member','free_game')
    ORDER BY s."userId", s."startedAt", s.id
  )
  SELECT what, key, count(*)::int AS people FROM first
    CROSS JOIN LATERAL (VALUES ('source', source), ('device', device), ('country', country)) AS facts(what, key)
  WHERE key IS NOT NULL GROUP BY what, key
  ORDER BY what, CASE WHEN count(*) < 10 THEN 0 ELSE round(count(*) / 10.0) END DESC, key`;

/** Of the people who first played a game like this one between two times, how many came back the day after. Its maker's other games don't count. */
export async function nextDayOfGamesLike(gameId: string, start: Date, end: Date) {
  const [row] = await prisma().$queryRaw<{ games: number; eligible: number; returned: number }[]>`
    WITH alike AS (
      SELECT o.id FROM "Game" g JOIN "Game" o ON o.genres && g.genres AND o.state = 'live' AND o."makerUserId" <> g."makerUserId" WHERE g.id = ${gameId}
    ), days AS (
      SELECT s."gameId", s."userId", (s."startedAt" AT TIME ZONE ${CALENDAR_ZONE})::date AS day
      FROM "PlaySession" s JOIN alike a ON a.id = s."gameId"
      WHERE s."userId" IS NOT NULL AND s.basis IN ('member','free_game') AND s."startedAt" >= ${start} AND s."startedAt" <= ${end}
      GROUP BY 1, 2, 3
    ), joined AS (
      SELECT "gameId", "userId", min(day) AS day FROM days d WHERE NOT EXISTS (SELECT FROM "PlaySession" p
        WHERE p."gameId" = d."gameId" AND p."userId" = d."userId" AND p.basis IN ('member','free_game') AND p."startedAt" < ${start})
      GROUP BY 1, 2 HAVING min(day) < (${end}::timestamptz AT TIME ZONE ${CALENDAR_ZONE})::date
    )
    SELECT count(DISTINCT j."gameId")::int AS games, count(*)::int AS eligible, count(d.day)::int AS returned
    FROM joined j LEFT JOIN days d ON d."gameId" = j."gameId" AND d."userId" = j."userId" AND d.day = j.day + 1`;
  return row!;
}

// ---- Writing a maker's history down (history.ts) --------------------------------------------------------------------

type Db = Pick<Prisma.TransactionClient, "gameChange">;
type Whose = Pick<MakerGame, "id" | "makerUserId">;
const jsonOf = (value: unknown) => (value === undefined || value === null ? values.DbNull : value);

/** Writes these lines down, by whoever acts now: `hand`, or the maker with a game of their own. */
export async function noteLines(
  db: Db,
  { id: gameId, makerUserId }: Whose,
  hand: Hand | undefined,
  lines: readonly Line[],
  at: Date,
) {
  if (!keepsHistory()) return;
  const who = { byId: hand?.personId ?? makerUserId, helper: hand?.helper ?? null };
  for (const {
    what,
    subjectId = null,
    subject = null,
    before,
    after,
    wasOut = false,
    out = false,
    undoesId,
  } of lines) {
    const last =
      out || undoesId
        ? null
        : await db.gameChange.findFirst({
            where: { gameId, what, subjectId, undoneAt: null },
            orderBy: { id: "desc" },
          });
    if (
      last &&
      !last.outAt &&
      !last.okById &&
      !last.isUndo &&
      last.byId === who.byId &&
      last.helper === who.helper &&
      same(last.after, before)
    ) {
      // Changed back before anybody had it, it is no change any more.
      if (before !== undefined && same(last.before, after)) await db.gameChange.delete({ where: { id: last.id } });
      else await db.gameChange.update({ where: { id: last.id }, data: { after: jsonOf(after), subject, at } });
    } else
      await db.gameChange.create({
        data: {
          gameId,
          what,
          subjectId,
          subject,
          before: jsonOf(before),
          after: jsonOf(after),
          at,
          wasOut,
          outAt: out ? at : null,
          undoesId,
          isUndo: undoesId !== undefined,
          ...who,
        },
      });
  }
}

/** What makes two lines about the same thing: an extra's place in the store stands apart from what it says. */
const aboutLine = (row: { gameId: string; what: string; subjectId: string | null; after: unknown }) =>
  [row.gameId, row.what, row.subjectId, !!row.after && typeof row.after === "object" && "off" in row.after].join();
/**
 * The lines that say what waits in these now. One that somebody wrote over goes nowhere, so nobody said yes to it and nobody checked it. It has
 * its turn again when the line over it is undone, as an undo then says the same.
 */
async function waitingNow(db: Db, gameId: string, which: Prisma.GameChangeWhereInput) {
  const newest = new Map<string, { outAt: Date | null; after: unknown }>(),
    ids: number[] = [];
  for (const line of await db.gameChange.findMany({
    where: { AND: [{ gameId, undoneAt: null }, which] },
    orderBy: { id: "desc" },
    select: { id: true, gameId: true, what: true, subjectId: true, after: true, outAt: true },
  })) {
    const last = newest.get(aboutLine(line)) ?? line;
    newest.set(aboutLine(line), last);
    if (!last.outAt && !line.outAt && same(line.after, last.after)) ids.push(line.id);
  }
  return ids;
}
/** What waited in these was taken back, by whoever. It says so, and there is nothing in it to undo any more. */
async function noteTakenBack(db: Db, gameId: string, which: Prisma.GameChangeWhereInput, undoneAt: Date) {
  if (!keepsHistory()) return;
  // What was written over before the last that players got was over by then.
  const got = new Set<string>(),
    over: { id: number; isUndo: boolean; undoesId: number | null }[] = [];
  for (const line of await db.gameChange.findMany({
    where: { AND: [{ gameId }, which] },
    orderBy: { id: "desc" },
    select: {
      id: true,
      gameId: true,
      what: true,
      subjectId: true,
      after: true,
      outAt: true,
      undoneAt: true,
      isUndo: true,
      undoesId: true,
    },
  })) {
    if (line.outAt) got.add(aboutLine(line));
    else if (!line.undoneAt && !got.has(aboutLine(line))) over.push(line);
  }
  const undos = over.filter(({ isUndo }) => isUndo),
    kept = undos.flatMap(({ undoesId }) => undoesId ?? []);
  await db.gameChange.deleteMany({ where: { id: { in: undos.map(({ id }) => id) } } });
  await db.gameChange.updateMany({
    where: { id: { in: over.filter(({ isUndo }) => !isUndo).map(({ id }) => id) } },
    data: { undoneAt },
  });
  // Players go on having what such an undo was to take away, so it can be undone again.
  await db.gameChange.updateMany({ where: { id: { in: kept }, outAt: { not: null } }, data: { undoneAt: null } });
}
/** An extra and an achievement are checked by themselves. All else goes out with its game. */
const ITSELF: ChangeKind[] = ["extra", "achievement"];
const inIt = (subjectId?: string): Prisma.GameChangeWhereInput =>
  subjectId ? { subjectId } : { what: { notIn: ITSELF } };
/** Players got what waited: all of a game, or one extra or achievement. A person let it in. */
export async function noteOut(db: Db, gameId: string, outAt: Date, subjectId?: string) {
  if (keepsHistory())
    await db.gameChange.updateMany({
      where: { id: { in: await waitingNow(db, gameId, inIt(subjectId)) } },
      data: { outAt, checked: true },
    });
}
/** Someone sends what waits for a check, so they said yes to it, and nothing is written over it from here on. */
export async function noteYes(db: Db, { id: gameId, makerUserId }: Whose, hand: Hand | undefined, subjectId?: string) {
  if (keepsHistory())
    await db.gameChange.updateMany({
      where: { okById: null, id: { in: await waitingNow(db, gameId, inIt(subjectId)) } },
      data: { okById: hand?.personId ?? makerUserId },
    });
}
/** Writes down what differs in a game after one thing was done to it. */
async function noteGame(
  db: Db,
  was: MakerGame,
  now: MakerGame,
  hand: Hand | undefined,
  at: Date,
  how?: Parameters<typeof linesOfGame>[2],
) {
  if (!keepsHistory()) return;
  const { lines, back } = linesOfGame(was, now, how);
  if (back.length) await noteTakenBack(db, was.id, { what: { in: back } }, at);
  await noteLines(db, was, hand, lines, at);
}
/** The same for a game's updates, extras or achievements. */
export async function noteThings(
  db: Db,
  game: Whose,
  hand: Hand | undefined,
  what: ThingKind,
  was: readonly Thing[],
  now: readonly Thing[],
  at: Date,
  undoesId?: number,
) {
  if (!keepsHistory()) return;
  const { lines, back } = linesOfThings(what, was, now, undoesId);
  if (back.length) await noteTakenBack(db, game.id, { what, subjectId: { in: back } }, at);
  await noteLines(db, game, hand, lines, at);
}
const undoSelect = {
  id: true,
  what: true,
  subjectId: true,
  before: true,
  after: true,
  wasOut: true,
  outAt: true,
  undoneAt: true,
  isUndo: true,
} as const;

// ---- A maker's history (history.ts, history-read.ts) ----------------------------------------------------------------

const lineBy = {
  select: { id: true, name: true, adultOn: true, makerPage: { select: { name: true, photoKey: true, listed: true } } },
} as const;
const lineChange = {
  what: true,
  subject: true,
  subjectId: true,
  before: true,
  after: true,
  helper: true,
  by: lineBy,
} as const;
const lineSelect = {
  id: true,
  at: true,
  gameId: true,
  wasOut: true,
  outAt: true,
  checked: true,
  undoneAt: true,
  isUndo: true,
  okBy: lineBy,
  ...lineChange,
  undoes: { select: lineChange },
  game: { select: { slug: true, name: true, state: true } },
} as const;

/** One page of a maker's history as it is kept, the newest first, which of its lines are the newest about their thing, and who joined in between. */
export async function historyRows(
  makerId: string,
  most: number,
  { game, before, undoes }: { game?: string; before?: number; undoes: boolean },
) {
  const db = prisma(),
    where = { game: { makerUserId: makerId, slug: game } },
    byTime = [{ at: "desc" as const }, { id: "desc" as const }];
  const from =
    before === undefined
      ? null
      : await db.gameChange.findFirst({ where: { ...where, id: before }, select: { id: true, at: true } });
  if (before !== undefined && !from)
    return { rows: [], joined: [], more: null, newest: new Set<number>(), last: new Set<number>() };
  const older = from && { OR: [{ at: { lt: from.at } }, { at: from.at, id: { lt: from.id } }] };
  const found = await db.gameChange.findMany({
    where: { AND: [where, older ?? {}] },
    orderBy: byTime,
    take: most + 1,
    select: lineSelect,
  });
  const rows = found.slice(0, most),
    more = found.length > rows.length ? rows.at(-1)!.id : null;
  // Only the newest line about one thing can be undone, and only the last one, an undo too, says what waits.
  const newest = new Map<string, number>(),
    last = new Map<string, number>(),
    ids = [...new Set(rows.map(row => row.gameId))];
  if (ids.length)
    for (const row of await db.gameChange.findMany({
      where: { gameId: { in: ids }, id: { gte: Math.min(...rows.map(row => row.id)) }, undoneAt: null },
      orderBy: { id: "asc" },
      select: { id: true, gameId: true, what: true, subjectId: true, after: true, isUndo: true },
    })) {
      last.set(aboutLine(row), row.id);
      if (undoes && !row.isUndo) newest.set(aboutLine(row), row.id);
    }
  const joined = game
    ? []
    : await db.studioMember.findMany({
        where: {
          studioId: makerId,
          joinedAt: { ...(from && { lt: from.at }), ...(more !== null && { gte: rows.at(-1)!.at }) },
        },
        orderBy: { joinedAt: "desc" },
        select: { joinedAt: true, role: true, edits: true, user: lineBy, studio: { select: { startedAt: true } } },
      });
  return { rows, joined, more, newest: new Set(newest.values()), last: new Set(last.values()) };
}

/** Every line older than this many days goes. */
export async function sweepHistory(now: Date, days: number) {
  await prisma().gameChange.deleteMany({ where: { at: { lt: new Date(+now - days * 86_400_000) } } });
}

/** Which game a line of this maker's history is about, and what of it. */
export async function lineIn(makerId: string, id: number) {
  const row = await prisma().gameChange.findFirst({
    where: { id, game: { makerUserId: makerId } },
    select: { id: true, what: true, game: { select: { slug: true } } },
  });
  return row && { id: row.id, what: row.what, slug: row.game.slug };
}
