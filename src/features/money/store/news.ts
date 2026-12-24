import { systemClock, type Clock } from "../../../lib/clock.ts";
import { prisma } from "../../../lib/server/db.ts";
import { paidNext, toMonth } from "../calendar.ts";
import { newsSince, type AskedAbout, type MoneyNews } from "../news.ts";
import { payState } from "../pay-state.ts";
import { heldId, personKey } from "../questions.ts";
import { payeesOf } from "./payday.ts";
import { namesOf, sharedWith } from "./shares.ts";
import { linesOf, readableBy, readStatement } from "./statements.ts";

// What the Studio inbox tells someone about money. Each row is read from the thing itself, so nothing is written for it, no row can be
// lost or come twice, and one that isn't true any more is gone. Everything but a statement and an ask is the reader's own: nobody
// hears why someone else's pay waits.

const HELD = { held: "held", paid: "held-paid", fake: "held-fake" } as const;
type News<T = MoneyNews> = T extends unknown ? Omit<T, "fresh"> : never;

/** The asks for shares they haven't answered, and the shares everyone said yes to. A split that a later one took the place of before it began isn't told. */
async function shareNews(userId: string, since: Date, clock: Clock): Promise<News[]> {
  const db = prisma(), waiting = (await sharedWith(userId, clock)).asks.filter(({ answer }) => answer === null);
  const asked = new Map((await db.shareAsk.findMany({ where: { id: { in: waiting.map(({ id }) => id) } }, select: { id: true, askedAt: true } })).map(({ id, askedAt }) => [id, askedAt]));
  const splits = await db.splitVersion.findMany({ where: { at: { gte: since }, ask: { parts: { some: { userId } } } }, select: { askId: true, studioUserId: true, fromPeriod: true, at: true, ask: { select: { _count: { select: { parts: true } } } } } });
  // A maker who has nobody to ask agrees with nobody.
  const stand = splits.filter(one => one.ask._count.parts > 1 && !splits.some(other => other.studioUserId === one.studioUserId && other.at > one.at && other.fromPeriod <= one.fromPeriod));
  const names = await namesOf(stand.map(({ studioUserId }) => studioUserId));
  return [
    ...waiting.map(({ id, asker }): News => ({ kind: "shares", id, at: asked.get(id)!, ask: id, name: asker })),
    ...stand.map(({ askId, studioUserId, fromPeriod, at }): News => ({ kind: "agreed", id: askId, at, ask: askId, studio: names.get(studioUserId) ?? null, from: toMonth(fromPeriod) })),
  ];
}

async function statementNews(userId: string, since: Date): Promise<News[]> {
  const rows = await prisma().statement.findMany({ where: { ...readableBy(userId), ledgerPeriod: { finalAt: { gte: since } } }, select: { id: true, document: true, totalsHash: true, ledgerPeriod: { select: { finalAt: true } } } });
  const read = rows.map(row => ({ id: row.id, at: row.ledgerPeriod.finalAt!, ...readStatement(row) })), names = await namesOf(read.map(({ makerUserId }) => makerUserId));
  return read.map(({ id, at, month, makerUserId, cents }) => ({ kind: "final", id, at, statement: id, month, studio: names.get(makerUserId) ?? null, cents }));
}

