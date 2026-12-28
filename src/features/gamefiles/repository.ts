import { prisma } from "../../lib/server/db.ts";
import { pickMakerWords } from "../../lib/words/maker/index.ts";
import { createGames, editionLanded, editionRows, forOwner, GameError, gamesRepository, pullLanded, pullRefused, zipLanded, type StillOpen } from "../games/games.ts";
import type { GameFilesRepository } from "./ports.ts";

const words = pickMakerWords("en");

export function gameFilesRepository(db = prisma(), stillOpen?: StillOpen): GameFilesRepository {
  return {
    connected: async userId => (await db.gitHubInstallation.count({ where: { userId } })) > 0,
    async remember(userId, connections) {
      await db.$transaction(async tx => {
        await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
        await tx.gitHubInstallation.deleteMany({ where: { userId } });
        for (const { installationId, accountLogin, repositories } of connections) {
          await tx.gitHubInstallation.create({ data: {
            userId, installationId, accountLogin, repositories: { createMany: { data: repositories } },
          } });
        }
      });
    },
    repositories: userId => db.gitHubRepository.findMany({
      where: { connection: { userId } }, select: { fullName: true, defaultBranch: true }, orderBy: { fullName: "asc" },
    }),
    async installation(userId, fullName) {
      const row = await db.gitHubRepository.findFirst({
        where: { fullName, connection: { userId } }, select: { connection: { select: { installationId: true } } },
      });
      return row?.connection.installationId ?? null;
    },
    files: pullId => db.gameFile.findMany({
      where: { pullId }, select: { path: true, bytes: true, contentType: true }, orderBy: { path: "asc" },
    }),
    async makerReport(makerUserId, id) {
      const row = await db.gamePull.findFirst({
        where: { id, game: { makerUserId } },
        select: { fileCount: true, totalBytes: true, scan: { select: { unlistedHosts: true } } },
      });
      if (!row?.scan) return null;
      return { fileCount: row.fileCount, totalBytes: Number(row.totalBytes), unlistedHosts: row.scan.unlistedHosts };
    },
    async scanned(id) {
      const row = await db.gamePull.findUnique({ where: { id }, select: { commitSha: true, title: true, fileCount: true, totalBytes: true, connectHosts: true,
        scan: { select: { outsideHosts: true, flags: true } } } });
      return row?.scan ? { ...row, scan: row.scan, totalBytes: Number(row.totalBytes) } : null;
    },
    async rescan(pullId, { unlistedHosts, flags, saidOffline }) {
      await db.gamePullScan.update({ where: { pullId }, data: { unlistedHosts, flags, saidOffline } });
    },
    staffScan: pullId => db.gamePullScan.findUnique({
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
            await tx.gamePull.create({ data: {
              ...pull, totalBytes: BigInt(pull.totalBytes), pulledAt, gameId: id, connectHosts,
              files: { createMany: { data: files } }, scan: { create: { ...scan, scannedAt: pulledAt } },
            } });
            if (zipName) await zipLanded(id, zipName, clock, games);
            await pullLanded(id, pull.id, clock, games);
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

/** Where a game's files are kept while they become those of a version beside the one for everyone. The game's own stay as they are. */
export function editionFilesRepository(editionId: string): GameFilesRepository {
  const db = prisma(), games = gameFilesRepository();
  return { ...games, withPull: (target, clock, work) => db.$transaction(tx => gamesRepository(db, tx, target.hand).byId(target.id, async (_, game) => {
    // Their place on the team is asked again, as they may have left while the files were on their way.
    forOwner(game);
    // The game's row is held, so nobody throws the version away meanwhile.
    if (game.state === "taken_down" || game.makerUserId !== target.makerUserId || !(await editionRows(game.id, tx)).some(({ id }) => id === editionId))
      throw new GameError(words.questions.changed, 409);
    return work({
      // Whoever asked for them is told why they can't be used, and what was there stays.
      refuse: async () => {},
      async land(pull, files, scan, zipName = undefined) {
        const at = new Date(clock.epochMs()), { repoFullName, repoBranch, repoFolder, connectHosts } = target;
        await tx.gamePull.create({ data: {
          ...pull, totalBytes: BigInt(pull.totalBytes), pulledAt: at, gameId: game.id, editionId, connectHosts,
          files: { createMany: { data: files } }, scan: { create: { ...scan, scannedAt: at } },
        } });
        await editionLanded(tx, editionId, pull.id, zipName ? { repoFullName: null, repoBranch: null, repoFolder: "", zipName }
          : { repoFullName, repoBranch, repoFolder, zipName: null }, at);
      },
    });
  })) };
}
