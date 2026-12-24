import { prisma } from "../../lib/server/db.ts";
import { createRateLimiter } from "../../lib/server/rate-limit.ts";
import type { Prisma } from "../../lib/server/generated/prisma/client.ts";
import type { Clock } from "../../lib/clock.ts";
import { pickMakerWords } from "../../lib/words/maker/index.ts";
import { GameError, gamesRepository, type MakerGame } from "../games/games.ts";

const w = pickMakerWords("en").questions;

export const reportLimiter = (clock: Clock) => createRateLimiter(prisma(), clock);

/** The achievement a game means by a code, unless its maker never listed it or has retired it. */
export const listedAchievement = (gameId: string, code: string) =>
  prisma().gameAchievement.findFirst({ where: { gameId, code, retired: false }, select: { id: true, title: true } });

/** Whether this is the first time. The unique pair decides, so two reports at once keep one. */
export async function keepAchievement(achievementId: string, userId: string, earnedAt: Date) {
  const { count } = await prisma().playerAchievement.createMany({ data: { achievementId, userId, earnedAt }, skipDuplicates: true });
  return count > 0;
}

export const earnersOf = (achievementId: string) => prisma().playerAchievement.count({ where: { achievementId } });

/** What a maker says about an achievement. In a draft, how to earn it is null until they have said it. */
export interface AchievementAnswers { code: string; title: string; description: string; hidden: boolean }
/** The API and the terminal say an achievement's code, and Studio says its id. */
export type WhichAchievement = { code: string } | { id: string };
const answers = { id: true, code: true, title: true, description: true, hidden: true } as const;
const drafted = { ...answers, state: true, version: true } as const;

/** Every achievement a person at Ruken accepted for a game, retired ones too, each with the change its maker is working on, and the new ones. */
async function achievementsIn(tx: Prisma.TransactionClient, gameId: string) {
  const listed = await tx.gameAchievement.findMany({ where: { gameId }, orderBy: [{ position: "asc" }, { id: "asc" }],
    select: { ...answers, retired: true, achievementDraft: { select: drafted }, _count: { select: { players: true } } } });
  const fresh = await tx.achievementDraft.findMany({ where: { gameId, achievementId: null }, orderBy: [{ createdAt: "asc" }, { id: "asc" }], select: drafted });
  return { fresh, listed: listed.map(({ achievementDraft: change, _count, ...award }) => ({ ...award, change, earned: _count.players })) };
}

/** The same, all as it was at one moment, so one that is accepted meanwhile is in it once. */
export const achievementsFor = (gameId: string) => prisma().$transaction(tx => achievementsIn(tx, gameId), { isolationLevel: "RepeatableRead" });

function achievementStore(tx: Prisma.TransactionClient, gameId: string) {
  return {
    all: () => achievementsIn(tx, gameId),
    /** The one that is out and what is being worked on: the change beside it, or a new one. A change always keeps its code. */
    async achievementBy(which: WhichAchievement) {
      const listed = await tx.gameAchievement.findFirst({ where: { gameId, ...which }, select: { ...answers, retired: true } });
      const draft = await tx.achievementDraft.findFirst({ where: listed ? { achievementId: listed.id } : { gameId, achievementId: null, ...which }, select: drafted });
      return { listed, draft };
    },
    /** How many players can earn or may come to earn. A change to one that is out takes no more room, and a retired one takes none. */
    async inUse() {
      return await tx.gameAchievement.count({ where: { gameId, retired: false } }) + await tx.achievementDraft.count({ where: { gameId, achievementId: null } });
    },
    /** Whether there is a version of the game to play: one that waits for a check, or the live one. */
    async canPlay() {
      return !!await tx.game.count({ where: { id: gameId, OR: [{ pendingSince: { not: null } }, { livePullId: { not: null } }] } });
    },
    async addDraft(data: Partial<AchievementAnswers> & Pick<AchievementAnswers, "code" | "title"> & { achievementId?: string }) {
      return (await tx.achievementDraft.create({ data: { ...data, gameId }, select: { id: true } })).id;
    },
    /** Whatever was changed is not finished until it is sent again, so staff can't accept it meanwhile. */
    async saveDraft(id: string, data: Partial<AchievementAnswers>) {
      await tx.achievementDraft.update({ where: { id }, data: { ...data, state: "draft" } });
    },
    /** Now it waits for staff, under a number of its own, so an answer is about these very words. */
    async sendDraft(id: string, sentAt: Date) {
      await tx.achievementDraft.update({ where: { id }, data: { state: "waiting", version: { increment: 1 }, sentAt } });
    },
    async dropDraft(id: string) {
      await tx.achievementDraft.delete({ where: { id } });
    },
    async retire(id: string) {
      await tx.gameAchievement.update({ where: { id }, data: { retired: true } });
    },
  };
}
export type AchievementStore = ReturnType<typeof achievementStore>;

/**
 * Runs one change to a maker's achievements with their game's row held, so the codes and the rows it looks at can't move
 * meanwhile. Only the game's own maker gets here, and nobody makes one for Ruken's own games.
 */
export async function changingAchievements<T>(owner: MakerGame, work: (kept: AchievementStore) => Promise<T>): Promise<T> {
  if (owner.makerUserId === "ruken-custodian") throw new GameError(w.missing, 404);
  return gamesRepository().locked(owner.slug, owner.makerUserId, async (_, tx) => {
    const { id, state } = await tx.game.findUniqueOrThrow({ where: { slug: owner.slug }, select: { id: true, state: true } });
    if (id !== owner.id) throw new GameError(w.missing, 404);
    if (state === "taken_down") throw new GameError(w.locked);
    return work(achievementStore(tx, id));
  });
}

/**
 * Puts out a draft that a person at Ruken accepted, and deletes it. Whoever calls holds its game and has checked it. A new
 * achievement keeps the draft's id, so its address stays. A changed one keeps its place, and whoever earned it keeps it.
 */
export async function acceptAchievement(tx: Prisma.TransactionClient, id: string) {
  const { gameId, achievementId, code, title, description, hidden } = await tx.achievementDraft.findUniqueOrThrow({ where: { id } });
  if (description === null) throw new Error("An achievement that was sent is whole");
  await tx.achievementDraft.delete({ where: { id } });
  if (achievementId) {
    await tx.gameAchievement.update({ where: { id: achievementId }, data: { title, description, hidden } });
    return;
  }
  const { _max: { position } } = await tx.gameAchievement.aggregate({ where: { gameId }, _max: { position: true } });
  await tx.gameAchievement.create({ data: { id, gameId, code, title, description, hidden, position: (position ?? -1) + 1 } });
}