/** What went to them, what stops their next pay and they can put right, where their money goes, and what of it is held. */
async function ownNews(userId: string, since: Date, clock: Clock): Promise<News[]> {
  const db = prisma(), one = (await payeesOf([userId], clock)).get(userId);
  const payouts = await db.payout.findMany({ where: { userId, run: { kind: "makers" }, state: { in: ["sent", "paid"] }, OR: [{ sentAt: { gte: since } }, { sentAt: null, paidAt: { gte: since } }] },
    select: { id: true, cents: true, sentCents: true, wayId: true, sentAt: true, paidAt: true, createdAt: true } });
  const ways = await db.payoutWay.findMany({ where: { userId, OR: [{ addedAt: { gte: since } }, { id: { in: payouts.map(({ wayId }) => wayId) } }] }, select: { id: true, kind: true, last4: true, addedAt: true } });
  const parts = await db.moneyHoldPart.findMany({ where: { userId, cents: { gt: 0 }, hold: { OR: [{ state: "held", at: { gte: since } }, { endedAt: { gte: since } }] } }, select: { cents: true, hold: { select: { id: true, state: true, at: true, endedAt: true } } } });
  const end = (id: string) => { const way = ways.find(way => way.id === id); return way ? { kind: way.kind, last4: way.last4 } : null; };

  const stands = one && payState(one, paidNext(clock.epochMs())), [newest] = one?.ways ?? [], stops: News[] = [];
  if (stands === "bank-no") stops.push({ kind: "no", id: newest!.id, at: newest!.refusedAt!, cents: Number(one!.owedCents), way: newest!.kind });
  if (stands === "confirm") stops.push({ kind: "confirm", id: newest!.id, at: newest!.confirmAskedAt! });
  if (stands === "tax" && one!.tax === "fix") {
    const { taxAt } = await db.payoutPerson.findUniqueOrThrow({ where: { userId }, select: { taxAt: true } });
    if (taxAt) stops.push({ kind: "tax", id: userId, at: taxAt });
  }
  return [
    ...stops,
    ...payouts.map(({ id, cents, sentCents, wayId, sentAt, paidAt }): News => ({ kind: "paid", id, at: (sentAt ?? paidAt)!, cents: sentCents ?? cents, way: end(wayId) })),
    ...ways.filter(({ addedAt }) => addedAt >= since).map(({ id, addedAt }): News => ({ kind: "changed", id, at: addedAt, now: id === newest?.id ? end(id) : null })),
    // Once a later pay went, what was let go went with it.
    ...parts.filter(({ hold }) => hold.state !== "paid" || !payouts.some(({ createdAt }) => createdAt >= hold.endedAt!))
      .map(({ cents, hold: { id, state, at, endedAt } }): News => ({ kind: HELD[state], id, at: endedAt ?? at, cents })),
  ];
}

async function answerNews(userId: string, since: Date): Promise<News[]> {
  const rows = await prisma().statementQuestion.findMany({ where: { userId, answeredAt: { gte: since } }, select: { id: true, lineKey: true, answeredAt: true, statement: { select: { id: true, document: true, totalsHash: true } } } });
  const read = new Map(rows.map(({ statement }) => [statement.id, readStatement(statement)]));
  const lines = new Map(await Promise.all([...read].map(async ([id, one]) => [id, await linesOf(one)] as const)));
  const names = await namesOf([...read.values()].flatMap(({ people }) => people.map(({ userId }) => userId)));
  return rows.flatMap(({ id, lineKey, answeredAt, statement }): News[] => {
    const { month, people } = read.get(statement.id)!, part = people.find((_, at) => personKey(at) === lineKey), line = lines.get(statement.id)!.find(({ key }) => key === lineKey);
    const about: AskedAbout | null = heldId(lineKey) !== null ? "held" : part ? { name: names.get(part.userId) ?? null, percent: part.percent } : line ? { line } : null;
    return about ? [{ kind: "answer", id, at: answeredAt!, statement: statement.id, month, about }] : [];
  });
}

/**
 * Everything about money the Studio inbox tells someone, the newest first. While nobody can be paid only shares are told: `on` is `moneyOn(root)`.
 * It is news for 90 days, but what waits for them stays until they did it.
 */
export async function moneyNews(userId: string, on: boolean, clock: Clock = systemClock): Promise<MoneyNews[]> {
  const now = clock.epochMs(), since = newsSince(now);
  const [seen, news] = await Promise.all([
    prisma().inboxState.findUnique({ where: { userId }, select: { studioSeenAt: true } }),
    Promise.all([shareNews(userId, since, clock), ...on ? [statementNews(userId, since), ownNews(userId, since, clock), answerNews(userId, since)] : []]),
  ]);
  return news.flat().filter(({ at }) => +at <= now).map((one): MoneyNews => ({ ...one, fresh: !seen || one.at > seen.studioSeenAt })).sort((a, b) => +b.at - +a.at);
}
