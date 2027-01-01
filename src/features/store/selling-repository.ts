import { chicagoDayOf } from "../../lib/clock.ts";
import { keepsHistory, prisma } from "../../lib/server/db.ts";
import type { Prisma } from "../../lib/server/generated/prisma/client.ts";
import { asked, inAsked } from "../../lib/words/asked.ts";
import { pickMakerWords } from "../../lib/words/maker/index.ts";
import { pickSellingWords } from "../../lib/words/selling/index.ts";
import { ownsAs, type Viewer } from "../accounts/accounts.ts";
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

const w = inAsked(language => pickMakerWords(language).questions);

/** What a maker says about an extra. In a draft, what they haven't said yet is null. */
export interface ExtraAnswers {
  code: string;
  kind: "keep" | "pass";
  name: string;
  says: string;
  priceCents: number;
  pictureKey: string | null;
  lastDay: Date | null;
}
/** The API and the terminal say an extra's code. Studio says its id, because one without a name has no code yet. */
export type Which = { code: string } | { id: string };
const answers = {
  id: true,
  code: true,
  kind: true,
  name: true,
  says: true,
  priceCents: true,
  pictureKey: true,
  lastDay: true,
  version: true,
} as const;
const drafted = { ...answers, state: true } as const;

/** Every extra a person at Ruken accepted for a game, each with the change its maker is working on, and the new ones. */
async function extrasIn(tx: Prisma.TransactionClient, gameId: string) {
  const accepted = await tx.gameExtra.findMany({
    where: { gameId },
    orderBy: [{ position: "asc" }, { id: "asc" }],
    select: { ...answers, offAt: true, extraDraft: { select: drafted }, _count: { select: { extraPurchases: true } } },
  });
  const fresh = await tx.extraDraft.findMany({
    where: { gameId, extraId: null },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    select: drafted,
  });
  return {
    fresh,
    accepted: accepted.map(({ extraDraft: change, _count, ...extra }) => ({
      ...extra,
      change,
      sold: _count.extraPurchases,
    })),
  };
}

/** What a game's history says of an extra. */
export const saidOf = ({
  name,
  says,
  priceCents,
  kind,
  lastDay,
  pictureKey,
}: Omit<ExtraAnswers, "code" | "name" | "says" | "priceCents"> & {
  [K in "name" | "says" | "priceCents"]: ExtraAnswers[K] | null;
}) => ({ name, says, priceCents, kind, lastDay: lastDay && lastDay.toISOString().slice(0, 10), picture: pictureKey });
const thingsIn = ({ accepted, fresh }: Awaited<ReturnType<typeof extrasIn>>): Thing[] => [
  ...accepted.map(({ change, offAt, ...extra }) => ({
    id: extra.id,
    name: change?.name ?? extra.name,
    said: { ...saidOf(change ?? extra), off: !!offAt },
    out: { ...saidOf(extra), off: !!offAt },
  })),
  ...fresh.map(draft => ({ id: draft.id, name: draft.name ?? "", said: { ...saidOf(draft), off: false }, out: null })),
];

/** The same, all as it was at one moment, so one that is accepted meanwhile is in it once. */
export const extrasFor = (gameId: string) =>
  prisma().$transaction(tx => extrasIn(tx, gameId), { isolationLevel: "RepeatableRead" });

function extraStore(tx: Prisma.TransactionClient, gameId: string) {
  return {
    all: () => extrasIn(tx, gameId),
    things: async () => thingsIn(await extrasIn(tx, gameId)),
    /** The accepted one and what is being worked on: the change beside it, or a new extra. A change always keeps its extra's code. */
    async extraBy(which: Which) {
      const extra = await tx.gameExtra.findFirst({ where: { gameId, ...which }, select: { ...answers, offAt: true } });
      const draft = await tx.extraDraft.findFirst({
        where: extra ? { extraId: extra.id } : { gameId, extraId: null, ...which },
        select: drafted,
      });
      return { extra, draft };
    },
    /** How many are in the store or may come to it. A change to one that is in it takes no more room. */
    async inStore() {
      return (
        (await tx.gameExtra.count({ where: { gameId, offAt: null } })) +
        (await tx.extraDraft.count({ where: { gameId, extraId: null } }))
      );
    },
    canPlay: () => hasPlayable(tx, gameId),
    /** Whether its maker took the game off Ruken. It keeps its last version, but there is no game to sell something in. */
    gameIsOff: async () => (await tx.game.count({ where: { id: gameId, state: "taken_off" } })) > 0,
    async addDraft(data: Partial<ExtraAnswers> & Pick<ExtraAnswers, "kind"> & { extraId?: string; version?: number }) {
      return (await tx.extraDraft.create({ data: { ...data, gameId }, select: { id: true } })).id;
    },
    /** Whatever was changed is not finished until it is sent again, so staff can't accept it meanwhile. */
    async saveDraft(id: string, data: Partial<ExtraAnswers>) {
      await tx.extraDraft.update({ where: { id }, data: { ...data, state: "draft" } });
    },
    /** Now it waits for staff, under a number of its own, so an answer is about these very words. */
    /** Someone sends one, so they said yes to it. */
    saidYes: (game: MakerGame, subjectId: string) => noteYes(tx, game, game.hand, subjectId),
    async sendDraft(id: string, sentAt: Date) {
      await tx.extraDraft.update({ where: { id }, data: { state: "waiting", version: { increment: 1 }, sentAt } });
    },
    async dropDraft(id: string) {
      await tx.extraDraft.delete({ where: { id } });
    },
    /** Puts words, a price or a last day back that a person had let in before. Its number goes up, so a page still open on the others can't sell by them. */
    async putBack(id: string, data: Partial<ExtraAnswers>) {
      await tx.gameExtra.update({ where: { id }, data: { ...data, version: { increment: 1 } } });
    },
    async setOff(id: string, offAt: Date | null) {
      await tx.gameExtra.update({ where: { id }, data: { offAt } });
    },
    /**
     * Whether nothing names a picture any more, so its file can go. A file in a child-safety case is never touched, but for one that the
     * Owner said isn't harm: that goes like any other.
     */
    async pictureIsFree(key: string) {
      if (await tx.childSafetyCase.count({ where: { notHarmAt: null, OR: [{ key }, { lockedKey: key }] } }))
        return false;
      const media = { some: { key } },
        extras = { some: { pictureKey: key } };
      return !(await tx.game.count({
        where: {
          id: gameId,
          OR: [
            { bannerKey: key },
            { heldBannerKey: key },
            { pictures: media },
            { heldPictures: media },
            { extras },
            { extraDrafts: extras },
            { updates: { some: { OR: [{ pictureKey: key }, { heldPictureKey: key }] } } },
          ],
        },
      }));
    },
  };
}
export type ExtraStore = ReturnType<typeof extraStore>;

