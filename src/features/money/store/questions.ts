import { chicagoDayOf, systemClock, type Clock } from "../../../lib/clock.ts";
import { prisma } from "../../../lib/server/db.ts";
import type { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import { createRateLimiter } from "../../../lib/server/rate-limit.ts";
import { creatorFields, earnedLines, readCreator } from "./creator-earned.ts";
import { startOf } from "../calendar.ts";
import { reasonHeld } from "../holds.ts";
import type { StatementDocument } from "../month.ts";
import { askable, asksUntil, heldId, personKey, QUESTIONS_A_DAY, type AskedLine, type WaitingQuestion } from "../questions.ts";
import { namesOf } from "./shares.ts";
import { linesOf, readableBy, readEach, readStatement, StatementChanged, type Changed } from "./statements.ts";

type Tx = Prisma.TransactionClient;

export const takeCreatorQuestion = (userId: string, clock: Clock = systemClock) =>
  createRateLimiter(prisma(), clock).hit("api:money:creator-questions:" + userId, { max: 20, windowMs: 60 * 60_000 });

async function usedToday(tx: Tx, userId: string, today: string) {
  const where = { userId, askedAt: { gte: startOf(today) } };
  return await tx.statementQuestion.count({ where }) + await tx.creatorQuestion.count({ where }) >= QUESTIONS_A_DAY;
}

export function askCreator(userId: string, statementId: string, lineKey: string, says: string, clock: Clock = systemClock) {
  return prisma().$transaction(async (tx): Promise<AskedLine | null> => {
    const [there] = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM "User" WHERE id = ${userId} AND status = 'active' FOR NO KEY UPDATE`;
    const row = there && await tx.creatorStatement.findFirst({ where: { id: statementId, creatorUserId: userId, ledgerPeriod: { state: "final" } },
      select: { ...creatorFields, ledgerPeriod: { select: { finalAt: true } } } });
    if (!row?.ledgerPeriod.finalAt) return null;
    const doc = readCreator(row), id = heldId(lineKey);
    if (id === null ? !doc.lines.some(line => line.key === lineKey) :
      !await tx.moneyHold.count({ where: { id, studioUserId: userId, period: row.period, state: "held", creator: { isNot: null } } })) return null;
    const waits = await tx.creatorQuestion.findFirst({ where: { statementId, lineKey, userId, answeredAt: null }, select: { says: true } });
    if (waits) return waits.says === says ? "sent" : "asked";
    const now = new Date(clock.epochMs()), today = chicagoDayOf(+now);
    if (today > asksUntil(chicagoDayOf(+row.ledgerPeriod.finalAt))) return "late";
    if (await usedToday(tx, userId, today)) return "many";
    await tx.creatorQuestion.create({ data: { statementId, lineKey, userId, says, askedAt: now } });
    return "sent";
  });
}

/**
 * Asks about one line of a statement, about someone's part of it, or about money of that month that is held and partly theirs. Null when there is no such line, or no such statement for this person.
 * The same words sent again are the same question. Once one is answered, they may ask about that line again.
 */
export const askAboutLine = (userId: string, { statement: statementId, line: lineKey, says }: { statement: string; line: string; says: string }, clock: Clock = systemClock): Promise<AskedLine | null> => prisma().$transaction(async tx => {
  // Two at once take turns here, so neither goes over the day's most. Someone who is being deleted leaves no question behind.
  const [there] = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM "User" WHERE id = ${userId} AND status = 'active' FOR NO KEY UPDATE`;
  const row = there && await tx.statement.findFirst({ where: { id: statementId, ...readableBy(userId) }, select: { makerUserId: true, period: true, document: true, totalsHash: true, ledgerPeriod: { select: { finalAt: true } } } });
  if (!row?.ledgerPeriod.finalAt) return null;
  const holdId = heldId(lineKey), hold = { state: "held" as const, creator: null, studioUserId: row.makerUserId, period: row.period };
  if (holdId === null ? !askable(readStatement(row)).includes(lineKey) : !await tx.moneyHoldPart.count({ where: { holdId, userId, cents: { gt: 0 }, hold } })) return null;
  const waits = await tx.statementQuestion.findFirst({ where: { statementId, lineKey, userId, answeredAt: null }, select: { says: true } });
  if (waits) return waits.says === says ? "sent" : "asked";
  const now = new Date(clock.epochMs()), today = chicagoDayOf(+now);
  if (today > asksUntil(chicagoDayOf(+row.ledgerPeriod.finalAt))) return "late";
  if (await usedToday(tx, userId, today)) return "many";
  await tx.statementQuestion.create({ data: { statementId, lineKey, userId, says, askedAt: now } });
  return "sent";
});

/** The most questions the staff's page shows at once. */
const MOST = 20;
const waiting = { answeredAt: null } as const;
/** How many questions wait for an answer. */
export const questionsToAnswer = async (pool = false) => await prisma().statementQuestion.count({ where: waiting })
  + (pool ? await prisma().creatorQuestion.count({ where: waiting }) : 0);

const whoseIs = (userId: string, { makerUserId, people }: StatementDocument) => [...new Set([userId, makerUserId, ...people.map(person => person.userId)])];

/** The questions that waited longest, each with the statement it is about. Those about the reader's own money come last, so they never fill the page while others wait. `missing` has the statements that aren't as they were written, and how many questions wait about them: only those aren't here. */
export async function moneyQuestions(reader: string, pool = false): Promise<{ rows: WaitingQuestion[]; missing: { statements: string[]; questions: number } }> {
  const own = { OR: [{ userId: reader }, { statement: readableBy(reader) }] } satisfies Prisma.StatementQuestionWhereInput;
  const oldest = (which: Prisma.StatementQuestionWhereInput, take: number) => prisma().statementQuestion.findMany({ where: { ...waiting, ...which }, orderBy: [{ askedAt: "asc" }, { id: "asc" }], take,
    select: { id: true, userId: true, lineKey: true, says: true, askedAt: true, statement: { select: { id: true, document: true, totalsHash: true } } } });
  const changed: Changed = new Map(), kept = () => ({ statementId: { notIn: [...changed.keys()] } });
  const page = async () => { const others = await oldest({ ...kept(), NOT: own }, MOST); return others.length < MOST ? [...others, ...await oldest({ ...kept(), ...own }, MOST - others.length)] : others; };
  let asked = await page(), found = readEach(asked.map(({ statement }) => statement), changed);
  // Questions about one that changed take no place of others, so the page is read again without them.
  for (let known = 0; changed.size > known;) {
    known = changed.size;
    asked = await page();
    found = readEach(asked.map(({ statement }) => statement), changed);
  }
  const missing = { statements: [...changed.keys()], questions: changed.size ? await prisma().statementQuestion.count({ where: { ...waiting, statementId: { in: [...changed.keys()] } } }) : 0 };
  const read = new Map(found.map(one => [one.id, one]));
  const told = await linesOf([...read.values()]), lines = new Map([...read.keys()].map((id, at) => [id, told[at]!]));
  const holds = await prisma().moneyHold.findMany({ where: { id: { in: asked.flatMap(({ lineKey }) => heldId(lineKey) ?? []) } }, select: { id: true, says: true, cents: true } });
  const names = await namesOf([...new Set(asked.flatMap(({ userId, statement }) => whoseIs(userId, read.get(statement.id)!)))]);
  const rows = asked.map(({ id, userId, lineKey: line, says, askedAt, statement }): WaitingQuestion => {
    const one = read.get(statement.id)!, { month, cents, makerUserId, people } = one, hold = holds.find(({ id }) => id === heldId(line));
    return {
      id, userId, name: names.get(userId) ?? null, line, says, askedAt, whose: whoseIs(userId, one), theirs: userId === makerUserId, held: hold ? { says: reasonHeld(hold.says), cents: hold.cents } : null,
      statement: { month, studio: names.get(makerUserId) ?? null, cents, lines: lines.get(statement.id)!, people: people.map(({ userId, percent, cents }, at) => ({ key: personKey(at), name: names.get(userId) ?? null, percent, cents })) },
    };
  });
  if (pool) {
    const db = prisma(), oldest = (own: boolean, take: number) => db.creatorQuestion.findMany({
      where: { ...waiting, userId: own ? reader : { not: reader } }, take, orderBy: [{ askedAt: "asc" }, { id: "asc" }],
      select: { id: true, userId: true, lineKey: true, says: true, askedAt: true, statement: { select: creatorFields } },
    });
    const others = await oldest(false, MOST);
    const questions = others.length === MOST ? others : [...others, ...await oldest(true, MOST - others.length)];
    const readable = questions.flatMap(q => {
      try { return [{ ...q, doc: readCreator(q.statement) }]; }
      catch (cause) {
        if (!(cause instanceof StatementChanged)) throw cause;
        if (!missing.statements.includes(q.statement.id)) missing.statements.push(q.statement.id);
        missing.questions++;
        return [];
      }
    });
    const [names, describe, holds] = await Promise.all([
      namesOf(readable.map(q => q.userId)), earnedLines(readable.map(q => q.doc)),
      db.moneyHold.findMany({ where: { id: { in: readable.flatMap(q => heldId(q.lineKey) ?? []) }, creator: { isNot: null } },
        select: { id: true, studioUserId: true, period: true, says: true, cents: true } }),
    ]);
    for (const { id, userId, lineKey: line, says, askedAt, doc } of readable) {
      const hold = holds.find(h => h.id === heldId(line) && h.studioUserId === userId && h.period === doc.month);
      rows.push({ id, userId, name: names.get(userId) ?? null, line, says, askedAt, whose: [userId], theirs: true,
        held: hold ? { says: reasonHeld(hold.says), cents: hold.cents } : null, earned: describe(doc),
        statement: { month: doc.month, studio: null, cents: doc.cents, lines: [], people: [] } });
    }
    rows.sort((a, b) => Number(a.whose.includes(reader)) - Number(b.whose.includes(reader)) || +a.askedAt - +b.askedAt || a.id.localeCompare(b.id));
  }
  return { rows: rows.slice(0, MOST), missing };
}

/** One question, held until its answer is kept, so it gets only one. */
export async function questionToAnswer(tx: Tx, id: string, pool = false): Promise<{ userId: string; answered: boolean; whose: string[]; creator?: true } | null> {
  await tx.$queryRaw`SELECT id FROM "StatementQuestion" WHERE id = ${id} FOR UPDATE`;
  const one = await tx.statementQuestion.findUnique({ where: { id }, select: { userId: true, answeredAt: true, statement: { select: { document: true, totalsHash: true } } } });
  if (!one && pool) {
    await tx.$queryRaw`SELECT id FROM "CreatorQuestion" WHERE id = ${id} FOR UPDATE`;
    const q = await tx.creatorQuestion.findUnique({ where: { id }, select: { userId: true, answeredAt: true, statement: { select: creatorFields } } });
    if (!q || readCreator(q.statement).creatorUserId !== q.userId) return null;
    return { creator: true, userId: q.userId, answered: !!q.answeredAt, whose: [q.userId] };
  }
  return one && { userId: one.userId, answered: one.answeredAt !== null, whose: whoseIs(one.userId, readStatement(one.statement)) };
}
export const keepAnswer = (tx: Tx, id: string, answer: string, answeredById: string, answeredAt: Date, creator = false) => creator
  ? tx.creatorQuestion.update({ where: { id }, data: { answer, answeredById, answeredAt } })
  : tx.statementQuestion.update({ where: { id }, data: { answer, answeredById, answeredAt } });
