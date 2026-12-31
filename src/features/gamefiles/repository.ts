import { prisma } from "../../lib/server/db.ts";
import { createRateLimiter } from "../../lib/server/rate-limit.ts";
import { systemClock } from "../../lib/clock.ts";
import { roleFor, stopSends } from "../accounts/accounts.ts";
import { inAsked } from "../../lib/words/asked.ts";
import { pickMakerWords } from "../../lib/words/maker/index.ts";
import {
  createGames,
  editionLanded,
  editionRows,
  forOwner,
  GameError,
  gamesRepository,
  pullLanded,
  pullRefused,
  zipLanded,
  type StillOpen,
} from "../games/games.ts";
import type { GameFilesRepository } from "./ports.ts";

const words = inAsked(pickMakerWords);

export function gameFilesRepository(db = prisma(), stillOpen?: StillOpen): GameFilesRepository {
  return {
    connected: async userId => (await db.gitHubInstallation.count({ where: { userId } })) > 0,
    async remember(userId, connections) {
      await db.$transaction(async tx => {
        await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
        await tx.gitHubInstallation.deleteMany({ where: { userId } });
        for (const { installationId, accountLogin, repositories } of connections) {
          await tx.gitHubInstallation.create({
            data: {
              userId,
              installationId,
              accountLogin,
              repositories: { createMany: { data: repositories } },
            },
          });
        }
      });
    },
    repositories: userId =>
      db.gitHubRepository.findMany({
        where: { connection: { userId } },
        select: { fullName: true, defaultBranch: true },
        orderBy: { fullName: "asc" },
      }),
    async installation(userId, fullName) {
      const row = await db.gitHubRepository.findFirst({
        where: { fullName, connection: { userId } },
        select: { connection: { select: { installationId: true } } },
      });
      return row?.connection.installationId ?? null;
    },
    mayCopy: async makerUserId =>
      (await createRateLimiter(db, systemClock).hit("api:copies:" + makerUserId, { max: 60, windowMs: 60 * 60_000 }))
        .allowed,
    gamesOf: async makerUserId =>
      (await db.game.findMany({ where: { makerUserId }, select: { publicId: true } })).map(({ publicId }) => publicId),
    files: pullId =>
      db.gameFile.findMany({
        where: { pullId },
        select: { path: true, bytes: true, contentType: true },
        orderBy: { path: "asc" },
      }),
    async makerReport(makerUserId, id) {
      const row = await db.gamePull.findFirst({
        where: { id, game: { makerUserId } },
        select: { fileCount: true, totalBytes: true, scan: { select: { unlistedHosts: true } } },
      });
      if (!row?.scan) return null;
      return { fileCount: row.fileCount, totalBytes: Number(row.totalBytes), unlistedHosts: row.scan.unlistedHosts };
    },
    copied: id =>
      db.gamePull.findUnique({
        where: { id },
        select: { commitSha: true, connectHosts: true, scan: { select: { pullId: true } } },
      }),
    async scanned(id) {
      const row = await db.gamePull.findUnique({
        where: { id },
        select: {
          commitSha: true,
          title: true,
          fileCount: true,
          totalBytes: true,
          connectHosts: true,
          scan: { select: { outsideHosts: true, flags: true } },
        },
      });
      return row?.scan ? { ...row, scan: row.scan, totalBytes: Number(row.totalBytes) } : null;
    },
    async rescan(pullId, { unlistedHosts, flags, saidOffline }) {
      await db.gamePullScan.update({ where: { pullId }, data: { unlistedHosts, flags, saidOffline } });
    },
    staffScan: pullId =>
      db.gamePullScan.findUnique({
        where: { pullId },
        select: { outsideHosts: true, unlistedHosts: true, flags: true, saidOffline: true, scannedAt: true },
      }),
    withPull(target, clock, work) {
      return db.$transaction(async tx => {
        const games = gamesRepository(db, tx, target.hand);
        const { id, makerUserId, changedAt, connectHosts } = target;
        const game = await games.byId(id, async (_, game) => {
          forOwner(game);
          if (game.makerUserId !== makerUserId || game.changedAt?.getTime() !== changedAt?.getTime())
            throw new GameError(words.questions.changed, 409);
          return game;
        });
        return work({
          async refuse(problem) {
            await pullRefused(id, problem, clock, games);
          },
          async land(pull, files, scan, zipName) {
            const pulledAt = new Date(clock.epochMs());
            const last = await tx.gamePull.findFirst({
                where: { gameId: id, editionId: null },
                orderBy: { pulledAt: "desc" },
                select: { commitSha: true },
              }),
              isNew = !pull.commitSha || pull.commitSha !== last?.commitSha;
            await tx.gamePull.create({
              data: {
                ...pull,
                totalBytes: BigInt(pull.totalBytes),
                pulledAt,
                gameId: id,
                connectHosts,
                files: { createMany: { data: files } },
                scan: { create: { ...scan, scannedAt: pulledAt } },
              },
            });
            if (zipName) await zipLanded(id, zipName, clock, games);
            // A new .zip is a line of its own already, and so is a version that is sent. The same files again are none.
            await pullLanded(
              id,
              pull.id,
              clock,
              games,
              !target.send && isNew && (!zipName || zipName === (game.heldAnswers?.files ?? game).zipName),
            );
            // New files for a game that waits go to a person as they are.
            if (target.send || game.pendingSince) await stillOpen?.(tx);
            if (target.send) {
              const service = createGames(games, clock);
              if (game.state === "live") await service.sendLiveChanges(game.slug, makerUserId);
              else await service.sendForReview(game.slug, makerUserId);
            }
          },
        });
      });
    },
  };
}