/**
 * Runs one change to a maker's extras with their game's row held, so the codes, the count and the rows it looks at can't move
 * meanwhile. Only the game's own maker gets here. Ruken's own games sell nothing, so nobody makes an extra for one.
 */
export async function changingExtras<T>(
  owner: MakerGame,
  at: Date,
  work: (extras: ExtraStore, games: GameStore) => Promise<T>,
  undoesId?: number,
): Promise<T> {
  if (owner.makerUserId === "ruken-custodian") throw new GameError(w.missing, 404);
  return gamesRepository(undefined, undefined, owner.hand).locked(owner.slug, owner.makerUserId, async (games, tx) => {
    const { id, state } = await tx.game.findUniqueOrThrow({
      where: { slug: owner.slug },
      select: { id: true, state: true },
    });
    if (id !== owner.id) throw new GameError(w.missing, 404);
    if (state === "taken_down") throw new GameError(w.locked);
    const was = keepsHistory() ? thingsIn(await extrasIn(tx, id)) : [],
      done = await work(extraStore(tx, id), games);
    if (undoesId) await games.undid(undoesId, at);
    if (keepsHistory())
      await noteThings(tx, owner, owner.hand, "extra", was, thingsIn(await extrasIn(tx, id)), at, undoesId);
    return done;
  });
}

/**
 * Puts a draft that a person at Ruken accepted in the store, and deletes it. Whoever calls holds its game and has checked it. A new
 * extra keeps the draft's id, so its address stays. A changed one stays where it is, also when its maker took it out of the store.
 * It refuses a season that is over, and a change whose version isn't higher than the one that is out: a page still open on the old
 * price buys by that number. Answers the picture nothing shows any more, whose file can go once this is saved.
 */
export async function acceptExtra(tx: Prisma.TransactionClient, id: string, acceptedAt: Date): Promise<string | null> {
  const { gameId, extraId, code, kind, name, says, priceCents, pictureKey, lastDay, version } =
    await tx.extraDraft.findUniqueOrThrow({ where: { id } });
  if (code === null || name === null || says === null || priceCents === null)
    throw new Error("An extra that was sent is whole");
  if (lastDay && lastDay.toISOString().slice(0, 10) < chicagoDayOf(+acceptedAt))
    throw new GameError(pickSellingWords(asked()).check.over);
  const data = { kind, name, says, priceCents, pictureKey, lastDay, version, acceptedAt },
    where = { gameId };
  await tx.extraDraft.delete({ where: { id } });
  await noteOut(tx, gameId, acceptedAt, extraId ?? id);
  if (!extraId) {
    const {
      _max: { position },
    } = await tx.gameExtra.aggregate({ where, _max: { position: true } });
    await tx.gameExtra.create({ data: { ...data, id, gameId, code, position: (position ?? -1) + 1 } });
    return null;
  }
  const { pictureKey: old, version: out } = await tx.gameExtra.findUniqueOrThrow({
    where: { id: extraId },
    select: { pictureKey: true, version: true },
  });
  if (version <= out) throw new Error("A change to an extra has a higher version than the one that is out");
  await tx.gameExtra.update({ where: { id: extraId }, data });
  return old && old !== pictureKey && (await extraStore(tx, gameId).pictureIsFree(old)) ? old : null;
}

/**
 * Who may load an extra's picture. An accepted one is public, also after its maker took it out, because buyers keep it. One that
 * waits, and any of a game Ruken took down, is for its maker, and for a staff session whose job looks at games (`staff`).
 */
export async function extraPicture(
  key: string,
  viewer: Viewer | null,
  staff = false,
): Promise<"public" | "private" | null> {
  const game = { publicId: key.split("/")[1] };
  if (await prisma().gameExtra.count({ where: { pictureKey: key, game: { ...game, state: { not: "taken_down" } } } }))
    return "public";
  if (!viewer && !staff) return null;
  const where = {
    pictureKey: key,
    game: { ...game, ...(staff ? {} : { makerUserId: { in: ownsAs(viewer!) } }) },
  };
  return (await prisma().extraDraft.count({ where })) || (await prisma().gameExtra.count({ where })) ? "private" : null;
}
