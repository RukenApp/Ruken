import { prisma } from "../../lib/server/db.ts";
import { createRateLimiter } from "../../lib/server/rate-limit.ts";
import type { Prisma } from "../../lib/server/generated/prisma/client.ts";
import type { Clock } from "../../lib/clock.ts";
import { inAsked } from "../../lib/words/asked.ts";
import { pickLanguagesWords } from "../../lib/words/gamelanguages/index.ts";
import { pickMakerWords } from "../../lib/words/maker/index.ts";
import { GameError, gamesRepository, hasPlayable, type MakerGame } from "../games/games.ts";
import { settle, type AiHold } from "../record/record.ts";
import type { DraftLine, GameText, Pair } from "./lines.ts";

const w = inAsked(language => pickMakerWords(language).questions),
  wrong = inAsked(language => pickLanguagesWords(language).wrong);
/** An update further down than these stays in English, so a game that has many is never too much to look over. */
const UPDATES = 3;
/** How often our AI is asked about one game a day. */
const ASKS = { max: 20, windowMs: 24 * 60 * 60_000 };

export const mayAskAi = async (gameId: string, clock: Clock) =>
  (await createRateLimiter(prisma(), clock).hit("api:translate:" + gameId, ASKS)).allowed;

/** The game's words in the first of these languages that a person at Ruken let in. */
export async function languageOf(slug: string, codes: readonly string[]) {
  const rows = await prisma().gameLanguage.findMany({
    where: { game: { slug }, code: { in: [...codes] } },
    select: { code: true, words: true },
  });
  const row = codes.flatMap(code => rows.find(one => one.code === code) ?? [])[0];
  return row ? { code: row.code, words: row.words as unknown as Pair[] } : null;
}

/** One ask at a time for a page in one language, also after one that failed. */
const ONCE = { max: 1, windowMs: 2 * 60_000 },
  /** Calls a day for one game, since one that failed can cost too. Those are counted, so an ask that never got to our AI uses none up. */
  DAY_MS = 24 * 60 * 60_000,
  A_DAY = 24;
export async function mayTranslate(gameId: string, code: string, clock: Clock) {
  if (!(await createRateLimiter(prisma(), clock).hit(`api:page-words:${gameId}:${code}`, ONCE)).allowed) return false;
  const asked = await prisma().aiCall.count({
    where: {
      subjectKind: "game",
      subjectId: gameId,
      purpose: "languages",
      at: { gt: new Date(clock.epochMs() - DAY_MS) },
    },
  });
  return asked < A_DAY;
}

/** What a live game's maker wrote in each of these languages, and what our AI did. */
export async function wordsFor(slug: string, codes: readonly string[]) {
  // One ask, since a page waits for every trip to the database.
  const rows = await prisma().$queryRaw<{ code: string; words: Pair[] | null; from: string; to: string | null }[]>`
    SELECT one."code", one."words", '' AS "from", NULL AS "to"
    FROM "GameLanguage" one JOIN "Game" game ON game."id" = one."gameId"
    WHERE game."slug" = ${slug} AND one."code" = ANY(${codes}::text[])
    UNION ALL
    SELECT one."code", NULL::jsonb, one."from", one."to"
    FROM "PageTranslation" one JOIN "Game" game ON game."id" = one."gameId"
    WHERE game."slug" = ${slug} AND one."code" = ANY(${codes}::text[])`;
  return {
    makers: rows.flatMap(({ code, words }) => (words ? [{ code, words }] : [])),
    ours: rows.flatMap(({ code, words, from, to }) => (words ? [] : [{ code, from, to }])),
  };
}

/** The id of a game that is out, or null. */
export const liveGameId = async (slug: string) =>
  (await prisma().game.findFirst({ where: { slug, state: "live" }, select: { id: true } }))?.id ?? null;

/**
 * Counts what one ask cost, whatever became of it, and keeps what our AI said about words that the game still says. The game is held, as it
 * is for every change to them, so none can change between the look and the write.
 */
export const keepTranslations = (
  gameId: string,
  code: string,
  madeAt: Date,
  paid: { hold: AiHold; costMicros: number } | null,
  lines: readonly { from: string; to: string | null }[],
) =>
  prisma().$transaction(async tx => {
    const [game] = await tx.$queryRaw<{ state: string }[]>`SELECT state FROM "Game" WHERE id = ${gameId} FOR UPDATE`;
    if (paid)
      await settle(tx, paid.hold, {
        at: madeAt,
        port: "writer",
        adapter: "vendor",
        purpose: "languages",
        subjectKind: "game",
        subjectId: gameId,
        costMicros: paid.costMicros,
      });
    if (game?.state !== "live") return;
    const { said } = await textIn(tx, gameId, { awards: true, sells: false });
    await tx.pageTranslation.createMany({
      data: lines.filter(({ from }) => said.has(from)).map(line => ({ gameId, code, ...line, madeAt })),
      skipDuplicates: true,
    });
  });

