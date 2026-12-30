import { systemClock, type Clock } from "../../../lib/clock.ts";
import { prisma } from "../../../lib/server/db.ts";
import { monthOf, toMonth } from "../calendar.ts";
import { newsSince, type AskedAbout, type MoneyNews, type MoneyTold } from "../news.ts";
import { wayState } from "../pay-state.ts";
import { heldId, personKey } from "../questions.ts";
import { creatorFields, readCreator } from "./creator-earned.ts";
import { payeesOf } from "./payday.ts";
import { namesOf, sharedWith } from "./shares.ts";
import {
  homeReads,
  linesOf,
  moneyRow,
  readEach,
  statementsFor,
  StatementChanged,
  type Changed,
  type HomeReads,
} from "./statements.ts";
import { checksOf, isYoung, waysOf } from "./ways.ts";

// What the Studio inbox tells someone about money. Each row is read from the thing itself, so nothing is written for it, no row can be
// lost or come twice, and one that isn't true any more is gone. Everything but a statement and an ask is the reader's own: nobody
// hears why someone else's pay waits. The Studio's home counts the same things without reading what they say.

const HELD = { held: "held", paid: "held-paid", fake: "held-fake" } as const;
type News<T = MoneyNews> = T extends unknown ? Omit<T, "fresh"> : never;
/** When something happened, to be told: in the last 90 days, and for the home after they last looked. */
type Within = { gte: Date; lte: Date; gt?: Date };
const isWithin = (at: Date | null, { gte, lte, gt }: Within) => !!at && at >= gte && at <= lte && (!gt || at > gt);

/** The shares everyone said yes to. Not those a later split took the place of before they began, also when this person isn't in that one. */
async function agreedFor(userId: string, at: Within) {
  const splits = await prisma().splitVersion.findMany({
    where: { at, ask: { parts: { some: { userId } } } },
    select: {
      askId: true,
      studioUserId: true,
      fromPeriod: true,
      at: true,
      ask: { select: { _count: { select: { parts: true } } } },
      studio: { select: { splitVersions: { where: { at: { gt: at.gte } }, select: { at: true, fromPeriod: true } } } },
    },
  });
  // A maker who has nobody to ask agrees with nobody.
  return splits.filter(
    one =>
      one.ask._count.parts > 1 &&
      !one.studio.splitVersions.some(other => other.at > one.at && other.fromPeriod <= one.fromPeriod),
  );
}
/** What went to them. */
const paidFor = (userId: string, at: Within) =>
  prisma().payout.findMany({
    where: {
      userId,
      run: { kind: "makers" },
      state: { in: ["sent", "paid"] },
      OR: [{ sentAt: at }, { sentAt: null, paidAt: at }],
    },
    select: { id: true, cents: true, sentCents: true, wayId: true, sentAt: true, paidAt: true, createdAt: true },
  });
/** Their parts of what is held, and what came of it. Once a later pay went, what was let go went with it. */
async function heldFor(userId: string, at: Within, payouts: Promise<{ createdAt: Date }[]>) {
  const parts = await prisma().moneyHoldPart.findMany({
    where: { userId, cents: { gt: 0 }, hold: { OR: [{ state: "held", at }, { endedAt: at }] } },
    select: {
      cents: true,
      hold: { select: { id: true, creator: { select: { holdId: true } }, state: true, at: true, endedAt: true } },
    },
  });
  const went = await payouts;
  return parts.filter(({ hold }) => hold.state !== "paid" || !went.some(({ createdAt }) => createdAt >= hold.endedAt!));
}
/** What stops a pay of theirs and they can put right, by the rule of the page where they do. It stays true whatever they are owed today. */
async function stopFor(userId: string, clock: Clock) {
  const [ways, checks, under18] = await Promise.all([waysOf(userId), checksOf(userId), isYoung(userId, clock)]),
    [way] = ways;
  const state = wayState({ ways, under18, ...checks }, monthOf(clock.epochMs())),
    kind = state === "bank-no" ? "no" : state === "confirm" || (state === "tax" && checks.tax === "fix") ? state : null;
  return { ways, stop: kind && way ? { kind, way } : null };
}

/** The asks for shares they haven't answered, and the shares everyone said yes to. */
async function shareNews(userId: string, at: Within, clock: Clock): Promise<News[]> {
  const waiting = (await sharedWith(userId, clock)).asks.filter(({ answer }) => answer === null),
    stand = await agreedFor(userId, at);
  const asked = new Map(
    (
      await prisma().shareAsk.findMany({
        where: { id: { in: waiting.map(({ id }) => id) } },
        select: { id: true, askedAt: true },
      })
    ).map(({ id, askedAt }) => [id, askedAt]),
  );
  const names = await namesOf(stand.map(({ studioUserId }) => studioUserId));
  return [
    ...waiting.map(({ id, asker }): News => ({ kind: "shares", id, at: asked.get(id)!, ask: id, name: asker })),
    ...stand.map(({ askId, studioUserId, fromPeriod, at }): News => ({
      kind: "agreed",
      id: askId,
      at,
      ask: askId,
      studio: names.get(studioUserId) ?? null,
      from: toMonth(fromPeriod),
    })),
  ];
}

