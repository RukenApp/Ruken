// A game's page and what it shows beside the game.
import { type Clock, systemClock } from "../../../lib/clock.ts";
import { prisma } from "../../../lib/server/db.ts";
import { tens } from "../../../lib/tens.ts";
import { asked } from "../../../lib/words/asked.ts";
import { isAdultOn, type Viewer } from "../../accounts/accounts.ts";
import { languageNames } from "../fields.ts";
import { type Editor, original } from "../game-theme.ts";
import { gameLook, offeredSets, readLook } from "../look.ts";
import {
  achievement,
  duration,
  type GameGlance,
  type GameScreen,
  type Gate,
  type Media,
  visibleAges,
} from "../page.ts";
import { contentTopics } from "../content.ts";
import type { MakerGame } from "../ports.ts";
import { openEditions } from "./editions.ts";
import { clip, folder, words } from "./rows.ts";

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
      contentAnswers: true,
      contentNote: true,
      goodToKnow: true,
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
    why: [...contentTopics(game.contentAnswers), game.contentNote].filter(said => !!said) as string[],
    signedIn: !!viewer,
    look: gameLook(game.look),
    banner: game.bannerKey && "/media/" + game.bannerKey,
    needsCheck: age === "age_18" && !viewer?.ageVerified,
    versions: game.editions.map(({ code, liveName, liveLine }) => ({ code, name: liveName!, line: liveLine! })),
    makerPhoto: photo && "/media/" + photo,
    line: game.about && game.about !== game.oneLine ? game.oneLine : null,
    about: [...(game.about ?? game.oneLine ?? "")].slice(0, 280).join(""),
    controls: game.controls,
    also: game.goodToKnow.map(code => words.studio.good[code as keyof typeof words.studio.good] ?? code),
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