/**
 * Every copy of a game's files that has a row, and the ones that are of no use since `before`: never sent and never looked at, no
 * game's or version's newest, and with no address that still works at `now`.
 */
export async function copiesKept(now: Date, before: Date) {
  const rows = await prisma().$queryRaw<{ id: string; old: boolean }[]>`
    SELECT p.id, (p."pulledAt" < ${before}
      AND NOT EXISTS (SELECT 1 FROM "Game" g WHERE g."livePullId" = p.id OR g."pendingPullId" = p.id)
      AND NOT EXISTS (SELECT 1 FROM "GameEdition" e WHERE e."livePullId" = p.id OR e."newPullId" = p.id)
      AND NOT EXISTS (SELECT 1 FROM "GameVersion" v WHERE v."pullId" = p.id)
      AND NOT EXISTS (SELECT 1 FROM "GameReview" r WHERE r."pullId" = p.id)
      AND NOT EXISTS (SELECT 1 FROM "PlayPass" a WHERE a."pullId" = p.id AND a."expiresAt" > ${now})
      AND EXISTS (SELECT 1 FROM "GamePull" n WHERE n."gameId" = p."gameId" AND n."editionId" IS NOT DISTINCT FROM p."editionId"
        AND (n."pulledAt", n.id) > (p."pulledAt", p.id))) AS old
    FROM "GamePull" p`;
  return { all: new Set(rows.map(({ id }) => id)), old: new Set(rows.filter(({ old }) => old).map(({ id }) => id)) };
}

/** Whether a maker's new files on GitHub are sent by themselves, and who turned that on. */
export async function githubSendOf(makerId: string) {
  const row = await prisma().gitHubSend.findUnique({
    where: { makerId },
    select: { byId: true, by: { select: { name: true, makerPage: { select: { name: true } } } } },
  });
  // Whoever is no Owner any more doesn't send for it. The job takes that away when it runs.
  return row && (await roleFor(undefined, systemClock, row.byId, makerId)) === "owner"
    ? { byId: row.byId, name: row.by.makerPage?.name ?? row.by.name }
    : null;
}

/** Turns that on for this Owner, from now on, or off with null. What was looked at before counts for nothing then. */
export const setGitHubSend = (makerId: string, byId: string | null, now: Date) =>
  prisma().$transaction(async tx => {
    await stopSends(tx, { makerId });
    if (byId) await tx.gitHubSend.create({ data: { makerId, byId, since: now } });
  });

