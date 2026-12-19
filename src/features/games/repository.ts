import type { Prisma } from "../../lib/server/generated/prisma/client.ts";
import { Prisma as values } from "../../lib/server/generated/prisma/browser.ts";
import { pickMakerWords } from "../../lib/words/maker/index.ts";
import { GameError, languages, freeSlug } from "./fields.ts";
import type { GameStore, GamesRepository, MakerGame } from "./ports.ts";
import { createRateLimiter } from "../../lib/server/rate-limit.ts";
import type { ReportInput } from "./reports.ts";
import { prisma } from "../../lib/server/db.ts";
import { systemClock, type Clock } from "../../lib/clock.ts";
import type { Viewer } from "../accounts/accounts.ts";
import { ladderFolderOf } from "./ladders.ts";
import { achievement, duration, visibleAges, type GameScreen, type Gate, type Media } from "./page.ts";

const words = pickMakerWords("en");

const clip = {
  where: { encodedAt: { not: null }, ladder: { isEmpty: false } },
  orderBy: { shape: "desc" },
  select: { key: true, ladder: true, durationMs: true },
} as const;
const folder = (key: string) => "/media/" + ladderFolderOf(key);

export async function gamePage(slug: string, viewer: Viewer | null, clock: Clock = systemClock): Promise<GameScreen> {
  const db = prisma();
  const now = new Date(clock.epochMs());
  const ages = visibleAges(viewer);
  const game = await db.game.findFirst({
    where: { slug, ageRating: { in: ages }, state: { in: ["live", "taken_off", "taken_down"] } },
    select: {
      id: true, name: true, state: true, makerUserId: true, oneLine: true, about: true, releasedAt: true,
      ageRating: true, contentMarks: true, controls: true, playerModes: true, languages: true, genres: true,
      moods: true, showsPlayerCount: true, livePull: { select: { totalBytes: true } },
      maker: { select: { name: true, makerPage: { select: { name: true } } } },
      clips: clip, pictures: { orderBy: { position: "asc" }, select: { key: true, alt: true } },
      updates: { orderBy: [{ publishedAt: "desc" }, { id: "asc" }],
        where: { publishedAt: { lte: now } },
        select: { title: true, body: true, pictureKey: true, publishedAt: true } },
      achievements: { orderBy: [{ position: "asc" }, { id: "asc" }], where: { retired: false },
        select: { title: true, description: true, hidden: true, _count: { select: { players: true } },
          players: { where: { userId: { in: viewer ? [viewer.userId] : [] } }, select: { earnedAt: true } } } },
    },
  });
  if (!game?.ageRating) return { state: "missing" };
  const { name, makerUserId, ageRating: age } = game;
  const maker = makerUserId === "ruken-custodian" ? "Ruken" : game.maker.makerPage?.name ?? game.maker.name;
  if (game.state !== "live") return { state: "gone", name, maker, removed: game.state === "taken_down" };
  const other = await db.game.findMany({
    where: { makerUserId, slug: { not: slug }, state: "live", ageRating: { in: ages },
      OR: [{ releasedAt: null }, { releasedAt: { lte: now } }] },
    orderBy: [{ releasedAt: "desc" }, { slug: "asc" }],
    select: { name: true, slug: true, clips: { ...clip, take: 1 } },
  });
  const since = new Date(now.getTime() - 7 * 86400000);
  const [counts] = await db.$queryRaw<{ total: number; week: number }[]>`
    SELECT count(DISTINCT "userId")::int AS total,
      count(DISTINCT "userId") FILTER (WHERE "startedAt" >= ${since} AND basis IN ('member', 'free_game'))::int AS week
    FROM "PlaySession" WHERE "gameId" = ${game.id}`;
  const media: Media[] = game.clips.map(({ key, ladder, durationMs }) => ({
    kind: "video", label: name, poster: folder(key) + "poster.jpg", length: duration(durationMs ?? 0),
    src: folder(key) + String(ladder.find(size => size >= 720) ?? ladder.at(-1)) + ".mp4",
  }));
  for (const { alt, key } of game.pictures)
    media.push({ kind: "picture", label: alt, poster: "/media/" + key, src: "/media/" + key });
  return {
    state: "ready", slug, name, maker, age, marks: game.contentMarks, signedIn: !!viewer,
    needsCheck: age === "age_18" && !viewer?.ageVerified,
    about: [...(game.about ?? game.oneLine ?? "")].slice(0, 280).join(""),
    controls: game.controls,
    players: game.playerModes.map(code => words.questions.playerModes[code as keyof typeof words.questions.playerModes] ?? code),
    languages: game.languages.map(code => languages[code as keyof typeof languages] ?? code),
    tags: [...new Set([...game.genres, ...game.moods])], released: game.releasedAt,
    bytes: Number(game.livePull?.totalBytes ?? 0), week: game.showsPlayerCount ? counts!.week : null,
    media, updates: game.updates.map(({ title, body, publishedAt, pictureKey }) => ({
      title, body, date: publishedAt, picture: pictureKey && "/media/" + pictureKey,
    })),
    achievements: game.achievements.map(row => achievement(row, !!row.players.length, row._count.players, counts!.total)),
    more: other.map(({ name, slug, clips }) => ({
      name, slug, poster: clips[0] ? folder(clips[0].key) + "poster.jpg" : null,
    })),
  };
}

