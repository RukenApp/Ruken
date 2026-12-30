import { systemClock } from "../../lib/clock.ts";
import { prisma } from "../../lib/server/db.ts";
import { Prisma } from "../../lib/server/generated/prisma/client.ts";
import { createRateLimiter } from "../../lib/server/rate-limit.ts";
import type { PlayGame } from "../play/play.ts";
import type { Extra } from "./rows.ts";

type Tx = Prisma.TransactionClient;
/** Whether Ruken has buying turned off now. With a transaction, it is read in there. */
export type Paused = (tx?: Tx) => Promise<boolean>;

/** A game with every extra a person at Ruken accepted for it. `owned`, `paying` and `pressedAt` are about the one person asking. */
export interface Shelf extends PlayGame {
  /** Ruken has this game's store turned off. */
  storeOff: boolean;
  extras: Extra[];
}

/** One query, because the game page waits for it. It reads what was accepted, and no maker's draft. */
export const shelfOf = (slug: string, userId: string | null) => shelf(prisma(), Prisma.sql`g.slug = ${slug}`, userId);
/** The same, of the game this extra is in. */
export const shelfWith = (tx: Tx, extraId: string, userId: string) =>
  shelf(tx, Prisma.sql`g.id = (SELECT "gameId" FROM "GameExtra" WHERE id = ${extraId})`, userId);

async function shelf(db: Tx, which: Prisma.Sql, userId: string | null): Promise<Shelf | null> {
  const [found] = await db.$queryRaw<Shelf[]>(Prisma.sql`
    SELECT g.id, g."publicId", g.state::text AS state, g."releasedAt", g."livePullId", g."connectHosts",
      g."ageRating"::text AS "ageRating", g."freeToPlay", g."makerUserId",
      EXISTS (SELECT 1 FROM "GameStoreOff" o WHERE o."gameId" = g.id) AS "storeOff",
      coalesce((SELECT json_agg(json_build_object('id', e.id, 'code', e.code, 'kind', e.kind, 'name', e.name, 'says', e.says,
          'priceCents', e."priceCents", 'pictureKey', e."pictureKey", 'version', e.version, 'lastDay', e."lastDay", 'offAt', e."offAt",
          'owned', EXISTS (SELECT 1 FROM "ExtraPurchase" p WHERE p."extraId" = e.id AND p."userId" = ${userId}),
          'paying', (SELECT json_build_object('version', c."extraVersion", 'priceCents', c."priceCents") FROM "ExtraCheckout" c
            WHERE c."extraId" = e.id AND c."userId" = ${userId} AND c.state = 'paying'),
          'pressedAt', (SELECT c."openedAt" FROM "ExtraCheckout" c
            WHERE c."extraId" = e.id AND c."userId" = ${userId} AND c.state = 'open' AND c."extraVersion" = e.version))
          ORDER BY e.position, e.id)
        FROM "GameExtra" e WHERE e."gameId" = g.id), '[]') AS extras
    FROM "Game" g WHERE ${which}`);
  return found ?? null;
}

/** Whether Ruken has this game's store turned off. Its maker is told in their Store room. */
export const storeIsOff = async (gameId: string) => (await prisma().gameStoreOff.count({ where: { gameId } })) > 0;

/** The codes of this game's extras that a person owns, whether or not anyone can buy right now. */
export async function ownedCodes(userId: string, gameId: string): Promise<string[]> {
  const rows = await prisma().gameExtra.findMany({
    where: { gameId, extraPurchases: { some: { userId } } },
    orderBy: [{ position: "asc" }, { id: "asc" }],
    select: { code: true },
  });
  return rows.map(row => row.code);
}

/** Everything a person ever bought, newest first, whatever became of the extra, its game or its maker. */
export async function ownedExtras(userId: string, db: Tx = prisma()) {
  const bought = await db.extraPurchase.findMany({
    where: { userId },
    orderBy: [{ boughtAt: "desc" }, { id: "desc" }],
    select: { gameId: true, boughtAt: true, extraId: true },
  });
  // Prisma asks for a relation of no rows too, and most people who open their You page own nothing.
  const extras = bought.length
    ? await db.gameExtra.findMany({
        where: { id: { in: bought.map(({ extraId }) => extraId) } },
        select: { id: true, name: true, kind: true },
      })
    : [];
  const byId = new Map(extras.map(extra => [extra.id, extra]));
  return bought.map(({ extraId, ...row }) => ({ ...row, ...byId.get(extraId)! }));
}

// Buying (spec slice 9, section 3.4). A checkout moves only while its buyer's `User` row is held, and a kept payment event is
// held before that row, never after. Nothing here calls the provider, and no transaction may be open while it is asked.

export const buyLimiter = () => createRateLimiter(prisma(), systemClock);
export const inOneGo = <T>(work: (tx: Tx) => Promise<T>) => prisma().$transaction(work);

