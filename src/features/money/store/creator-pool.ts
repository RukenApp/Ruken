import { chicagoDayOf, systemClock, type Clock } from "../../../lib/clock.ts";
import { prisma } from "../../../lib/server/db.ts";
import type { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import { monthOf, startOf, toMonth, type Month } from "../calendar.ts";
import {
  dealIn,
  sameDeal,
  type PoolAskAnswer,
  type PoolAskNow,
  type PoolAskPage,
  type PoolGame,
  type PoolPage,
  type PoolQuestion,
  type PoolReply,
  type PoolsOnMoney,
  type StudioPool,
} from "../creator-pool.ts";
import type { PoolDeal } from "../creators.ts";
import { heard } from "../shares.ts";
import { allAgreed, splitStarts } from "../split.ts";
import { inLedger } from "./ledger.ts";
import { againFrom, isJustOver, makes, namesOf, splitsOf } from "./shares.ts";

// What a studio gives creators: the question to everyone who shares its money, their answers, and the deal the last yes makes.
//
// Asking holds the ledger's lock, as asking for shares does, and then the open question of either kind. So a studio never asks two at once.
// An answer holds the question's row alone. Whoever ends a question for another reason locks that row first, more than one by their ids,
// and only then deletes an answer: the database lets none go while the question is open.
//
// A question that was taken back keeps its answers for some days, and no reader may show them. They are what keeps a studio from asking
// again and again. `forgetAsks()` deletes them, and ends each open question when its own 7 days are over, whatever was answered.

type Reads = Prisma.TransactionClient;

/**
 * When a press counts, asked once its lock is held. It is the database's clock, so two presses that reached two Workers around midnight are
 * put in one order and one month. Not `now()`: that is when the transaction began, before it waited. A test hands in its own.
 */
const timeOf = async (tx: Reads, clock?: Clock): Promise<Date> =>
  clock ? new Date(clock.epochMs()) : (await tx.$queryRaw<{ at: Date }[]>`SELECT clock_timestamp() AS at`)[0]!.at;

/** What each studio gives creators in any month. A month that is being closed reads it in its own transaction. */
export async function dealsOf(
  makers: readonly string[],
  db: Reads = prisma(),
): Promise<(makerUserId: string, month: Month) => PoolDeal | null> {
  const versions = await db.poolVersion.findMany({
    where: { studioUserId: { in: [...makers] } },
    select: { id: true, studioUserId: true, fromPeriod: true, at: true, percent: true, clips: true },
  });
  const byStudio = Map.groupBy(
    versions.map(({ fromPeriod, ...version }) => ({ ...version, from: toMonth(fromPeriod) })),
    version => version.studioUserId,
  );
  return (makerUserId, month) => dealIn(month, byStudio.get(makerUserId) ?? []);
}

/** Every no this studio got about its pool that is still kept. */
const noesTo = (makerUserId: string, db: Reads) =>
  db.poolAnswer.findMany({
    where: { answer: "no", ask: { studioUserId: makerUserId } },
    select: { userId: true, answer: true, answeredAt: true },
  });

/** Everyone has said yes. The question's row is held. The database checks at the end that both of these are there, or neither. */
async function agree(
  tx: Reads,
  { id, studioUserId, percent, clips }: { id: string; studioUserId: string } & PoolDeal,
  now: Date,
) {
  await tx.poolVersion.create({
    data: { studioUserId, percent, clips, askId: id, fromPeriod: splitStarts(now.getTime()), at: now },
  });
  await tx.poolAsk.update({ where: { id }, data: { state: "agreed", endedAt: now } });
}

/**
 * Asks everyone who shares the studio's money now, or will by shares that are agreed and haven't started. Asking is the maker's own yes, and
 * is kept as one, also when they have no share. With nobody else to ask, it is agreed at once. The deal starts on the 1st of the next month.
 *
 * After a no, nobody is asked for some days: everyone here shares already, and one of them could be asked every day until they give in.
 */
export function askPool(makerUserId: string, { percent, clips }: PoolDeal, clock?: Clock): Promise<PoolAskAnswer> {
  return inLedger(async (tx): Promise<PoolAskAnswer> => {
    // An answer holds one of these rows, so whatever it makes of its question is there to read once the lock is ours.
    await tx.$queryRaw`SELECT id FROM "ShareAsk" WHERE "studioUserId" = ${makerUserId} AND state = 'open' FOR UPDATE`;
    await tx.$queryRaw`SELECT id FROM "PoolAsk" WHERE "studioUserId" = ${makerUserId} AND state = 'open' FOR UPDATE`;
    const now = await timeOf(tx, clock),
      next = splitStarts(now.getTime()),
      open = { studioUserId: makerUserId, state: "open" } as const;
    if (!(await tx.user.count({ where: { id: makerUserId, status: "active", games: makes } })))
      return { problem: "missing" };
    if (await tx.shareAsk.count({ where: open })) return { problem: "shares" };
    const asking = await tx.poolAsk.findFirst({ where: open, select: { id: true } });
    if (asking) return { problem: "open", id: asking.id };
    if (sameDeal((await dealsOf([makerUserId], tx))(makerUserId, next), { percent, clips })) return { problem: "same" };

    const splits = await splitsOf([makerUserId], tx),
      sharers = (month: Month) => splits(makerUserId, month).map(({ userId }) => userId),
      later = sharers(next);
    const others = [...new Set([...sharers(monthOf(now.getTime())), ...later])].filter(
      userId => userId !== makerUserId,
    );
    const gone = (
      await tx.user.findMany({ where: { id: { in: others }, status: { not: "active" } }, select: { id: true } })
    ).map(({ id }) => id);
    if (gone.some(userId => later.includes(userId))) return { problem: "leaving" };
    // Someone who leaves with this month has no share left when the deal starts, so nobody waits for them.
    const asked = others.filter(userId => !gone.includes(userId));

    const from = againFrom(await noesTo(makerUserId, tx), [], now);
    if (from) return { problem: "wait", from };
    if (
      await tx.poolAnswer.count({
        where: {
          userId: { in: asked },
          answer: null,
          ask: { studioUserId: makerUserId, askedAt: { gte: startOf(chicagoDayOf(now.getTime())) } },
        },
      })
    )
      return { problem: "today" };
    const { id } = await tx.poolAsk.create({
      select: { id: true },
      data: {
        studioUserId: makerUserId,
        percent,
        clips,
        askedAt: now,
        answers: {
          create: [{ userId: makerUserId, answer: "yes", answeredAt: now }, ...asked.map(userId => ({ userId }))],
        },
      },
    });
    if (!asked.length) await agree(tx, { id, studioUserId: makerUserId, percent, clips }, now);
    return { asked: id, agreed: !asked.length };
  });
}

/** Who a question is there for: whoever asked, and everyone in it until it is taken back. */
const isIn = (userId: string) =>
  ({
    OR: [{ studioUserId: userId }, { state: { not: "taken_back" }, answers: { some: { userId } } }],
  }) satisfies Prisma.PoolAskWhereInput;
/** Someone in it is closing their account, so they can't say yes, and nobody's pool should stand on a yes of someone who goes. */
const isStuck = ({
  studio,
  answers,
}: {
  studio: { status: string };
  answers: readonly { user: { status: string } }[];
}) => [studio, ...answers.map(({ user }) => user)].some(({ status }) => status !== "active");
const whole = {
  id: true,
  state: true,
  studioUserId: true,
  percent: true,
  clips: true,
  studio: { select: { status: true } },
  endedAt: true,
  version: { select: { fromPeriod: true } },
  answers: { orderBy: { userId: "asc" }, select: { userId: true, answer: true, user: { select: { status: true } } } },
} satisfies Prisma.PoolAskSelect;
type Whole = Prisma.PoolAskGetPayload<{ select: typeof whole }>;

/** What someone in a question presses. Two presses take turns on its row, so the last yes is always seen as the last. */
export async function answerPool(askId: string, userId: string, reply: PoolReply, clock?: Clock): Promise<PoolAskNow> {
  // A stranger never waits for the row, or makes anyone else wait.
  if (!(await prisma().poolAsk.count({ where: { id: askId, ...isIn(userId) } }))) return "missing";
  return prisma().$transaction(async (tx): Promise<PoolAskNow> => {
    await tx.$queryRaw`SELECT id FROM "PoolAsk" WHERE id = ${askId} FOR UPDATE`;
    // Read after the wait, and so is the clock: a press that waited past the month's end counts from the month after.
    const now = await timeOf(tx, clock),
      ask = await tx.poolAsk.findUniqueOrThrow({ where: { id: askId }, select: whole }),
      { state, studioUserId, answers } = ask;
    // The same press twice is one press. Any other comes too late.
    if (state !== "open")
      return (state === "agreed" && reply === "yes") || (state === "taken_back" && reply === "take_back")
        ? state
        : "over";
    if (reply === "take_back") {
      if (userId !== studioUserId) return "missing";
      await tx.poolAsk.update({ where: { id: askId }, data: { state: "taken_back", endedAt: now } });
      return "taken_back";
    }
    const own = answers.find(answer => answer.userId === userId);
    // The asker said yes by asking. Instead of a no, they take the question back.
    if (!own || (reply === "no" && userId === studioUserId)) return "missing";
    if (reply === "yes" && isStuck(ask)) return "stuck";
    // A no that is said again is as old as it was.
    if (own.answer !== reply)
      await tx.poolAnswer.update({
        where: { askId_userId: { askId, userId } },
        data: { answer: reply, answeredAt: now },
      });
    if (!allAgreed(answers.map(answer => (answer === own ? { answer: reply } : answer)))) return "open";
    await agree(tx, ask, now);
    return "agreed";
  });
}

async function questionFor(ask: Whole, viewerId: string, now: number): Promise<PoolQuestion> {
  const { id, state, studioUserId: maker, percent, clips, version } = ask,
    yours = maker === viewerId,
    answers = state === "taken_back" ? [] : ask.answers;
  const names = await namesOf([maker, ...answers.map(({ userId }) => userId)]),
    first = (userId: string) => (userId === maker ? 0 : 1);
  return {
    id,
    state,
    asker: names.get(maker) ?? null,
    yours,
    deal: { percent, clips },
    from: version ? toMonth(version.fromPeriod) : splitStarts(now),
    stuck: state === "open" && isStuck(ask),
    people: answers
      .toSorted((a, b) => first(a.userId) - first(b.userId))
      .map(({ userId, answer }) => ({
        name: names.get(userId) ?? null,
        you: userId === viewerId,
        asker: userId === maker,
        says: heard(answer, yours || userId === viewerId),
      })),
  };
}

/** One question, for its maker and everyone in it. Null for anyone else, as if there were none. */
export async function poolAskFor(
  askId: string,
  viewerId: string,
  clock: Clock = systemClock,
): Promise<PoolQuestion | null> {
  const ask = await prisma().poolAsk.findFirst({ where: { id: askId, ...isIn(viewerId) }, select: whole });
  return ask && questionFor(ask, viewerId, clock.epochMs());
}

/** What a studio gives creators now and next, and the question that is open. Its maker also reads that the newest one is over. Only for its maker, those who share its money now or next month, and those who are asked. */
export async function poolFor(
  makerUserId: string,
  viewerId: string,
  clock: Clock = systemClock,
): Promise<StudioPool | null> {
  const db = prisma(),
    now = clock.epochMs(),
    month = monthOf(now),
    from = splitStarts(now),
    yours = viewerId === makerUserId,
    open = { studioUserId: makerUserId, state: "open" } as const;
  const [splits, deals, last] = await Promise.all([
    splitsOf([makerUserId]),
    dealsOf([makerUserId]),
    db.poolAsk.findFirst({
      where: yours ? { studioUserId: makerUserId } : open,
      orderBy: [{ askedAt: "desc" }, { state: "asc" }],
      select: whole,
    }),
  ]);
  const ask = last?.state === "open" ? last : null;
  if (
    !yours &&
    ![...splits(makerUserId, month), ...splits(makerUserId, from), ...(ask?.answers ?? [])].some(
      ({ userId }) => userId === viewerId,
    )
  )
    return null;
  return {
    yours,
    now: deals(makerUserId, month),
    next: deals(makerUserId, from),
    from,
    ask: ask && (await questionFor(ask, viewerId, now)),
    again: yours ? againFrom(await noesTo(makerUserId, db), [], new Date(now)) : null,
    ended: yours && isJustOver(last, now),
    shares: yours && (await db.shareAsk.count({ where: open })) > 0,
  };
}

/** Only an open question needs the shares that will count when the change starts. An old invitation grants no view of today's split. */
export async function poolAskPage(
  id: string,
  viewerId: string,
  clock: Clock = systemClock,
): Promise<PoolAskPage | null> {
  const db = prisma(),
    row = await db.poolAsk.findFirst({ where: { id, ...isIn(viewerId) }, select: whole });
  if (!row) return null;
  const now = clock.epochMs(),
    ask = await questionFor(row, viewerId, now),
    maker = row.studioUserId;
  if (ask.state !== "open") return { ask, now: null, next: null, again: null, shares: [] };
  const [deals, splits, noes] = await Promise.all([
    dealsOf([maker]),
    splitsOf([maker]),
    ask.yours ? noesTo(maker, db) : [],
  ]);
  const later = splits(maker, ask.from),
    names = await namesOf(later.map(part => part.userId));
  return {
    ask,
    now: deals(maker, monthOf(now)),
    next: deals(maker, ask.from),
    again: againFrom(noes, [], new Date(now)),
    shares: later.map(({ userId, percent }) => ({ name: names.get(userId) ?? null, percent })),
  };
}

/** For a reader already admitted to the shares question. Zero explicitly says a running pool will stop. */
export async function poolBeforeShares(id: string, from: Month, clock: Clock = systemClock) {
  const row = await prisma().shareAsk.findFirst({ where: { id, state: "open" }, select: { studioUserId: true } });
  if (!row) return null;
  const deal = await dealsOf([row.studioUserId]),
    next = deal(row.studioUserId, from)?.percent;
  return next || (deal(row.studioUserId, monthOf(clock.epochMs()))?.percent ? 0 : null);
}

/** The latest final with players, game by game. Never select a player or post id. Decide what the whole game may show before
 * writing even its largest creator's line. Dividing that amount by their count could give away the count we just hid. */
async function poolGames(studioUserId: string): Promise<PoolGame[]> {
  const db = prisma();
  const last = await db.playerCounted.findFirst({
    where: { studioUserId, ledgerPeriod: { state: "final" } },
    orderBy: { period: "desc" },
    select: { period: true },
  });
  if (!last) return [];
  const rows = await db.playerCounted.groupBy({
    by: ["gameId", "creatorUserId", "kind"],
    where: { studioUserId, period: last.period },
    _count: { _all: true },
    _sum: { cents: true },
    orderBy: [{ gameId: "asc" }, { creatorUserId: "asc" }],
  });
  const byGame = Map.groupBy(rows, row => row.gameId);
  const [games, names] = await Promise.all([
    db.game.findMany({
      where: { id: { in: [...byGame.keys()] } },
      select: { id: true, name: true },
      orderBy: [{ name: "asc" }, { id: "asc" }],
    }),
    namesOf([...new Set(rows.map(row => row.creatorUserId))]),
  ]);
  const count = (some: typeof rows) => some.reduce((all, row) => all + row._count._all, 0);
  const amount = (some: typeof rows) => some.reduce((all, row) => all + (row._sum.cents ?? 0), 0);
  return games.map(({ id, name }): PoolGame => {
    const game = byGame.get(id)!,
      people = [...Map.groupBy(game, row => row.creatorUserId)].map(([who, own]) => ({
        name: names.get(who) ?? null,
        players: count(own),
        cents: amount(own),
      }));
    const safe = people.every(person => person.players >= 10);
    const clips = count(game.filter(row => row.kind === "clip")),
      streams = count(game) - clips;
    const showCents = safe && (clips === 0 || clips >= 10) && (streams === 0 || streams >= 10);
    const creators = people.map(({ name, players, cents }) => ({
      name,
      players: players < 10 ? ("few" as const) : players,
      ...(showCents && { cents }),
    }));
    // Never order small groups by their hidden counts.
    creators.sort((a, b) => (b.players === "few" ? 0 : b.players) - (a.players === "few" ? 0 : a.players));
    const card: PoolGame = { game: name, month: toMonth(last.period), cents: amount(game), creators };
    if (!safe) return card;
    card.players = clips + streams;
    if (showCents) return { ...card, ...(clips && { clips }), ...(streams && { streams }) };
    if (clips && clips < 10) card.clips = "few";
    if (streams && streams < 10) card.streams = "few";
    return card;
  });
}

export async function poolPage(userId: string, clock: Clock = systemClock): Promise<PoolPage | null> {
  if (!(await prisma().user.count({ where: { id: userId, status: "active", games: makes } }))) return null;
  const [pool, splits, games] = await Promise.all([
    poolFor(userId, userId, clock),
    splitsOf([userId]),
    poolGames(userId),
  ]);
  if (!pool) return null;
  const shared = [monthOf(clock.epochMs()), pool.from].some(month =>
    splits(userId, month).some(part => part.userId !== userId),
  );
  return { ...pool, shared, games };
}

/** Money shows invitations first, even before a first share starts. Only a maker gets their own card and game summaries. */
export async function poolsOnMoney(userId: string, clock: Clock = systemClock): Promise<PoolsOnMoney> {
  const db = prisma();
  const [asked, makesGames] = await Promise.all([
    db.poolAnswer.findMany({
      where: { userId, ask: { state: "open", studioUserId: { not: userId } } },
      orderBy: { ask: { askedAt: "asc" } },
      select: { askId: true, answer: true, ask: { select: { studioUserId: true } } },
    }),
    db.user.count({ where: { id: userId, status: "active", games: makes } }),
  ]);
  const names = await namesOf(asked.map(row => row.ask.studioUserId));
  const asks = asked.map(({ askId, answer, ask }) => ({
    id: askId,
    asker: names.get(ask.studioUserId) ?? null,
    answer,
  }));
  if (!makesGames) return { asks, own: null };
  const [pool, games] = await Promise.all([poolFor(userId, userId, clock), poolGames(userId)]);
  return {
    asks,
    own: pool && {
      now: pool.now,
      next: pool.next,
      from: pool.from,
      ended: pool.ended,
      games: games.map(({ game, month, cents, creators, players }) => ({
        game,
        month,
        cents,
        creators: creators.length,
        ...(players !== undefined && { players }),
      })),
    },
  };
}
