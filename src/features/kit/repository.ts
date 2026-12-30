import { createHash } from "node:crypto";
import { keepsHistory, prisma } from "../../lib/server/db.ts";
import { createRateLimiter } from "../../lib/server/rate-limit.ts";
import type { Prisma } from "../../lib/server/generated/prisma/client.ts";
import { chicagoDayOf, systemClock, type Clock } from "../../lib/clock.ts";
import { inAsked } from "../../lib/words/asked.ts";
import { pickMakerWords } from "../../lib/words/maker/index.ts";
import {
  GameError,
  gamesRepository,
  hasPlayable,
  noteOut,
  noteThings,
  noteYes,
  type GameStore,
  type MakerGame,
  type Thing,
} from "../games/games.ts";
import { DAY_TIMES_MAX, FORGET_MS } from "./limits.ts";
import type { SignalKind } from "./ports.ts";

const w = inAsked(language => pickMakerWords(language).questions);

export const reportLimiter = (clock: Clock) => createRateLimiter(prisma(), clock);

/** The achievement a game means by a code, unless its maker never listed it or has retired it. */
export const listedAchievement = (gameId: string, code: string) =>
  prisma().gameAchievement.findFirst({ where: { gameId, code, retired: false }, select: { id: true, title: true } });

/** Whether this is the first time. The unique pair decides, so two reports at once keep one. */
export async function keepAchievement(achievementId: string, userId: string, earnedAt: Date) {
  const { count } = await prisma().playerAchievement.createMany({
    data: { achievementId, userId, earnedAt },
    skipDuplicates: true,
  });
  return count > 0;
}

export const earnersOf = (achievementId: string) => prisma().playerAchievement.count({ where: { achievementId } });

/** Every stat and event a game may report now. One its maker stopped isn't among them. */
export const listedSignals = (gameId: string) =>
  prisma().gameSignal.findMany({
    where: { gameId, stopped: false },
    select: { id: true, kind: true, code: true, lowerIsBetter: true },
  });

/** Keeps a person's best value and when it was. The second of two at once waits for the first and is held against it, so the better one stays. */
export async function keepBest(
  { id, lowerIsBetter }: { id: string; lowerIsBetter: boolean },
  userId: string,
  value: number,
  at: Date,
) {
  await prisma().$executeRaw`
    INSERT INTO "PlayerStat" ("signalId", "userId", best, "at") VALUES (${id}, ${userId}, ${value}, ${at})
    ON CONFLICT ("signalId", "userId") DO UPDATE SET best = EXCLUDED.best, "at" = EXCLUDED."at"
    WHERE CASE WHEN ${lowerIsBetter} THEN EXCLUDED.best < "PlayerStat".best ELSE EXCLUDED.best > "PlayerStat".best END`;
}

