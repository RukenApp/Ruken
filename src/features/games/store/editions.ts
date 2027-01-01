// The versions of a game that players pick from (editions.ts).
import { offNow } from "../../../lib/hidden.ts";
import type { Clock } from "../../../lib/clock.ts";
import { prisma } from "../../../lib/server/db.ts";
import type { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import { isAdultOn, noFiles, notLive, type Viewer } from "../../accounts/accounts.ts";
import type { ContentAnswers } from "../content.ts";
import { GameError } from "../fields.ts";
import { visibleAges } from "../page.ts";
import { words } from "./rows.ts";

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
  if (adults && offNow("adults")) throw new GameError(words.content.notNow);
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
