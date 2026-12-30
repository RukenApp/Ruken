import { chicagoDayOf, systemClock, type Clock } from "../../../lib/clock.ts";
import { prisma } from "../../../lib/server/db.ts";
import type { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import { isAdultOn } from "../../accounts/accounts.ts";
import { finalFrom, monthOf, toMonth, type Month } from "../calendar.ts";
import type { CreatorStatementDocument } from "../creators.ts";
import { reasonHeld } from "../holds.ts";
import { heldKey, type EarnedLine, type EarnedMonth, type EarnedPage } from "../questions.ts";
import { waitsByMonth } from "./creator-lines.ts";
import { broughtSoFar } from "./creators.ts";
import { hashOf } from "./ledger.ts";
import { makes, namesOf } from "./shares.ts";
import { asRead, nextPay, paidWithin, StatementChanged, statementPayouts, stillAsks } from "./statements.ts";

export const creatorFields = { id: true, creatorUserId: true, period: true, document: true, totalsHash: true } as const;
export function readCreator(row: Prisma.CreatorStatementGetPayload<{ select: typeof creatorFields }>) {
  const doc = row.document as unknown as CreatorStatementDocument;
  if (hashOf(row.document) !== row.totalsHash || doc.creatorUserId !== row.creatorUserId || doc.month !== row.period)
    throw new StatementChanged(row.id);
  return doc;
}

/** Only game lines get names. Never pass the stored document to a page. */
export async function earnedLines(docs: CreatorStatementDocument[]) {
  const lines = docs.flatMap(doc => doc.lines);
  const [games, studios] = await Promise.all([
    prisma().game.findMany({
      where: { id: { in: lines.flatMap(line => line.gameId ?? []) } },
      select: { id: true, name: true },
    }),
    namesOf(lines.flatMap(line => line.studioUserId ?? [])),
  ]);
  const names = new Map(games.map(game => [game.id, game.name]));
  return (doc: CreatorStatementDocument) =>
    doc.lines.map(({ key, cents, players, gameId, studioUserId }): EarnedLine => {
      const line = { key, cents, players: players === "few" || players < 10 ? ("few" as const) : players };
      if (key === "players-back" || key === "players-again") return { ...line, source: key };
      const game = gameId && names.get(gameId),
        studio = studioUserId && studios.get(studioUserId);
      return {
        ...line,
        source: key.startsWith("clips:") ? "clips" : "streams",
        ...(game && { game }),
        ...(studio && { studio }),
      };
    });
}

async function holdsOf(userId: string, period?: Month) {
  return prisma().moneyHold.findMany({
    where: { studioUserId: userId, creator: { isNot: null }, ...(period && { period }) },
    orderBy: { at: "asc" },
    select: { id: true, period: true, cents: true, says: true, state: true, at: true, endedAt: true },
  });
}
type CreatorHolds = Awaited<ReturnType<typeof holdsOf>>;
function stillHeld(rows: CreatorHolds) {
  return rows
    .filter(row => row.state === "held")
    .map(row => ({ key: heldKey(row.id), month: toMonth(row.period), cents: row.cents, reason: reasonHeld(row.says) }));
}

const final = (creatorUserId: string) => ({ creatorUserId, ledgerPeriod: { state: "final" as const } });
const paidOn = (
  doc: CreatorStatementDocument,
  payouts: Awaited<ReturnType<typeof statementPayouts>>,
  holds: CreatorHolds,
  { waits, ends }: Awaited<ReturnType<typeof waitsByMonth>>,
) => {
  if (doc.cents <= 0 || waits.has(doc.month)) return null;
  const end = ends.get(doc.month),
    eligible = end ? payouts.filter(one => one.createdAt >= end) : payouts;
  let paid = paidWithin(eligible, doc.month)?.paidAt;
  if (!paid) return null;
  for (const hold of holds) {
    if (hold.period !== doc.month) continue;
    if (hold.state !== "paid") return null;
    const arrived = paidWithin(eligible, doc.month, hold)?.paidAt;
    if (!arrived) return null;
    if (arrived > paid) paid = arrived;
  }
  return chicagoDayOf(+paid);
};
const waiting = (id: string, clock: Clock) => waitsByMonth(prisma(), id, new Date(clock.epochMs()));

export async function earnedBy(userId: string, on: boolean, clock: Clock = systemClock): Promise<EarnedPage> {
  const db = prisma(),
    now = clock.epochMs(),
    month = monthOf(now);
  const [user, players, rows, payouts, held, coming, timing] = await Promise.all([
    db.user.findUniqueOrThrow({
      where: { id: userId },
      select: { adultOn: true, games: { where: makes.some, take: 1, select: { id: true } } },
    }),
    broughtSoFar(db, month, userId),
    db.creatorStatement.findMany({ where: final(userId), orderBy: { period: "desc" }, select: creatorFields }),
    on ? statementPayouts(userId) : [],
    holdsOf(userId),
    on ? nextPay(userId, clock) : null,
    waiting(userId, clock),
  ]);
  const arrived = payouts.filter(
    p =>
      p.state === "paid" && p.paidAt && +p.paidAt <= now && chicagoDayOf(+p.paidAt).slice(0, 4) === month.slice(0, 4),
  );
  const docs = rows.map(readCreator),
    shared = !!user.games.length || !!(await db.splitShare.count({ where: { userId } }));
  return {
    month,
    final: finalFrom(month),
    players,
    under18: !isAdultOn(user.adultOn, clock),
    shared,
    held: stillHeld(held),
    waits: [...timing.waits.values()].reduce((all, cents) => all + Number(cents), 0),
    paid: arrived.reduce((n, p) => n + (p.sentCents ?? p.cents), 0),
    payments: arrived.length,
    coming: coming && { on: coming.on, cents: coming.cents },
    latest: docs[0] ? (await earnedLines([docs[0]]))(docs[0]) : [],
    months: docs.map(doc => ({ month: doc.month, cents: doc.cents, paid: paidOn(doc, payouts, held, timing) })),
  };
}

export async function earnedMonth(
  userId: string,
  period: Month,
  on: boolean,
  clock: Clock = systemClock,
): Promise<EarnedMonth | null> {
  const row = await prisma().creatorStatement.findFirst({
    where: { ...final(userId), period },
    select: {
      ...creatorFields,
      ledgerPeriod: { select: { finalAt: true } },
      questions: {
        where: { userId },
        orderBy: { askedAt: "asc" },
        select: { lineKey: true, says: true, answer: true, answeredAt: true },
      },
    },
  });
  const at = row?.ledgerPeriod.finalAt;
  if (!row || !at) return null;
  const doc = readCreator(row);
  const [lines, holds, payouts, timing] = await Promise.all([
    earnedLines([doc]),
    holdsOf(userId, period),
    on ? statementPayouts(userId) : [],
    waiting(userId, clock),
  ]);
  return {
    id: row.id,
    month: period,
    finalOn: chicagoDayOf(+at),
    paid: paidOn(doc, payouts, holds, timing),
    cents: doc.cents,
    lines: lines(doc),
    holds: stillHeld(holds),
    mayAsk: stillAsks(at, clock),
    questions: row.questions.map(asRead),
  };
}