async function statementNews(userId: string, at: Within, changed: Changed): Promise<News[]> {
  const finals = new Map(
    (await statementsFor(userId))
      .filter(({ finalAt }) => isWithin(finalAt, at))
      .map(({ id, finalAt }) => [id, finalAt!]),
  );
  const rows = await prisma().statement.findMany({
    where: { id: { in: [...finals.keys()] } },
    select: { id: true, document: true, totalsHash: true },
  });
  const read = readEach(rows, changed),
    names = await namesOf(read.map(({ makerUserId }) => makerUserId));
  return read.map(({ id, month, makerUserId, cents }) => ({
    kind: "final",
    id,
    at: finals.get(id)!,
    statement: id,
    month,
    studio: names.get(makerUserId) ?? null,
    cents,
  }));
}

/** What went to them, what stops their next pay and they can put right, where their money goes, and what of it is held. */
async function ownNews(userId: string, at: Within, clock: Clock): Promise<News[]> {
  const paying = paidFor(userId, at),
    [{ ways, stop }, payouts, parts] = await Promise.all([stopFor(userId, clock), paying, heldFor(userId, at, paying)]);
  const end = (id: string) => {
    const way = ways.find(way => way.id === id);
    return way ? { kind: way.kind, last4: way.last4 } : null;
  };
  const stops: News[] = !stop
    ? []
    : stop.kind === "tax"
      ? [{ kind: "tax", id: userId, at: null }]
      : stop.kind === "confirm"
        ? [{ kind: "confirm", id: stop.way.id, at: stop.way.confirmAskedAt }]
        : [
            {
              kind: "no",
              id: stop.way.id,
              at: stop.way.refusedAt,
              cents: Number((await payeesOf([userId], clock)).get(userId)!.owedCents),
              way: stop.way.kind,
            },
          ];
  return [
    ...stops,
    ...payouts.map(({ id, cents, sentCents, wayId, sentAt, paidAt }): News => ({
      kind: "paid",
      id,
      at: sentAt ?? paidAt,
      cents: sentCents ?? cents,
      way: end(wayId),
    })),
    ...ways
      .filter(({ addedAt }) => isWithin(addedAt, at))
      .map(({ id, addedAt }): News => ({ kind: "changed", id, at: addedAt, now: id === ways[0]!.id ? end(id) : null })),
    ...parts.map(({ cents, hold: { id, creator, state, at, endedAt } }): News => ({
      kind: HELD[state],
      id,
      ...(creator && state === "fake" && { creator: true as const }),
      at: endedAt ?? at,
      cents,
    })),
  ];
}

async function answerNews(userId: string, at: Within, changed: Changed): Promise<News[]> {
  const rows = await prisma().statementQuestion.findMany({
    where: { userId, answeredAt: at },
    select: {
      id: true,
      lineKey: true,
      answeredAt: true,
      statement: { select: { id: true, document: true, totalsHash: true } },
    },
  });
  const read = new Map(
      readEach(
        rows.map(({ statement }) => statement),
        changed,
      ).map(one => [one.id, one]),
    ),
    told = await linesOf([...read.values()]),
    lines = new Map([...read.keys()].map((id, at) => [id, told[at]!]));
  const names = await namesOf([...read.values()].flatMap(({ people }) => people.map(({ userId }) => userId)));
  return rows.flatMap(({ id, lineKey, answeredAt, statement }): News[] => {
    const its = read.get(statement.id);
    if (!its) return [];
    const { month, people } = its,
      part = people.find((_, at) => personKey(at) === lineKey),
      line = lines.get(statement.id)!.find(({ key }) => key === lineKey);
    const about: AskedAbout | null =
      heldId(lineKey) !== null
        ? "held"
        : part
          ? { name: names.get(part.userId) ?? null, percent: part.percent }
          : line
            ? { line }
            : null;
    return about ? [{ kind: "answer", id, at: answeredAt, statement: statement.id, month, about }] : [];
  });
}

const unanswered = (userId: string) => ({
  userId,
  answer: null,
  ask: { state: "open" as const, studioUserId: { not: userId } },
});
const earned = (userId: string, at: Within) => ({
  creatorUserId: userId,
  ledgerPeriod: { state: "final" as const, finalAt: at },
});
const answered = (userId: string, at: Within) => ({
  userId,
  answeredAt: at,
  statement: { creatorUserId: userId, ledgerPeriod: { state: "final" as const } },
});

async function poolNews(userId: string): Promise<News[]> {
  const asks = await prisma().poolAnswer.findMany({
    where: unanswered(userId),
    select: { askId: true, ask: { select: { studioUserId: true, askedAt: true } } },
  });
  const names = await namesOf(asks.map(({ ask }) => ask.studioUserId));
  return asks.map(({ askId, ask }) => ({
    kind: "pool",
    id: askId,
    at: ask.askedAt,
    name: names.get(ask.studioUserId) ?? null,
  }));
}

