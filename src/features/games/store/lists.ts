// A maker's games in lists and on cards.
import { prisma } from "../../../lib/server/db.ts";
import type { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import { hasFiles } from "../fields.ts";
import { visibleAges } from "../page.ts";
import { clip, folder } from "./rows.ts";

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

export const gameCards: import("../ports.ts").ReadGameCards = async (viewer, ids, includeGone = false) => {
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

/** The public ids of the games that staff took down. */
export const takenDown = async () =>
  (await prisma().game.findMany({ where: { state: "taken_down" }, select: { publicId: true } })).map(
    ({ publicId }) => publicId,
  );