// Didit's browser return can precede its webhook. Never send the provider's refusal reason to the browser.
export async function checkResult(viewer: Viewer): Promise<Gate> {
  if (viewer.ageVerified) return "passed";
  const attempt = await prisma().ageCheckAttempt.findFirst({
    where: { userId: viewer.userId }, orderBy: { createdAt: "desc" }, select: { status: true },
  });
  if (!attempt) return "unavailable";
  return attempt.status === "failed" || attempt.status === "banned_face" ? "failed" : "waiting";
}

export function reportRepository(clock: Clock, db = prisma()) {
  return {
    limiter: createRateLimiter(db, clock),
    visibleGame: (slug: string, viewer: Viewer) => db.game.findFirst({
      where: { slug, state: "live", livePullId: { not: null }, ageRating: { in: visibleAges(viewer) } },
      select: { id: true, makerUserId: true },
    }),
    mine: (userId: string, gameId: string) => db.gameReport.findUnique({
      where: { userId_gameId: { userId, gameId } }, select: { reason: true, note: true },
    }),
    async save(userId: string, gameId: string, input: ReportInput, changedAt: Date) {
      const data = { ...input, changedAt };
      const made = await db.gameReport.createMany({
        data: [{ userId, gameId, madeAt: changedAt, ...data }], skipDuplicates: true,
      });
      if (made.count) return "made" as const;
      await db.gameReport.update({ where: { userId_gameId: { userId, gameId } }, data });
      return "changed" as const;
    },
    async withdraw(userId: string, gameId: string) {
      await db.gameReport.deleteMany({ where: { userId, gameId } });
    },
    forReview: () => db.gameReport.findMany({
      orderBy: { changedAt: "desc" },
      select: { reason: true, note: true, changedAt: true,
        game: { select: { id: true, slug: true, name: true, state: true } } },
    }),
  };
}

