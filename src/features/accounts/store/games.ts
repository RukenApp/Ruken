// What becomes of the games of someone who leaves, and of the versions players pick from.
import type { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import type { AccountDatabase } from "./rows.ts";

/** How many copies of files this person's games ever had. No row of one is ever deleted. */
export const copiesOf = (tx: Prisma.TransactionClient, makerUserId: string) =>
  tx.gamePull.count({ where: { game: { makerUserId } } });

export function removedGames(makerUserId: string) {
  return { makerUserId, state: { not: "live" as const } };
}

// What becomes of the versions players pick from (`GameEdition`) when their game, or whoever made it, leaves Ruken.

export const notLive = { livePullId: null, liveName: null, liveLine: null, liveAge: null, liveMarks: [], liveAt: null };
export const noFiles = { newPullId: null, state: "draft" as const, sentAt: null };

/** The files of these games are gone, or are about to be: no version of them has any, and none waits for a check. */
export const emptyEditions = (tx: Pick<Prisma.TransactionClient, "gameEdition">, game: Prisma.GameWhereInput) =>
  tx.gameEdition.updateMany({ where: { game }, data: { ...notLive, ...noFiles } });
/** Nothing waits for a check in these games any more. Players keep what they have. */
export const unsendEditions = (tx: Pick<Prisma.TransactionClient, "gameEdition">, game: Prisma.GameWhereInput) =>
  tx.gameEdition.updateMany({ where: { game, state: { not: "draft" } }, data: { state: "draft", sentAt: null } });

/**
 * What stays of the versions of someone's games once they are gone: those players have, as they have them. What their maker still
 * worked on goes, and so does each version nobody ever had.
 */
export const settleEditions = (
  tx: Pick<Prisma.TransactionClient, "$executeRaw">,
  makerUserId: string,
  at: Date,
) => tx.$executeRaw`
  UPDATE "GameEdition" e SET "newPullId" = NULL, state = 'draft', "sentAt" = NULL, name = coalesce(e."liveName", e.name), line = coalesce(e."liveLine", e.line),
    "goneAt" = CASE WHEN e."livePullId" IS NULL THEN coalesce(e."goneAt", ${at}) END, code = CASE WHEN e."livePullId" IS NULL THEN e.id ELSE e.code END
  FROM "Game" g WHERE g.id = e."gameId" AND g."makerUserId" = ${makerUserId}`;

/**
 * Marks this person's games as leaving, under their locks and before any file is deleted, and answers the public id of each that is
 * off Ruken. One of those has no live files from now on, so taking back its take-down can't put it up again. Its clips and pictures are
 * out of it and of its store, so nobody can lock one as possible harm to a child while its folder is emptied. And nothing that waits for
 * staff, an extra, an achievement or a language included, can be let in, and nobody is left to go back to an older version. So of each live game's
 * files only those players have stay (`clearVersions`): `live` answers its id and public id.
 */
export async function leaveGames(tx: Prisma.TransactionClient, userId: string, now: Date) {
  // In the order a decision day takes them.
  await tx.$queryRaw`SELECT id FROM "Game" WHERE "makerUserId" = ${userId} ORDER BY id FOR UPDATE`;
  const removed = removedGames(userId);
  await tx.game.updateMany({ where: removed, data: { livePullId: null, bannerKey: null, heldBannerKey: null } });
  await tx.gameUpdate.updateMany({ where: { game: removed }, data: { pictureKey: null, heldPictureKey: null } });
  await tx.gameClip.deleteMany({ where: { game: removed } });
  await tx.gameHeldClip.deleteMany({ where: { game: removed } });
  await tx.gamePicture.deleteMany({ where: { game: removed } });
  await tx.gameHeldPicture.deleteMany({ where: { game: removed } });
  await tx.gameExtra.updateMany({ where: { game: removed }, data: { pictureKey: null } });
  await tx.extraDraft.updateMany({ where: { game: removed }, data: { pictureKey: null } });
  await tx.game.updateMany({
    where: { makerUserId: userId, pendingSince: { not: null } },
    data: { pendingSince: null },
  });
  const back = {
    where: { state: "waiting" as const, game: { makerUserId: userId } },
    data: { state: "draft" as const },
  };
  await tx.extraDraft.updateMany(back);
  await tx.achievementDraft.updateMany(back);
  await tx.languageDraft.updateMany(back);
  await emptyEditions(tx, removed);
  await unsendEditions(tx, { makerUserId: userId });
  await tx.gameVersion.updateMany({
    where: { game: { makerUserId: userId }, goneAt: null, pull: { liveFor: null, liveForEdition: null } },
    data: { goneAt: now },
  });
  const games = await tx.game.findMany({
    where: { makerUserId: userId },
    select: { id: true, state: true, publicId: true },
  });
  return {
    removed: games.filter(game => game.state !== "live").map(game => game.publicId),
    live: games.filter(game => game.state === "live"),
    copies: await copiesOf(tx, userId),
  };
}

const CUSTODIAN = "ruken-custodian";
/** Someone may be in the middle of a game on files that were replaced since they pressed Play. Their pass opens those for a day. */
const stillPlayed = (now: Date) => ({ some: { expiresAt: { gt: now } } }) satisfies Prisma.PlayPassListRelationFilter;
const LEFT_MS = 7 * 86_400_000;

/**
 * Hands `clear` the folders to keep of a leaving maker's game that stays up: the files players have, those of each version they can pick
 * included, and those someone still plays, which `leftVersions` finds later. The game is held until `clear` ends, so no other version becomes the one players have meanwhile, and Play
 * goes on working. A game that
 * came off Ruken since is left for `finishDeletion`, which sends it to the next run.
 */
export const clearVersions = (
  prisma: AccountDatabase,
  { id, publicId }: { id: string; publicId: string },
  now: Date,
  clear: (keep: ReadonlySet<string>) => Promise<void>,
) =>
  prisma.$transaction(
    async tx => {
      // A new pass names the game, so FOR UPDATE would make everyone who presses Play wait for the bucket.
      await tx.$queryRaw`SELECT id FROM "Game" WHERE id = ${id} FOR NO KEY UPDATE`;
      const game = await tx.game.findUniqueOrThrow({
        where: { id },
        select: {
          state: true,
          livePullId: true,
          pulls: {
            where: {
              OR: [
                { liveForEdition: { isNot: null } },
                { OR: [{ version: { isNot: null } }, { editionId: { not: null } }], playPasses: stillPlayed(now) },
              ],
            },
            select: { id: true },
          },
        },
      });
      if (game.state !== "live" || !game.livePullId) return;
      const others = game.pulls.map(pull => pull.id).filter(pull => pull !== game.livePullId);
      // `leftVersions` looks for a week from here. An earlier run may have marked them long ago, or not at all.
      await tx.gameVersion.updateMany({ where: { pullId: { in: others } }, data: { goneAt: now } });
      await clear(new Set([game.livePullId, ...others].map(pull => `files/${publicId}/${pull}/`)));
    },
    { maxWait: 10_000, timeout: 60_000 },
  );

/**
 * The folders of versions that went with their maker while someone still played them, now that nobody does. Each is answered for a week, so
 * a run that fails is made up for. Only a version marked as gone is, so none that an account left behind before that was kept here. The files
 * of one players pick from have no such mark: the last pass to play them says when somebody was done with them.
 */
export async function leftVersions(prisma: AccountDatabase, now: Date): Promise<string[]> {
  const pulls = await prisma.gamePull.findMany({
    where: {
      liveFor: null,
      liveForEdition: null,
      game: { makerUserId: CUSTODIAN },
      NOT: { playPasses: stillPlayed(now) },
      OR: [
        { version: { goneAt: { gte: new Date(+now - LEFT_MS) } } },
        { editionId: { not: null }, playPasses: { some: { expiresAt: { gte: new Date(+now - LEFT_MS) } } } },
      ],
    },
    select: { id: true, game: { select: { publicId: true } } },
  });
  return pulls.map(({ id, game }) => `files/${game.publicId}/${id}/`);
}

/**
 * Takes every extra of a maker who is leaving out of the store. One that waits for staff goes back to a draft, so nobody can let it in
 * afterwards. Buyers keep what they bought, and a payment that has begun may still land.
 */
export async function stopSelling(tx: Prisma.TransactionClient, makerUserId: string, offAt: Date) {
  await tx.$queryRaw`SELECT id FROM "Game" WHERE "makerUserId" = ${makerUserId} ORDER BY id FOR UPDATE`;
  const theirs = { game: { makerUserId } };
  await tx.extraDraft.updateMany({ where: { ...theirs, state: "waiting" }, data: { state: "draft" } });
  await tx.gameExtra.updateMany({ where: { ...theirs, offAt: null }, data: { offAt } });
}

export async function takeGamesOff(
  tx: Pick<
    AccountDatabase,
    | "game"
    | "gameHeldClip"
    | "gameHeldPicture"
    | "gameUpdate"
    | "gamePulse"
    | "$executeRaw"
    | "$queryRaw"
    | "user"
    | "makerPage"
  >,
  userId: string,
): Promise<void> {
  const live = { makerUserId: userId, state: "live" as const };
  if (await tx.game.count({ where: live })) {
    const id = CUSTODIAN;
    await tx.user.upsert({
      where: { id },
      update: {},
      create: { id, name: "Ruken", email: "custodian@test.ruken.invalid" },
    });
    // An existing maker can own @ruken. The custodian needs only an unlisted, unique address.
    if (!(await tx.makerPage.count({ where: { userId: id } }))) {
      let handle = "ruken";
      for (let suffix = 1; await tx.makerPage.count({ where: { handle } }); suffix++) {
        handle = `ruken${suffix}`;
      }
      await tx.makerPage.upsert({
        where: { userId: id },
        update: {},
        create: { userId: id, name: "Ruken", handle, listed: false },
      });
    }
    await tx.gameHeldClip.deleteMany({ where: { game: live } });
    await tx.gameHeldPicture.deleteMany({ where: { game: live } });
    await tx.gameUpdate.deleteMany({ where: { game: live, waiting: true } });
    // Showing how many play now was the maker's choice, and nobody could turn it off after them.
    await tx.gamePulse.deleteMany({ where: { game: live } });
    await tx.gameUpdate.updateMany({
      where: {
        game: live,
        OR: [{ heldTitle: { not: null } }, { heldBody: { not: null } }, { heldPictureKey: { not: null } }],
      },
      data: { heldTitle: null, heldBody: null, heldPictureKey: null },
    });
    await tx.$executeRaw`UPDATE "Game" SET "heldAnswers" = NULL, "heldBannerKey" = NULL
      WHERE "makerUserId" = ${userId} AND state = 'live'`;
    await tx.game.updateMany({
      where: live,
      data: {
        makerUserId: id,
        pendingPullId: null,
        pendingSince: null,
        heldAgeRating: null,
        heldContentMarks: [],
        toFix: [],
      },
    });
  }
  await tx.game.updateMany({
    where: { makerUserId: userId, state: "waiting" },
    data: {
      state: "taken_off",
      stateReason: null,
      livePullId: null,
      pendingPullId: null,
      pendingSince: null,
      heldAgeRating: null,
      heldContentMarks: [],
      toFix: [],
    },
  });
  await tx.gameHeldClip.deleteMany({ where: { game: { makerUserId: userId } } });
  // Each thrown-away game's address is made from its own public id, so they are changed one at a time.
  const unsent = await tx.game.findMany({
    where: { makerUserId: userId, state: { in: ["draft", "sent_back"] } },
    select: { id: true, publicId: true },
  });
  for (const game of unsent) {
    await tx.game.update({
      where: { id: game.id },
      data: {
        state: "thrown_away",
        slug: `x-${game.publicId}`,
        pendingPullId: null,
        pendingSince: null,
        toFix: [],
      },
    });
  }
}