/** What a player can meet of a game's own now: `awards` where one can be earned, and `sells` where one can buy. */
export interface Shown {
  awards: boolean;
  sells: boolean;
}

/** What a game says now, and everything it ever said that a player can still find, so an older update keeps its translation, and so does what someone earned or bought before it was gone. */
async function textIn(
  tx: Prisma.TransactionClient,
  gameId: string,
  { awards, sells }: Shown,
): Promise<{ text: GameText; said: Set<string> }> {
  const game = await tx.game.findUniqueOrThrow({
    where: { id: gameId },
    select: {
      about: true,
      oneLine: true,
      updates: {
        where: { waiting: false },
        orderBy: [{ publishedAt: "desc" }, { id: "asc" }],
        select: { title: true, body: true },
      },
      achievements: {
        orderBy: [{ position: "asc" }, { id: "asc" }],
        select: { title: true, description: true, retired: true },
      },
      extras: { orderBy: [{ position: "asc" }, { id: "asc" }], select: { name: true, says: true, offAt: true } },
    },
  });
  const about = game.about ?? game.oneLine;
  return {
    text: {
      about,
      updates: game.updates.slice(0, UPDATES),
      achievements: awards ? game.achievements.filter(award => !award.retired) : [],
      extras: sells ? game.extras.filter(extra => !extra.offAt) : [],
    },
    said: new Set([
      about ?? "",
      ...game.updates.flatMap(post => [post.title, post.body]),
      ...game.achievements.flatMap(award => [award.title, award.description]),
      ...game.extras.flatMap(extra => [extra.name, extra.says]),
    ]),
  };
}

const who = { select: { name: true, makerPage: { select: { name: true } } } } as const;
const drafted = {
  id: true,
  code: true,
  lines: true,
  askedAiAt: true,
  aiFailed: true,
  state: true,
  version: true,
  updatedAt: true,
  ownerAsk: { select: { at: true, words: true, byId: true, by: who, back: who } },
} as const;
const readDraft = <T extends { lines: Prisma.JsonValue }>(draft: T) => ({
  ...draft,
  lines: draft.lines as unknown as DraftLine[],
});

/** Every language of a game: each that players read, with the change its maker is working on, and the new ones. */
async function languagesIn(tx: Prisma.TransactionClient, gameId: string) {
  const live = await tx.gameLanguage.findMany({
    where: { gameId },
    orderBy: [{ acceptedAt: "asc" }, { id: "asc" }],
    select: { id: true, code: true, words: true, draft: { select: drafted } },
  });
  const fresh = await tx.languageDraft.findMany({
    where: { gameId, languageId: null },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    select: drafted,
  });
  return [
    ...live.map(({ words, draft, ...row }) => ({
      ...row,
      live: words as unknown as Pair[],
      draft: draft && readDraft(draft),
    })),
    ...fresh.map(draft => ({ id: draft.id, code: draft.code, live: null, draft: readDraft(draft) })),
  ];
}
export type KeptLanguage = Awaited<ReturnType<typeof languagesIn>>[number];

const everything = async (tx: Prisma.TransactionClient, gameId: string, shown: Shown) => ({
  ...(await textIn(tx, gameId, shown)),
  rows: await languagesIn(tx, gameId),
});
/** All of it as it was at one moment, so a language that is let in meanwhile is in it once. */
export const languagesFor = (gameId: string, shown: Shown) =>
  prisma().$transaction(tx => everything(tx, gameId, shown), { isolationLevel: "RepeatableRead" });

type Lines = readonly DraftLine[];
const json = (lines: readonly object[]) => lines as unknown as Prisma.InputJsonValue;