/** One at a time for each person, so no event is counted while theirs are deleted. */
const holdEvents = (tx: Prisma.TransactionClient, userId: string) =>
  tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`events:${userId}`}, 0))`;
/** Keeps when a person's events were last deleted. Like every row there, it goes after a day. */
const forgottenKey = (userId: string) => `api:events-forgotten:${userId}`;

/** Counts each event so many times more for a person, up to a set number a day. A report from before their last no counts nothing, however late it is. */
export async function countEvents(userId: string, now: number, events: { signalId: string; times: number }[]) {
  const day = chicagoDayOf(now);
  await prisma().$transaction(async tx => {
    await holdEvents(tx, userId);
    if (await tx.rateLimit.count({ where: { key: forgottenKey(userId), lastRequest: { gt: now - FORGET_MS } } }))
      return;
    for (const { signalId, times } of events)
      await tx.$executeRaw`
        INSERT INTO "PlayerEvent" ("signalId", "userId", day, times) VALUES (${signalId}, ${userId}, ${day}::date, ${times})
        ON CONFLICT ("signalId", "userId", day) DO UPDATE SET times = LEAST("PlayerEvent".times + EXCLUDED.times, ${DAY_TIMES_MAX}::int)`;
  });
}

/** What a page calls the person whose events a no deletes. A browser may keep it, so it isn't their id. */
export const eventsMark = (userId: string) =>
  createHash("sha256")
    .update("events:" + userId)
    .digest("hex")
    .slice(0, 32);
/**
 * Deletes every event of a person, in every game. What they earned and their best values stay. A no from longer than a minute `ago`
 * deletes up to its own day, so what a newer yes allowed on a later day stays. One from the future is one from now.
 */
export async function forgetEvents(userId: string, clock: Clock = systemClock, ago = 0) {
  const key = forgottenKey(userId),
    lastRequest = clock.epochMs(),
    late = ago > FORGET_MS;
  await prisma().$transaction(async tx => {
    await holdEvents(tx, userId);
    // No report from before a late one is still on its way.
    if (!late)
      await tx.rateLimit.upsert({ where: { key }, create: { key, count: 1, lastRequest }, update: { lastRequest } });
    await tx.playerEvent.deleteMany({
      where: { userId, ...(late && { day: { lte: new Date(chicagoDayOf(Math.max(0, lastRequest - ago))) } }) },
    });
  });
}

interface Totals {
  id: string;
  code: string;
  name: string;
  stopped: boolean;
  people: number;
}

/** Each stat of a game: how many people have one, and the middle of their best values. `reportedNumbers` hides the small groups. */
export const statTotals = (gameId: string) => prisma().$queryRaw<
  (Totals & { lowerIsBetter: boolean; middle: number | null })[]
>`
  SELECT g.id, g.code, g.name, g."lowerIsBetter", g.stopped, count(p."userId")::int AS people,
    percentile_disc(0.5) WITHIN GROUP (ORDER BY p.best) AS middle
  FROM "GameSignal" g LEFT JOIN "PlayerStat" p ON p."signalId" = g.id
  WHERE g."gameId" = ${gameId} AND g.kind = 'stat' GROUP BY g.id ORDER BY g."createdAt", g.id`;

/** Each event of a game: how many people did it and how many times, after a day or ever. `reportedNumbers` hides the small groups. */
export const eventTotals = (gameId: string, after: string | null) => prisma().$queryRaw<(Totals & { times: number })[]>`
  SELECT g.id, g.code, g.name, g.stopped, count(DISTINCT p."userId")::int AS people, coalesce(sum(p.times), 0)::float8 AS times
  FROM "GameSignal" g LEFT JOIN "PlayerEvent" p ON p."signalId" = g.id AND p.day > coalesce(${after}::date, '-infinity'::date)
  WHERE g."gameId" = ${gameId} AND g.kind = 'event' GROUP BY g.id ORDER BY g."createdAt", g.id`;

/** What a maker says about an achievement. In a draft, how to earn it is null until they have said it. */
export interface AchievementAnswers {
  code: string;
  title: string;
  description: string;
  hidden: boolean;
}
/** The API and the terminal say an achievement's code, and Studio says its id. */
export type WhichAchievement = { code: string } | { id: string };
const answers = { id: true, code: true, title: true, description: true, hidden: true } as const;
const who = { select: { name: true, makerPage: { select: { name: true } } } } as const;
/** What an Owner was asked about it, by whom, and what one wrote when they sent it back. */
const asked = { select: { at: true, words: true, backAt: true, by: who, back: who } } as const;
const drafted = { ...answers, state: true, version: true, ownerAsk: asked } as const;

/** Every achievement a person at Ruken accepted for a game, retired ones too, each with the change its maker is working on, and the new ones. */
async function achievementsIn(tx: Prisma.TransactionClient, gameId: string) {
  const listed = await tx.gameAchievement.findMany({
    where: { gameId },
    orderBy: [{ position: "asc" }, { id: "asc" }],
    select: { ...answers, retired: true, achievementDraft: { select: drafted }, _count: { select: { players: true } } },
  });
  const fresh = await tx.achievementDraft.findMany({
    where: { gameId, achievementId: null },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    select: drafted,
  });
  return {
    fresh,
    listed: listed.map(({ achievementDraft: change, _count, ...award }) => ({
      ...award,
      change,
      earned: _count.players,
    })),
  };
}

/** The same, all as it was at one moment, so one that is accepted meanwhile is in it once. */
/** What a game's history says of an achievement. */
export const saidOf = ({
  title: name,
  description: how,
  hidden: secret,
}: {
  title: string;
  description: string | null;
  hidden: boolean;
}) => ({ name, how, secret });
const thingsIn = ({ listed, fresh }: Awaited<ReturnType<typeof achievementsIn>>): Thing[] => [
  ...listed.map(({ change, retired, ...award }) => ({
    id: award.id,
    name: (change ?? award).title,
    said: { ...saidOf(change ?? award), off: retired },
    out: { ...saidOf(award), off: retired },
  })),
  ...fresh.map(draft => ({ id: draft.id, name: draft.title, said: { ...saidOf(draft), off: false }, out: null })),
];

export const achievementsFor = (gameId: string) =>
  prisma().$transaction(tx => achievementsIn(tx, gameId), { isolationLevel: "RepeatableRead" });

function achievementStore(tx: Prisma.TransactionClient, gameId: string) {
  return {
    all: () => achievementsIn(tx, gameId),
    things: async () => thingsIn(await achievementsIn(tx, gameId)),
    /** Someone sends one, so they said yes to it. */
    saidYes: (game: MakerGame, subjectId: string) => noteYes(tx, game, game.hand, subjectId),
    /** The one that is out and what is being worked on: the change beside it, or a new one. A change always keeps its code. */
    async achievementBy(which: WhichAchievement) {
      const listed = await tx.gameAchievement.findFirst({
        where: { gameId, ...which },
        select: { ...answers, retired: true },
      });
      const draft = await tx.achievementDraft.findFirst({
        where: listed ? { achievementId: listed.id } : { gameId, achievementId: null, ...which },
        select: drafted,
      });
      return { listed, draft };
    },
    /** How many players can earn or may come to earn. A change to one that is out takes no more room, and a retired one takes none. */
    async inUse() {
      return (
        (await tx.gameAchievement.count({ where: { gameId, retired: false } })) +
        (await tx.achievementDraft.count({ where: { gameId, achievementId: null } }))
      );
    },
    gameIsOff: async () => (await tx.game.count({ where: { id: gameId, state: "taken_off" } })) > 0,
    canPlay: () => hasPlayable(tx, gameId),
    async addDraft(
      data: Partial<AchievementAnswers> & Pick<AchievementAnswers, "code" | "title"> & { achievementId?: string },
    ) {
      return (await tx.achievementDraft.create({ data: { ...data, gameId }, select: { id: true } })).id;
    },
    /** Whatever was changed is not finished until it is sent again, so staff can't accept it meanwhile. */
    async saveDraft(id: string, data: Partial<AchievementAnswers>) {
      await tx.achievementDraft.update({ where: { id }, data: { ...data, state: "draft" } });
    },
    /** Now it waits for staff, under a number of its own, so an answer is about these very words. */
    async sendDraft(id: string, sentAt: Date) {
      await tx.achievementDraft.update({
        where: { id },
        data: { state: "waiting", version: { increment: 1 }, sentAt },
      });
      await tx.ownerAsk.deleteMany({ where: { awardId: id } });
    },
    /** Someone who can edit asks an Owner to say yes to it. The newest ask stands. */
    async askOwner(awardId: string, byId: string, at: Date) {
      await tx.ownerAsk.deleteMany({ where: { awardId } });
      await tx.ownerAsk.create({ data: { gameId, awardId, byId, at } });
    },
    /** An Owner sends it back with why. False when nobody asks about it now. */
    sendBackAsk: async (awardId: string, words: string, backBy: string | undefined, backAt: Date) =>
      (await tx.ownerAsk.updateMany({ where: { awardId, words: null }, data: { words, backBy, backAt } })).count > 0,
    async dropDraft(id: string) {
      await tx.achievementDraft.delete({ where: { id } });
    },
    /** Puts words back that a person had let in before. */
    async putBack(id: string, data: Partial<AchievementAnswers>) {
      await tx.gameAchievement.update({ where: { id }, data });
    },
    async retire(id: string) {
      await tx.gameAchievement.update({ where: { id }, data: { retired: true } });
    },
  };
}
export type AchievementStore = ReturnType<typeof achievementStore>;

/** The kit page says a stat's or an event's id. The terminal says its kind and code, because one of each may share a code. */
export type WhichSignal = { id: string } | { kind: SignalKind; code: string };
const signal = { id: true, kind: true, code: true, name: true, lowerIsBetter: true, stopped: true } as const;

/** Every stat and event a maker listed for a game, stopped ones too. */
export const signalsFor = (gameId: string) =>
  prisma().gameSignal.findMany({ where: { gameId }, orderBy: [{ createdAt: "asc" }, { id: "asc" }], select: signal });

function signalStore(tx: Prisma.TransactionClient, gameId: string) {
  return {
    /** How many there are, stopped ones too. */
    signals: () => tx.gameSignal.count({ where: { gameId } }),
    signalBy: (which: WhichSignal) => tx.gameSignal.findFirst({ where: { gameId, ...which }, select: signal }),
    addSignal: (data: { kind: SignalKind; code: string; name: string; lowerIsBetter: boolean }) =>
      tx.gameSignal.create({ data: { ...data, gameId }, select: signal }),
    saveSignal: (id: string, data: { name?: string; stopped: boolean }) =>
      tx.gameSignal.update({ where: { id }, data, select: signal }),
  };
}

/**
 * Runs one change to what a maker lists with their game's row held, so the codes and the rows it looks at can't move
 * meanwhile. Only the game's own maker gets here, and nobody makes one for Ruken's own games.
 */
async function changing<T>(
  owner: MakerGame,
  work: (tx: Prisma.TransactionClient, gameId: string, games: GameStore) => Promise<T>,
): Promise<T> {
  if (owner.makerUserId === "ruken-custodian") throw new GameError(w.missing, 404);
  return gamesRepository(undefined, undefined, owner.hand).locked(owner.slug, owner.makerUserId, async (games, tx) => {
    const { id, state } = await tx.game.findUniqueOrThrow({
      where: { slug: owner.slug },
      select: { id: true, state: true },
    });
    if (id !== owner.id) throw new GameError(w.missing, 404);
    if (state === "taken_down") throw new GameError(w.locked);
    return work(tx, id, games);
  });
}
export const changingAchievements = <T>(
  owner: MakerGame,
  at: Date,
  work: (kept: AchievementStore, games: GameStore) => Promise<T>,
  undoesId?: number,
) =>
  changing(owner, async (tx, gameId, games) => {
    const was = keepsHistory() ? thingsIn(await achievementsIn(tx, gameId)) : [],
      done = await work(achievementStore(tx, gameId), games);
    if (undoesId) await games.undid(undoesId, at);
    if (keepsHistory())
      await noteThings(
        tx,
        owner,
        owner.hand,
        "achievement",
        was,
        thingsIn(await achievementsIn(tx, gameId)),
        at,
        undoesId,
      );
    return done;
  });
export const changingSignals = <T>(owner: MakerGame, work: (kept: ReturnType<typeof signalStore>) => Promise<T>) =>
  changing(owner, (tx, gameId) => work(signalStore(tx, gameId)));

/**
 * Puts out a draft that a person at Ruken accepted, and deletes it. Whoever calls holds its game and has checked it. A new
 * achievement keeps the draft's id, so its address stays. A changed one keeps its place, and whoever earned it keeps it.
 */
export async function acceptAchievement(tx: Prisma.TransactionClient, id: string, at: Date) {
  const { gameId, achievementId, code, title, description, hidden } = await tx.achievementDraft.findUniqueOrThrow({
    where: { id },
  });
  if (description === null) throw new Error("An achievement that was sent is whole");
  await tx.achievementDraft.delete({ where: { id } });
  await noteOut(tx, gameId, at, achievementId ?? id);
  if (achievementId) {
    await tx.gameAchievement.update({ where: { id: achievementId }, data: { title, description, hidden } });
    return;
  }
  const {
    _max: { position },
  } = await tx.gameAchievement.aggregate({ where: { gameId }, _max: { position: true } });
  await tx.gameAchievement.create({
    data: { id, gameId, code, title, description, hidden, position: (position ?? -1) + 1 },
  });
}