async function earnedNews(userId: string, at: Within, changed: Changed): Promise<News[]> {
  const rows = await prisma().creatorStatement.findMany({
    where: earned(userId, at),
    select: { ...creatorFields, ledgerPeriod: { select: { finalAt: true } } },
  });
  return rows.flatMap((row): News[] => {
    try {
      const { month, cents } = readCreator(row);
      return [{ kind: "earned", id: row.id, at: row.ledgerPeriod.finalAt, month, cents }];
    } catch (cause) {
      if (!(cause instanceof StatementChanged)) throw cause;
      changed.set(row.id, cause);
      return [];
    }
  });
}

async function creatorAnswers(userId: string, at: Within): Promise<News[]> {
  const rows = await prisma().creatorQuestion.findMany({
    where: answered(userId, at),
    select: { id: true, answeredAt: true, statement: { select: { period: true } } },
  });
  return rows.map(({ id, answeredAt, statement }) => ({
    kind: "creator-answer",
    id,
    at: answeredAt,
    month: toMonth(statement.period),
  }));
}

const lastLooked = async (userId: string) =>
  (await prisma().inboxState.findUnique({ where: { userId }, select: { studioSeenAt: true } }))?.studioSeenAt;

/**
 * Everything about money the Studio inbox tells someone, the newest first. Pool news, like shares, can be read without a payout provider. `on` is `moneyOn(root)`.
 * It is news for 90 days, but what waits for them stays until they did it. Each kind is read by itself, so one that can't be read never
 * hides that their bank said no. So is each statement: one that isn't as it was written is in `missed`, and the others are told.
 */
export async function moneyNews(
  userId: string,
  on: boolean,
  clock: Clock = systemClock,
  pool = false,
): Promise<MoneyTold> {
  const now = clock.epochMs(),
    at: Within = { gte: newsSince(now), lte: new Date(now) },
    changed: Changed = new Map();
  const [seen, kinds] = await Promise.all([
    lastLooked(userId),
    Promise.allSettled([
      shareNews(userId, at, clock),
      ...(pool ? [poolNews(userId), earnedNews(userId, at, changed), creatorAnswers(userId, at)] : []),
      ...(on ? [statementNews(userId, at, changed), ownNews(userId, at, clock), answerNews(userId, at, changed)] : []),
    ]),
  ]);
  const turn = ({ at }: News) => (at ? +at : Infinity);
  return {
    news: kinds
      .flatMap(kind => (kind.status === "fulfilled" ? kind.value : []))
      .map((one): MoneyNews => ({ ...one, fresh: !seen || !one.at || one.at > seen }))
      .sort((a, b) => (turn(a) === turn(b) ? 0 : turn(b) - turn(a))),
    missed: [
      ...kinds.flatMap(kind => (kind.status === "rejected" ? [kind.reason as unknown] : [])),
      ...changed.values(),
    ],
  };
}

/** How many of those wait for them or are new, for the Studio's home. It reads no statement, line or name, so it asks the database as often for one statement as for a hundred. */
async function toLookAt(
  userId: string,
  on: boolean,
  clock: Clock,
  { shared, written }: HomeReads,
  pool: boolean,
): Promise<number> {
  const db = prisma(),
    now = clock.epochMs(),
    seen = await lastLooked(userId),
    at: Within = { gte: newsSince(now), lte: new Date(now), ...(seen && { gt: seen }) };
  const waiting = shared.then(({ asks }) => asks.filter(({ answer }) => answer === null).length),
    agreed = agreedFor(userId, at).then(({ length }) => length);
  const paying = on ? paidFor(userId, at) : Promise.resolve([]);
  return (
    await Promise.all([
      waiting,
      agreed,
      ...(pool
        ? [
            db.poolAnswer.count({ where: unanswered(userId) }),
            db.creatorStatement.count({ where: earned(userId, at) }),
            db.creatorQuestion.count({ where: answered(userId, at) }),
          ]
        : []),
      ...(on
        ? [
            written.then(all => all.filter(({ finalAt }) => isWithin(finalAt, at)).length),
            stopFor(userId, clock).then(({ stop }) => Number(!!stop)),
            paying.then(({ length }) => length),
            heldFor(userId, at, paying).then(({ length }) => length),
            db.payoutWay.count({ where: { userId, addedAt: at } }),
            db.statementQuestion.count({ where: { userId, answeredAt: at } }),
          ]
        : []),
    ])
  ).reduce((all, one) => all + one, 0);
}
/** Money on the Studio's home: the line about it, and how much of it in the Studio inbox there is to look at. What both need is read once. */
export function moneyHome(userId: string, on: boolean, clock: Clock = systemClock, pool = false) {
  const reads = homeReads(userId, on, clock);
  return { row: moneyRow(userId, on, clock, reads), toLookAt: toLookAt(userId, on, clock, reads, pool) };
}
