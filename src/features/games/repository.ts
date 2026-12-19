import { createRateLimiter } from "../../lib/server/rate-limit.ts";
import type { ReportInput } from "./reports.ts";
import { prisma } from "../../lib/server/db.ts";
import { systemClock, type Clock } from "../../lib/clock.ts";
import type { Viewer } from "../accounts/accounts.ts";
import { ladderFolderOf } from "./ladders.ts";
import { achievement, duration, visibleAges, type GameScreen, type Gate, type Media } from "./page.ts";

const clip = {
  where: { encodedAt: { not: null }, ladder: { isEmpty: false } },
  orderBy: { shape: "desc" },
  select: { key: true, ladder: true, durationMs: true },
} as const;
const folder = (key: string) => "/media/" + ladderFolderOf(key);

export async function gamePage(slug: string, viewer: Viewer | null, clock: Clock = systemClock): Promise<GameScreen> {
  const db = prisma();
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
        where: { publishedAt: { lte: new Date(clock.epochMs()) } },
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
    where: { makerUserId, slug: { not: slug }, state: "live", ageRating: { in: ages } },
    orderBy: [{ releasedAt: "desc" }, { slug: "asc" }],
    select: { name: true, slug: true, clips: { ...clip, take: 1 } },
  });
  const since = new Date(clock.epochMs() - 7 * 86400000);
  const [counts] = await db.$queryRaw<{ total: number; week: number }[]>`
    SELECT count(DISTINCT "userId")::int AS total,
      count(DISTINCT "userId") FILTER (WHERE "startedAt" >= ${since})::int AS week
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
    controls: game.controls, players: game.playerModes, languages: game.languages,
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