/** Holds someone who may start a payment. False for anyone else, such as a person who has asked to leave. */
export async function holdBuyer(tx: Tx, userId: string) {
  return (
    (await tx.$queryRaw<unknown[]>`SELECT id FROM "User" WHERE id = ${userId} AND status = 'active' FOR UPDATE`)
      .length > 0
  );
}

/**
 * Holds someone whose payment was answered, whatever their status, or a leaver's late payment would be lost. Two answers for one
 * person take turns, but another sale may still name them as its maker, so two makers can buy from each other at once.
 */
export async function holdPayer(tx: Tx, userId: string) {
  const [payer] = await tx.$queryRaw<
    { status: string }[]
  >`SELECT status::text AS status FROM "User" WHERE id = ${userId} FOR NO KEY UPDATE`;
  return payer?.status;
}

export const owns = async (tx: Tx, userId: string, extraId: string) =>
  (await tx.extraPurchase.count({ where: { userId, extraId } })) > 0;

/** The one purchase this person has started of this extra. The database allows no second. */
export const startedCheckout = (tx: Tx, userId: string, extraId: string) =>
  tx.extraCheckout.findFirst({ where: { userId, extraId, state: { in: ["open", "paying"] } } });
/** Pay was pressed again for a purchase that was started before. `openedAt` is the last press, so the store knows how fresh it is. */
export const pressAgain = (tx: Tx, id: string, openedAt: Date) =>
  tx.extraCheckout.update({ where: { id }, data: { openedAt } });
export const checkoutOf = (tx: Tx, id: string) => tx.extraCheckout.findUnique({ where: { id } });
export const checkoutOfSession = (tx: Tx, providerSessionId: string) =>
  tx.extraCheckout.findUnique({ where: { providerSessionId }, include: { extra: { select: { gameId: true } } } });

export const openCheckout = (
  tx: Tx,
  { id, version, priceCents }: Pick<Extra, "id" | "version" | "priceCents">,
  userId: string,
  provider: string,
  openedAt: Date,
) => tx.extraCheckout.create({ data: { userId, extraId: id, extraVersion: version, priceCents, provider, openedAt } });
/** Only one that nothing is being taken for can be closed. */
export const closeCheckout = (tx: Tx, id: string) =>
  tx.extraCheckout.updateMany({ where: { id, state: "open" }, data: { state: "closed" } });
/** Two tabs get the same session for one checkout, so the first to save it is right for both. */
export const saveSession = (id: string, providerSessionId: string) =>
  prisma().extraCheckout.updateMany({ where: { id, providerSessionId: null }, data: { providerSessionId } });
export const startCheckout = (tx: Tx, id: string) =>
  tx.extraCheckout.update({ where: { id, state: "open" }, data: { state: "paying" } });

/** The provider took nothing, so the next try has a new key. Two tabs that saw one refusal count it once. */
export const reopenCheckout = (tx: Tx, id: string, attempt: number) =>
  tx.extraCheckout.updateMany({
    where: { id, attempt, state: "paying" },
    data: { state: "open", attempt: attempt + 1 },
  });
/** The same for a buyer whose account is gone. The purge has run, and nothing else would delete it. */
export const dropCheckout = (tx: Tx, id: string, attempt: number) =>
  tx.extraCheckout.deleteMany({ where: { id, attempt, state: "paying" } });

/** A sale that already took this payment, or that already gave this person this extra. */
export const saleBefore = (
  tx: Tx,
  { userId, extraId }: { userId: string; extraId: string },
  providerPaymentId: string,
) =>
  tx.extraPurchase.findFirst({
    where: { OR: [{ providerPaymentId }, { userId, extraId }] },
    select: { checkoutId: true, providerPaymentId: true },
  });

/**
 * Who makes the game now, with the game held. It comes before the sale, whose own keys would take the maker's account first and
 * the game after it. A purge of that maker takes them the other way round.
 */
export async function holdMaker(tx: Tx, gameId: string) {
  const [game] = await tx.$queryRaw<
    { makerUserId: string }[]
  >`SELECT "makerUserId" FROM "Game" WHERE id = ${gameId} FOR KEY SHARE`;
  if (!game) throw new Error("A sold game is gone");
  return game.makerUserId;
}

/** The one place a person comes to own an extra. Only `settle` calls it, with a payment that landed. */
export async function addSale(
  tx: Tx,
  checkout: NonNullable<Awaited<ReturnType<typeof checkoutOfSession>>>,
  makerUserId: string,
  providerPaymentId: string,
  at: Date,
) {
  const {
    id,
    userId,
    extraId,
    priceCents,
    provider,
    extra: { gameId },
  } = checkout;
  await tx.extraPurchase.create({
    data: {
      userId,
      extraId,
      gameId,
      makerUserId,
      checkoutId: id,
      provider,
      providerPaymentId,
      priceCents,
      boughtAt: at,
    },
  });
  await tx.extraCheckout.update({ where: { id }, data: { state: "paid", paidAt: at } });
}