function languageStore(tx: Prisma.TransactionClient, gameId: string, shown: Shown) {
  return {
    all: () => everything(tx, gameId, shown),
    canPlay: () => hasPlayable(tx, gameId),
    async add(code: string, lines: Lines, languageId?: string) {
      return (
        await tx.languageDraft.create({ data: { gameId, code, languageId, lines: json(lines) }, select: { id: true } })
      ).id;
    },
    /** What was changed is not finished until it is sent again, so staff can't let it in meanwhile. */
    async save(id: string, lines: Lines) {
      await tx.languageDraft.update({ where: { id }, data: { lines: json(lines), state: "draft" } });
    },
    /** Our AI writes in it now, so one that waited for staff isn't finished any more, as with a line its maker writes. */
    async asking(id: string, askedAiAt: Date) {
      await tx.languageDraft.update({ where: { id }, data: { askedAiAt, aiFailed: false, state: "draft" } });
    },
    /** Now it waits for staff, under a number of its own, so an answer is about these very words. */
    async send(id: string, lines: Lines, sentAt: Date) {
      await tx.languageDraft.update({
        where: { id },
        data: {
          lines: json(lines),
          state: "waiting",
          version: { increment: 1 },
          sentAt,
          askedAiAt: null,
          aiFailed: false,
        },
      });
      await tx.ownerAsk.deleteMany({ where: { languageId: id } });
    },
    /** Someone who can edit asks an Owner to say yes to it. The newest ask stands. */
    async askOwner(languageId: string, byId: string, at: Date) {
      await tx.ownerAsk.deleteMany({ where: { languageId } });
      await tx.ownerAsk.create({ data: { gameId, languageId, byId, at } });
    },
    /** An Owner sends it back with why. False when nobody asks about it now. */
    sendBackAsk: async (languageId: string, words: string, backBy: string | undefined, backAt: Date) =>
      (await tx.ownerAsk.updateMany({ where: { languageId, words: null }, data: { words, backBy, backAt } })).count > 0,
    async drop(id: string) {
      await tx.languageDraft.delete({ where: { id } });
    },
    /** Players read English again. What was written stays with its maker, as a language that isn't finished. */
    async takeOff({ id, code, live, draft }: KeptLanguage) {
      if (draft) await tx.languageDraft.update({ where: { id: draft.id }, data: { languageId: null, state: "draft" } });
      else
        await tx.languageDraft.create({
          data: { gameId, code, lines: json(live!.map(pair => ({ ...pair, by: "maker", seen: true }))) },
        });
      await tx.gameLanguage.delete({ where: { id } });
    },
  };
}
export type LanguageStore = ReturnType<typeof languageStore>;

/** Runs one change with the game's row held, so what it says and the rows about it can't move meanwhile. */
export async function changingLanguages<T>(
  owner: MakerGame,
  shown: Shown,
  work: (kept: LanguageStore) => Promise<T>,
): Promise<T> {
  if (owner.makerUserId === "ruken-custodian") throw new GameError(w.missing, 404);
  return gamesRepository(undefined, undefined, owner.hand).locked(owner.slug, owner.makerUserId, async (_, tx) => {
    const { id, state } = await tx.game.findUniqueOrThrow({
      where: { slug: owner.slug },
      select: { id: true, state: true },
    });
    if (id !== owner.id) throw new GameError(w.missing, 404);
    if (state === "taken_down") throw new GameError(w.locked);
    if (state === "taken_off") throw new GameError(wrong.gameOff, 409);
    return work(languageStore(tx, id, shown));
  });
}

/** What our AI wrote goes in with the game held, whoever's it is by now. It changes nothing once the draft is gone, sent or asked about again. */
export const fillLanguage = (
  gameId: string,
  id: string,
  askedAt: Date,
  work: (lines: DraftLine[]) => { lines: Lines; failed: boolean },
) =>
  prisma().$transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM "Game" WHERE id = ${gameId} FOR UPDATE`;
    const draft = await tx.languageDraft.findFirst({
      where: { id, gameId, askedAiAt: askedAt, state: { not: "waiting" } },
      select: { lines: true },
    });
    if (!draft) return;
    const { lines, failed } = work(draft.lines as unknown as DraftLine[]);
    await tx.languageDraft.update({ where: { id }, data: { lines: json(lines), askedAiAt: null, aiFailed: failed } });
  });

/** Puts out a language that a person at Ruken accepted, and deletes the draft. Whoever calls holds its game and has checked it. */
export async function acceptLanguage(tx: Prisma.TransactionClient, id: string, acceptedAt: Date) {
  const { gameId, languageId, code, lines } = await tx.languageDraft.findUniqueOrThrow({ where: { id } });
  const words = json((lines as unknown as DraftLine[]).flatMap(({ from, to }) => (to === null ? [] : [{ from, to }])));
  await tx.languageDraft.delete({ where: { id } });
  // A new one keeps the draft's id, so what is kept about it stays about it.
  if (languageId) await tx.gameLanguage.update({ where: { id: languageId }, data: { words, acceptedAt } });
  else await tx.gameLanguage.create({ data: { id, gameId, code, words, acceptedAt } });
}
