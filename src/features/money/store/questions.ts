import { chicagoDayOf, systemClock, type Clock } from "../../../lib/clock.ts";
import { prisma } from "../../../lib/server/db.ts";
import type { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import { startOf } from "../calendar.ts";
import { reasonHeld } from "../holds.ts";
import type { StatementDocument } from "../month.ts";
import { askable, asksUntil, heldId, personKey, QUESTIONS_A_DAY, type AskedLine, type WaitingQuestion } from "../questions.ts";
import { namesOf } from "./shares.ts";
import { linesOf, readableBy, readStatement } from "./statements.ts";

type Tx = Prisma.TransactionClient;

/**
 * Asks about one line of a statement, about someone's part of it, or about money of that month that is held and partly theirs. Null when there is no such line, or no such statement for this person.
 * The same words sent again are the same question. Once one is answered, they may ask about that line again.
 */
export const askAboutLine = (userId: string, { statement: statementId, line: lineKey, says }: { statement: string; line: string; says: string }, clock: Clock = systemClock): Promise<AskedLine | null> => prisma().$transaction(async tx => {
  // Two at once take turns here, so neither goes over the day's most. Someone who is being deleted leaves no question behind.
  const [there] = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM "User" WHERE id = ${userId} AND status = 'active' FOR NO KEY UPDATE`;
  const row = there && await tx.statement.findFirst({ where: { id: statementId, ...readableBy(userId) }, select: { makerUserId: true, period: true, document: true, totalsHash: true, ledgerPeriod: { select: { finalAt: true } } } });
  if (!row?.ledgerPeriod.finalAt) return null;
  const holdId = heldId(lineKey), hold = { state: "held" as const, studioUserId: row.makerUserId, period: row.period };
  if (holdId === null ? !askable(readStatement(row)).includes(lineKey) : !await tx.moneyHoldPart.count({ where: { holdId, userId, cents: { gt: 0 }, hold } })) return null;
  const waits = await tx.statementQuestion.findFirst({ where: { statementId, lineKey, userId, answeredAt: null }, select: { says: true } });
  if (waits) return waits.says === says ? "sent" : "asked";
  const now = new Date(clock.epochMs()), today = chicagoDayOf(+now);
  if (today > asksUntil(chicagoDayOf(+row.ledgerPeriod.finalAt))) return "late";
  if (await tx.statementQuestion.count({ where: { userId, askedAt: { gte: startOf(today) } } }) >= QUESTIONS_A_DAY) return "many";
  await tx.statementQuestion.create({ data: { statementId, lineKey, userId, says, askedAt: now } });
  return "sent";
});

/** The most questions the staff's page shows at once. */
const MOST = 20;
const waiting = { answeredAt: null } as const;
/** How many questions wait for an answer. */
export const questionsToAnswer = () => prisma().statementQuestion.count({ where: waiting });

const whoseIs = (userId: string, { makerUserId, people }: StatementDocument) => [...new Set([userId, makerUserId, ...people.map(person => person.userId)])];

/** The questions that waited longest, each with the statement it is about. Those about the reader's own money come last, so they never fill the page while others wait. */
export async function moneyQuestions(reader: string): Promise<WaitingQuestion[]> {
  const own = { OR: [{ userId: reader }, { statement: readableBy(reader) }] } satisfies Prisma.StatementQuestionWhereInput;
  const oldest = (which: Prisma.StatementQuestionWhereInput, take: number) => prisma().statementQuestion.findMany({ where: { ...waiting, ...which }, orderBy: [{ askedAt: "asc" }, { id: "asc" }], take,
    select: { id: true, userId: true, lineKey: true, says: true, askedAt: true, statement: { select: { id: true, document: true, totalsHash: true } } } });
  const others = await oldest({ NOT: own }, MOST), asked = others.length < MOST ? [...others, ...await oldest(own, MOST - others.length)] : others;
  const read = new Map(asked.map(({ statement }) => [statement.id, readStatement(statement)]));
  const told = await linesOf([...read.values()]), lines = new Map([...read.keys()].map((id, at) => [id, told[at]!]));
  const holds = await prisma().moneyHold.findMany({ where: { id: { in: asked.flatMap(({ lineKey }) => heldId(lineKey) ?? []) } }, select: { id: true, says: true, cents: true } });
  const names = await namesOf([...new Set(asked.flatMap(({ userId, statement }) => whoseIs(userId, read.get(statement.id)!)))]);
  return asked.map(({ id, userId, lineKey: line, says, askedAt, statement }) => {
    const one = read.get(statement.id)!, { month, cents, makerUserId, people } = one, hold = holds.find(({ id }) => id === heldId(line));
    return {
      id, userId, name: names.get(userId) ?? null, line, says, askedAt, whose: whoseIs(userId, one), theirs: userId === makerUserId, held: hold ? { says: reasonHeld(hold.says), cents: hold.cents } : null,
      statement: { month, studio: names.get(makerUserId) ?? null, cents, lines: lines.get(statement.id)!, people: people.map(({ userId, percent, cents }, at) => ({ key: personKey(at), name: names.get(userId) ?? null, percent, cents })) },
    };
  });
}

/** One question, held until its answer is kept, so it gets only one. */
export async function questionToAnswer(tx: Tx, id: string): Promise<{ userId: string; answered: boolean; whose: string[] } | null> {
  await tx.$queryRaw`SELECT id FROM "StatementQuestion" WHERE id = ${id} FOR UPDATE`;
  const one = await tx.statementQuestion.findUnique({ where: { id }, select: { userId: true, answeredAt: true, statement: { select: { document: true, totalsHash: true } } } });
  return one && { userId: one.userId, answered: one.answeredAt !== null, whose: whoseIs(one.userId, readStatement(one.statement)) };
}
export const keepAnswer = (tx: Tx, id: string, answer: string, answeredById: string, answeredAt: Date) => tx.statementQuestion.update({ where: { id }, data: { answer, answeredById, answeredAt } });