/** Turns it off when it is still this person's. */
export const endGitHubSend = (makerId: string, byId: string) =>
  prisma().$transaction(tx => stopSends(tx, { makerId, byId }));
/** Holds the setting while new files are sent by it, so off means off. */
export const holdsGitHubSend = async (tx: Parameters<StillOpen>[0], makerId: string, byId: string) =>
  (
    await tx.$queryRaw<
      unknown[]
    >`SELECT 1 FROM "GitHubSend" WHERE "makerId" = ${makerId} AND "byId" = ${byId} FOR SHARE`
  ).length > 0;

/** The games whose files on GitHub are to be looked at, the ones that waited longest first. */
export const githubGames = (most: number) => prisma().$queryRaw<
  { id: string; slug: string; makerId: string; byId: string; since: Date; seen: string | null }[]
>`
  SELECT g.id, g.slug, g."makerUserId" AS "makerId", s."byId", greatest(s.since, e."movedAt") AS since, e."commitSha" AS seen
  FROM "GitHubSend" s JOIN "Game" g ON g."makerUserId" = s."makerId" LEFT JOIN "GitHubSeen" e ON e."gameId" = g.id
  WHERE g.state = 'live' AND g."repoFullName" IS NOT NULL AND g."pendingSince" IS NULL
  ORDER BY e.at ASC NULLS FIRST, g.id LIMIT ${most}`;

/** Notes the newest commit that was looked at for this maker, while the game is theirs and that is still turned on. An empty one says that GitHub didn't answer for it. */
export const sawCommit = (gameId: string, makerId: string, commitSha: string, at: Date) => prisma().$executeRaw`
  INSERT INTO "GitHubSeen" ("gameId", "commitSha", at) SELECT g.id, ${commitSha}, ${at} FROM "Game" g JOIN "GitHubSend" s ON s."makerId" = g."makerUserId" WHERE g.id = ${gameId} AND s."makerId" = ${makerId} FOR SHARE OF g FOR SHARE OF s
  ON CONFLICT ("gameId") DO UPDATE SET "commitSha" = excluded."commitSha", at = excluded.at`;

/** Where a game's files are kept while they become those of a version beside the one for everyone. The game's own stay as they are. */
export function editionFilesRepository(editionId: string): GameFilesRepository {
  const db = prisma(),
    games = gameFilesRepository();
  return {
    ...games,
    withPull: (target, clock, work) =>
      db.$transaction(tx =>
        gamesRepository(db, tx, target.hand).byId(target.id, async (_, game) => {
          // Their place on the team is asked again, as they may have left while the files were on their way.
          forOwner(game);
          // The game's row is held, so nobody throws the version away meanwhile.
          if (
            game.state === "taken_down" ||
            game.makerUserId !== target.makerUserId ||
            !(await editionRows(game.id, tx)).some(({ id }) => id === editionId)
          )
            throw new GameError(words.questions.changed, 409);
          return work({
            // Whoever asked for them is told why they can't be used, and what was there stays.
            refuse: async () => {},
            async land(pull, files, scan, zipName = undefined) {
              const at = new Date(clock.epochMs()),
                { repoFullName, repoBranch, repoFolder, connectHosts } = target;
              await tx.gamePull.create({
                data: {
                  ...pull,
                  totalBytes: BigInt(pull.totalBytes),
                  pulledAt: at,
                  gameId: game.id,
                  editionId,
                  connectHosts,
                  files: { createMany: { data: files } },
                  scan: { create: { ...scan, scannedAt: at } },
                },
              });
              await editionLanded(
                tx,
                editionId,
                pull.id,
                zipName
                  ? { repoFullName: null, repoBranch: null, repoFolder: "", zipName }
                  : { repoFullName, repoBranch, repoFolder, zipName: null },
                at,
              );
            },
          });
        }),
      ),
  };
}