function gameStore(db: Prisma.TransactionClient): GameStore {
  return {
    async gameForMaker(slug, makerUserId) {
      const row = await db.game.findFirst({
        where: { slug, makerUserId, state: { not: "thrown_away" } },
        include: {
          maker: { select: { adultOn: true } },
          pulls: { select: { id: true }, orderBy: [{ pulledAt: "desc" }, { id: "desc" }], take: 1 },
          clips: { select: { encodedAt: true, ladder: true } },
          _count: { select: {
            pictures: true, heldPictures: true, heldClips: true,
            reviews: { where: { decision: "accepted", OR: [{ goesOutOn: null }, { outcome: { result: "applied" } }] } },
            updates: { where: { OR: [{ waiting: true }, { heldTitle: { not: null } }, { heldBody: { not: null } },
              { heldPictureKey: { not: null } }] } },
          } },
        },
      });
      if (!row) return null;
      const { maker, pulls, clips, _count, heldAnswers, contentAnswers: stored, ...game } = row;
      const { rightAway, ...topics } = (stored ?? {}) as Prisma.JsonObject;
      const contentAnswers = Object.keys(topics).length ? topics : null;
      const newestPullId = pulls[0]?.id ?? null;
      return {
        ...game, adultOn: maker.adultOn, newestPullId, contentAnswers, heldAnswers: heldAnswers as MakerGame["heldAnswers"],
        hasFiles: !!(game.repoFullName && game.madeWith && newestPullId && !game.pullProblem),
        everLive: !!game.livePullId || _count.reviews > 0,
        clipCount: clips.length, encodedClips: clips.filter(c => c.encodedAt && c.ladder.length).length,
        pictures: _count.pictures, hasHeldMedia: !!(_count.heldClips || _count.heldPictures || _count.updates),
        releaseAnswered: game.state !== "draft" || !!game.releasedAt || rightAway === true,
      };
    },
    async taken(candidates) {
      const games = await db.game.findMany({ where: { slug: { in: candidates } }, select: { slug: true } });
      return games.map(game => game.slug);
    },
    async create(data) {
      const [made] = await db.game.createManyAndReturn({ data: [data], skipDuplicates: true, select: { slug: true, id: true } });
      if (!made) {
        const other = await freeSlug(data.slug, this.taken);
        throw new GameError(words.questions.taken(data.slug, other), 409, "name", other);
      }
      return made;
    },
    async save(id, { heldAnswers, contentAnswers, ...data }) {
      await db.game.update({ where: { id }, data: {
        ...data, ...(heldAnswers !== undefined && { heldAnswers: heldAnswers ?? values.DbNull }),
        ...(contentAnswers !== undefined && { contentAnswers: contentAnswers ?? values.DbNull }),
      } });
    },
    async agreed(userId, version) { return !!await db.makerAgreement.count({ where: { userId, version } }); },
    async record(userId, version, acceptedAt) {
      await db.makerAgreement.createMany({ data: [{ userId, version, acceptedAt }], skipDuplicates: true });
    },
    async ownsPull(gameId, id) { return !!await db.gamePull.count({ where: { gameId, id } }); },
    async discardHeld(gameId) {
      const clips = await db.gameHeldClip.findMany({ where: { gameId }, select: { key: true } });
      const pictures = await db.gameHeldPicture.findMany({ where: { gameId }, select: { key: true } });
      const updates = await db.gameUpdate.findMany({ where: { gameId }, select: {
        heldPictureKey: true, pictureKey: true, waiting: true,
      } });
      await db.gameHeldClip.deleteMany({ where: { gameId } });
      await db.gameHeldPicture.deleteMany({ where: { gameId } });
      await db.gameUpdate.deleteMany({ where: { gameId, waiting: true } });
      await db.gameUpdate.updateMany({ where: { gameId, OR: [
        { heldTitle: { not: null } }, { heldBody: { not: null } }, { heldPictureKey: { not: null } },
      ] }, data: { heldTitle: null, heldBody: null, heldPictureKey: null } });
      return [
        ...clips.flatMap(({ key }) => [key, ladderFolderOf(key)]), ...pictures.map(p => p.key),
        ...updates.flatMap(u => [u.heldPictureKey, u.waiting ? u.pictureKey : null]).filter((key): key is string => !!key),
      ];
    },
  };
}

export function gamesRepository(client = prisma(), transaction?: Prisma.TransactionClient): GamesRepository {
  function run<T>(work: (tx: Prisma.TransactionClient) => Promise<T>) {
    return transaction ? work(transaction) : client.$transaction(work);
  }
  return {
    ...gameStore(transaction ?? client),
    locked: (slug, userId, action) => run(async tx => {
      const rows = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM "Game"
        WHERE slug = ${slug} AND "makerUserId" = ${userId} AND state <> 'thrown_away' FOR UPDATE`;
      if (!rows.length) throw new GameError(words.questions.missing, 404);
      return action(gameStore(tx));
    }),
    byId: (id, action) => run(async tx => {
      const [row] = await tx.$queryRaw<{ slug: string; makerUserId: string }[]>`SELECT slug, "makerUserId" FROM "Game"
        WHERE id = ${id} FOR UPDATE`;
      const store = gameStore(tx);
      const game = row && await store.gameForMaker(row.slug, row.makerUserId);
      if (!game) throw new GameError(words.questions.missing, 404);
      return action(store, game);
    }),
  };
}
