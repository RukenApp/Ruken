import { apartOf, notApart, setLimit } from "../people/people.ts";
import { systemClock, type Clock } from "../../lib/clock.ts";
import { prisma } from "../../lib/server/db.ts";
import type { Prisma, ReportOutcomeKind, ReportOutcomeResult } from "../../lib/server/generated/prisma/client.ts";
import { createRateLimiter, type RateLimitResult } from "../../lib/server/rate-limit.ts";
import { editsAs, isTheirs, isAdultOn, teamsOf } from "../accounts/accounts.ts";
import { visibleAges } from "../games/games.ts";
import { fingerprint } from "./fingerprint.ts";
import { actionLimit } from "./limits.ts";
import { clipMarks } from "./marks.ts";
import { tasteRows, valueOf } from "./taste.ts";
import { canWishlist } from "./wishlist.ts";
import type { Whose } from "./own-case.ts";
import type { ActionRepository, Answer, Change, Mark, Player, Refusal, Result, Undo } from "./ports.ts";

export type Tx = Prisma.TransactionClient;
export type { PostReportReason } from "../../lib/server/generated/prisma/client.ts";
type Effect = Refusal | { result: Result; undo?: Undo };
interface Receipt {
  userId: string;
  id: string;
  kind: string;
  fingerprint: string;
  limit?: () => Promise<RateLimitResult>;
}

/** Each person's asks to look again in a day, whatever they are about. Makers and players share it. */
const APPEALS = { max: 5, windowMs: 86_400_000 };
export const appealLimit = (userId: string, clock: Clock = systemClock, db = prisma()) =>
  createRateLimiter(db, clock).hit("api:appeal:" + userId, APPEALS);

/**
 * Keeps an ask to look again at one decision. `subjectId` is the decision's own id, and not the thing's: something taken down
 * a second time can be asked about a second time. Answers false when this decision was asked about before.
 */
export async function keepAppeal(
  tx: Tx,
  ask: {
    userId: string;
    subjectKind: string;
    subjectId: string;
    words: string;
    firstCallById: string | null;
    askedAt: Date;
  },
): Promise<boolean> {
  return (await tx.appeal.createMany({ data: [ask], skipDuplicates: true })).count === 1;
}

class Refused {
  readonly status: Refusal;
  constructor(status: Refusal) {
    this.status = status;
  }
}

/** Postgres ends one of two transactions that wait for each other, and keeps nothing of it. */
const isDeadlock = (error: unknown) =>
  error instanceof Error &&
  "code" in error &&
  (error.code === "P2034" || (error.code === "P2010" && error.message.includes("40P01")));

/** One transaction, done again when Postgres ended it to free another. So `work` changes nothing but the database. */
export async function afterDeadlock<T>(
  db: Pick<ReturnType<typeof prisma>, "$transaction">,
  work: (tx: Tx) => Promise<T>,
) {
  for (let tries = 1; ; tries++)
    try {
      return await db.$transaction(work);
    } catch (error) {
      if (tries === 3 || !isDeadlock(error)) throw error;
    }
}

/** A committed replay costs no quota. A concurrent insert waits for the winning transaction. */
export async function receipted(
  input: Receipt,
  effect: (tx: Tx, now: Date) => Promise<Effect>,
  clock = systemClock,
): Promise<Answer> {
  const db = prisma();
  const { userId, id, kind, fingerprint } = input;
  const where = { userId_id: { userId, id } };
  function replay(row: { kind: string; fingerprint: string; result: Prisma.JsonValue }): Answer {
    return row.kind === kind && row.fingerprint === fingerprint ? { result: row.result as Result } : 409;
  }
  const existing = await db.commandReceipt.findUnique({
    where,
    select: { kind: true, result: true, fingerprint: true },
  });
  if (existing) return replay(existing);
  const limit = await (input.limit?.() ?? actionLimit(createRateLimiter(db, clock), userId));
  if (!limit.allowed) return { limited: limit.retryAfterSeconds };

  try {
    return await afterDeadlock(db, async tx => {
      const now = new Date(clock.epochMs());
      const inserted = await tx.$executeRaw`
        INSERT INTO "CommandReceipt" ("userId", id, kind, fingerprint, "madeAt")
        VALUES (${userId}, ${id}, ${kind}, ${fingerprint}, ${now})
        ON CONFLICT ("userId", id) DO NOTHING`;
      if (!inserted) return replay(await tx.commandReceipt.findUniqueOrThrow({ where }));
      const answer = await effect(tx, now);
      if (typeof answer === "number") throw new Refused(answer);
      for (const [key, value] of Object.entries(answer.result)) {
        if (typeof value === "boolean" || (typeof value === "number" && Number.isFinite(value))) continue;
        if (typeof value === "string" && /^(id|[a-zA-Z]+Id)$/.test(key) && /^[a-zA-Z0-9_-]+$/.test(value)) continue;
        throw new TypeError("Invalid receipt result");
      }
      await tx.commandReceipt.update({ where, data: answer });
      return { result: answer.result };
    });
  } catch (error) {
    if (error instanceof Refused) return error.status;
    throw error;
  }
}

function visible(viewer: Player) {
  return { state: "live" as const, livePullId: { not: null }, ageRating: { in: visibleAges(viewer) } };
}

const target = { id: true, makerUserId: true, releasedAt: true, genres: true, moods: true } as const;

const limitRules = [
  { name: "hour", max: 60, windowMs: 3_600_000 },
  { name: "day", max: 200, windowMs: 86_400_000 },
];

async function limitChange(userId: string, clock: Clock) {
  const limiter = createRateLimiter(prisma(), clock);
  const action = await actionLimit(limiter, userId);
  if (!action.allowed) return action;
  for (const rule of limitRules) {
    const result = await limiter.hit(`api:people:limit:${rule.name}:${userId}`, rule);
    if (!result.allowed) return result;
  }
  return action;
}

/** What someone does as a studio counts as theirs too, so having a studio lets nobody do more. */
async function limitAsStudio(studioId: string, personId: string, clock: Clock) {
  const limiter = createRateLimiter(prisma(), clock);
  const own = await actionLimit(limiter, personId);
  return own.allowed ? actionLimit(limiter, studioId) : own;
}

/**
 * Whether they may still do this as the studio. Every change to a team holds the studio's account, and so does this until the press is saved:
 * someone let go a moment ago does nothing more as it, and leaves no name behind. Always true for someone who is themselves.
 */
async function stillOnTeam({ tx, viewer: { userId, personId }, clock }: Turn) {
  if (!personId) return true;
  await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR NO KEY UPDATE`;
  return editsAs({ userId: personId, teams: await teamsOf(personId, clock, tx) }).includes(userId);
}
/** Writes down who on the team did what as the studio, for its Owners and the people who can edit. */
async function noteAct(
  { tx, viewer: { userId, personId }, now }: Turn,
  act: { what: "follow" | "like" | "save"; on: boolean; makerId?: string; gameId?: string },
) {
  if (personId) await tx.studioAct.create({ data: { studioId: userId, byId: personId, at: now, ...act } });
}

export function actionRepository(clock = systemClock): ActionRepository {
  return {
    game: (viewer, slug) => prisma().game.findFirst({ where: { slug, ...visible(viewer) }, select: target }),
    maker: handle =>
      prisma().makerPage.findFirst({
        where: { handle, listed: true, user: { status: "active" } },
        select: { userId: true },
      }),
    async save(viewer, id, change) {
      const { kind, ...fields } = change;
      const input = {
        userId: viewer.userId,
        id,
        kind,
        // A press is its person's: nobody else on the team can send it again.
        fingerprint: await fingerprint(kind, viewer.personId ? { ...fields, by: viewer.personId } : fields),
        limit:
          kind === "person-limit"
            ? () => limitChange(viewer.userId, clock)
            : viewer.personId
              ? () => limitAsStudio(viewer.userId, viewer.personId!, clock)
              : undefined,
      };
      return receipted(input, (tx, now) => apply(tx, viewer, change, now, clock), clock);
    },
  };
}

// Parent revocation takes the ask lock first. Serialize changes to chips on their owner,
// including opposite directions, which the unique key alone would allow together.
async function lockFeed(tx: Tx, userId: string, clock: Clock) {
  const yes = await tx.$queryRaw<{ id: string }[]>`
    SELECT id FROM "ParentAsk" WHERE "teenUserId" = ${userId} AND answer = 'yes' AND "revokedAt" IS NULL FOR SHARE`;
  await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR NO KEY UPDATE`;
  const user = await tx.user.findUniqueOrThrow({
    where: { id: userId },
    select: { adultOn: true, feedPersonal: true, feedResetAt: true },
  });
  return { ...user, allowed: isAdultOn(user.adultOn, clock) || (user.adultOn !== null && yes.length > 0) };
}

/** The change of one kind. */
type Asked<K extends Change["kind"], C = Change> = C extends { kind: infer Kinds }
  ? K extends Kinds
    ? C & { kind: K }
    : never
  : never;
interface Turn {
  tx: Tx;
  viewer: Player;
  now: Date;
  clock: Clock;
}

function apply(tx: Tx, viewer: Player, change: Change, now: Date, clock: Clock): Promise<Effect> {
  const turn = { tx, viewer, now, clock };
  switch (change.kind) {
    case "person-limit":
      return limitPerson(turn, change);
    case "follow-maker":
      return followMaker(turn, change);
    case "learning":
      return learn(turn, change);
    case "delete-chip":
      return deleteChip(turn, change);
    case "fresh":
      return startFresh(turn);
    default:
      return onGame(turn, change);
  }
}

async function limitPerson({ tx, viewer: { userId }, now }: Turn, change: Asked<"person-limit">): Promise<Effect> {
  const { limit, on } = change;
  const saved = await setLimit(tx, { ...change, userId, kind: limit, now });
  if (typeof saved === "number") return saved;
  if (!saved.changed) return { result: { on } };
  return { result: { on }, undo: { type: "person_limit", otherId: saved.otherId, limit, on: !on } };
}

async function followMaker(turn: Turn, { makerId, on }: Asked<"follow-maker">): Promise<Effect> {
  const {
    tx,
    viewer: { userId, personId },
    now,
  } = turn;
  if (makerId === userId) return 403;
  await tx.$queryRaw`SELECT id FROM "User" WHERE id IN (${userId}, ${makerId}) ORDER BY id FOR NO KEY UPDATE`;
  if (
    !(await tx.makerPage.count({
      where: {
        userId: makerId,
        listed: true,
        // Nobody gets round a block by following as a studio.
        user: { status: "active", AND: [notApart(userId), on && personId ? notApart(personId) : {}] },
      },
    }))
  )
    return 404;
  if (!(await stillOnTeam(turn))) return 403;
  const where = { followerId: userId, makerId };
  const { count } = on
    ? await tx.makerFollow.createMany({ data: [{ ...where, followedAt: now }], skipDuplicates: true })
    : await tx.makerFollow.deleteMany({ where });
  if (count) await noteAct(turn, { what: "follow", on, makerId });
  return { result: { on } };
}

/** Turns on or off that the feed learns from what they play. */
async function learn({ tx, viewer: { userId }, now, clock }: Turn, { on }: Asked<"learning">): Promise<Effect> {
  const feed = await lockFeed(tx, userId, clock);
  if (on && !feed.allowed) return 409;
  await tx.user.update({
    where: { id: userId },
    data: { feedPersonal: on, feedResetAt: on && !feed.feedPersonal ? now : undefined },
  });
  return { result: { on } };
}

async function deleteChip({ tx, viewer: { userId }, clock }: Turn, { chipId }: Asked<"delete-chip">): Promise<Effect> {
  await lockFeed(tx, userId, clock);
  const { count } = await tx.feedTaste.deleteMany({ where: { userId, id: chipId } });
  return count ? { result: { removed: true } } : 404;
}

/** Forgets what the feed learned, and keeps it for Undo. */
async function startFresh({ tx, viewer: { userId }, now, clock }: Turn): Promise<Effect> {
  const feed = await lockFeed(tx, userId, clock);
  const chips = await tx.$queryRaw<Omit<Prisma.FeedTasteGetPayload<true>, "userId">[]>`
      DELETE FROM "FeedTaste" WHERE "userId" = ${userId}
      RETURNING id, kind, direction, value, "makerUserId", "gameId", "createdAt"`;
  const asked = await tx.$queryRaw<Omit<Prisma.GoodPickAskedGetPayload<true>, "userId">[]>`
      DELETE FROM "GoodPickAsked" WHERE "userId" = ${userId}
      RETURNING id, "gameId", "askedAt", answer`;
  await tx.user.update({ where: { id: userId }, data: { feedResetAt: now } });
  return {
    result: { fresh: true },
    undo: {
      type: "fresh",
      resetAt: feed.feedResetAt?.toISOString() ?? null,
      chips: chips.map(row => ({ ...row, createdAt: row.createdAt.toISOString() })),
      asked: asked.map(row => ({ ...row, askedAt: row.askedAt.toISOString() })),
    },
  };
}

type OnGame = Extract<Change, { gameId: string }>;
type Target = Prisma.GameGetPayload<{ select: typeof target }>;

async function onGame(turn: Turn, change: OnGame): Promise<Effect> {
  const { tx, viewer } = turn;
  const game = await tx.game.findFirst({ where: { id: change.gameId, ...visible(viewer) }, select: target });
  if (!game) return 404;
  if (!(await stillOnTeam(turn))) return 403;
  switch (change.kind) {
    case "taste":
      return tasteGame(turn, change, game);
    case "mark":
      return markGame(turn, change);
    case "follow-game":
      return followGame(turn, { ...change, kind: "follow-game" }, game);
    case "wishlist":
      return wishlistGame(turn, { ...change, kind: "wishlist" }, game);
  }
}

async function tasteGame(
  { tx, viewer, now, clock }: Turn,
  { gameId, choice: kind, direction }: Asked<"taste">,
  game: Target,
): Promise<Effect> {
  const { userId } = viewer;
  if (isTheirs(viewer, game.makerUserId)) return 403;
  const feed = await lockFeed(tx, userId, clock);
  if (!feed.allowed || !feed.feedPersonal) return 409;
  const value = valueOf(game, kind);
  if (!value) return 404;
  const chip = { userId, kind, value };
  await tx.feedTaste.deleteMany({
    where: { ...chip, direction: direction === "none" ? undefined : { not: direction } },
  });
  if (direction !== "none")
    await tx.feedTaste.createMany({
      skipDuplicates: true,
      data: [
        {
          ...chip,
          direction,
          createdAt: now,
          gameId: kind === "game" ? gameId : null,
          makerUserId: kind === "maker" ? game.makerUserId : null,
        },
      ],
    });
  return { result: { on: direction !== "none" } };
}

async function markGame(turn: Turn, { gameId, mark, on }: Asked<"mark">): Promise<Effect> {
  const {
    tx,
    viewer: { userId, personId },
    now,
  } = turn;
  // A studio likes and saves. It reposts nothing.
  if (personId && mark === "repost") return 403;
  const key = { userId, gameId, kind: mark };
  const { count: changed } = on
    ? await tx.gameMark.createMany({ data: [{ ...key, madeAt: now }], skipDuplicates: true })
    : await tx.gameMark.deleteMany({ where: key });
  if (changed && mark !== "repost") await noteAct(turn, { what: mark, on, gameId });
  const count = await tx.gameMark.count({ where: { gameId, kind: mark, user: { status: "active" } } });
  return { result: { on, count } };
}

async function followGame(turn: Turn, { gameId, on }: Asked<"follow-game">, game: Target): Promise<Effect> {
  const { tx, viewer, now } = turn;
  if (isTheirs(viewer, game.makerUserId)) return 403;
  const where = { userId: viewer.userId, gameId };
  const { count } = on
    ? await tx.gameFollow.createMany({ data: [{ ...where, followedAt: now }], skipDuplicates: true })
    : await tx.gameFollow.deleteMany({ where });
  if (count) await noteAct(turn, { what: "follow", on, gameId });
  return { result: { on } };
}

async function wishlistGame(
  { tx, viewer: { userId }, now }: Turn,
  { gameId, on }: Asked<"wishlist">,
  game: Target,
): Promise<Effect> {
  if (!canWishlist(game.releasedAt, now, on)) return 409;
  if (on) {
    await tx.wishlist.createMany({ data: [{ userId, gameId, addedAt: now }], skipDuplicates: true });
    return { result: { on } };
  }
  const [row] = await tx.$queryRaw<{ id: string; addedAt: Date; createdAt: Date }[]>`
          DELETE FROM "Wishlist" WHERE "userId" = ${userId} AND "gameId" = ${gameId}
          RETURNING id, "addedAt", "createdAt"`;
  if (!row) return { result: { on } };
  const [addedAt, createdAt] = [row.addedAt.toISOString(), row.createdAt.toISOString()];
  return { result: { on }, undo: { type: "wishlist", id: row.id, gameId, addedAt, createdAt } };
}

export async function undoCommand(viewer: Player, id: string, clock = systemClock): Promise<Answer> {
  const { userId } = viewer;
  const db = prisma();
  const limit = await actionLimit(createRateLimiter(db, clock), userId);
  if (!limit.allowed) return { limited: limit.retryAfterSeconds };
  return db.$transaction(async tx => {
    const [row] = await tx.$queryRaw<{ undo: Undo | null; undoneAt: Date | null }[]>`
      SELECT undo, "undoneAt" FROM "CommandReceipt" WHERE "userId" = ${userId} AND id = ${id} FOR UPDATE`;
    if (!row?.undo) return 404;
    const result = { undone: true };
    if (row.undoneAt) return { result };
    const undo = row.undo;
    switch (undo.type) {
      case "person_limit": {
        const saved = await setLimit(tx, {
          userId,
          otherId: undo.otherId,
          kind: undo.limit,
          on: undo.on,
          now: new Date(clock.epochMs()),
        });
        if (typeof saved === "number") return saved;
        break;
      }
      case "wishlist": {
        const { gameId, id, addedAt, createdAt } = undo;
        if (!(await tx.game.count({ where: { id: gameId, ...visible(viewer) } }))) return 404;
        await tx.wishlist.createMany({ data: [{ userId, gameId, id, addedAt, createdAt }], skipDuplicates: true });
        break;
      }
      case "talk_send":
        await tx.talkSend.deleteMany({ where: { fromId: userId, id: { in: undo.ids } } });
        break;
      case "send":
        await tx.gameSend.deleteMany({ where: { fromId: userId, id: { in: undo.ids } } });
        break;
      case "remove": {
        const key = { userId, gameId: undo.gameId };
        if (undo.removedAt === null) await tx.yourTurnRemoval.deleteMany({ where: key });
        else await tx.yourTurnRemoval.updateMany({ where: key, data: { removedAt: undo.removedAt } });
        break;
      }
      case "fresh": {
        const feed = await lockFeed(tx, userId, clock);
        if (!feed.allowed) return 409;
        const current = await tx.feedTaste.findMany({ where: { userId }, select: { kind: true, value: true } });
        const missing = undo.chips.filter(c => !current.some(row => row.kind === c.kind && row.value === c.value));
        await tx.feedTaste.createMany({ data: missing.map(chip => ({ ...chip, userId })), skipDuplicates: true });
        await tx.goodPickAsked.createMany({ data: undo.asked.map(ask => ({ ...ask, userId })), skipDuplicates: true });
        await tx.user.update({ where: { id: userId }, data: { feedResetAt: undo.resetAt } });
        break;
      }
      default:
        return 404;
    }
    await tx.commandReceipt.update({
      where: { userId_id: { userId, id } },
      data: { undoneAt: new Date(clock.epochMs()) },
    });
    return { result };
  });
}

/**
 * Holds the accounts a decision about a post may tell. Call it before the post is locked: everyone takes an account first and
 * then its posts, as deleting an account does. Telling someone names their account, which takes this same lock on it, so taken
 * after the post it could wait for a deletion that waits for the post. An account on its way out is told nothing about a report.
 */
export async function holdTold(tx: Tx, { writer, reporters }: Whose): Promise<void> {
  await tx.$queryRaw`SELECT id FROM "User" WHERE id = ANY(${[writer, ...reporters]}) AND status = 'active' ORDER BY id FOR KEY SHARE`;
}
/** Whether someone reported a post after `held` was read and before the post was locked, so nobody holds their account. */
export const reportedSince = (held: Whose | undefined, now: Whose) =>
  now.reporters.some(id => !held?.reporters.includes(id));

export async function recordOutcomes(
  tx: Tx,
  reporterIds: readonly string[],
  kind: ReportOutcomeKind,
  outcome: ReportOutcomeResult,
  at: Date,
  excludeUserId?: string,
): Promise<void> {
  const ids = new Set(reporterIds);
  if (excludeUserId) ids.delete(excludeUserId);
  if (!ids.size) return;
  const active = await tx.user.findMany({ where: { id: { in: [...ids] }, status: "active" }, select: { id: true } });
  if (active.length)
    await tx.reportOutcome.createMany({
      data: active.map(({ id: userId }) => ({ userId, kind, outcome, decidedAt: at })),
    });
}

export async function sweepCommands(clock = systemClock) {
  const now = clock.epochMs();
  const old = { lt: new Date(now - 90 * 86_400_000) };
  await prisma().reportOutcome.deleteMany({ where: { decidedAt: old } });
  await inBatches(
    () => prisma().$executeRaw`
    DELETE FROM "ModerationNotice" WHERE id IN (
      SELECT id FROM "ModerationNotice" WHERE at < ${old.lt} ORDER BY at LIMIT ${BATCH} FOR UPDATE SKIP LOCKED
    )`,
  );
  const before = new Date(now - 86_400_000);
  return inBatches(
    () => prisma().$executeRaw`
    DELETE FROM "CommandReceipt" WHERE "madeAt" < ${before} AND ("userId", id) IN (
      SELECT "userId", id FROM "CommandReceipt" WHERE "madeAt" < ${before}
      ORDER BY "madeAt" LIMIT ${BATCH} FOR UPDATE SKIP LOCKED
    )`,
  );
}

const BATCH = 500;
/** Runs a delete of at most a batch until one comes back short, so no one statement holds many rows. */
async function inBatches(run: () => Promise<number>) {
  for (let removed = 0; ;) {
    const count = await run();
    removed += count;
    if (count < BATCH) return removed;
  }
}

export async function markCounts(gameIds: readonly string[]) {
  const rows = await prisma().gameMark.groupBy({
    by: ["gameId", "kind"],
    where: { gameId: { in: [...gameIds] }, user: { status: "active" } },
    _count: true,
  });
  const counts = new Map(gameIds.map(id => [id, { likes: 0, saves: 0, reposts: 0 }]));
  for (const row of rows) counts.get(row.gameId)![`${row.kind}s`] = row._count;
  return counts;
}

export async function marksOf(viewerId: string | null, games: readonly { id: string }[]) {
  const gameIds = games.map(game => game.id);
  const [counts, mine] = await Promise.all([
    markCounts(gameIds),
    viewerId
      ? prisma().gameMark.findMany({
          where: { userId: viewerId, gameId: { in: gameIds } },
          select: { gameId: true, kind: true },
        })
      : [],
  ]);
  return clipMarks(games, counts, mine);
}

export async function friendLikesOf(viewerId: string | null, gameIds: readonly string[], clock = systemClock) {
  const likes = new Map<string, { faces: { name: string; photoKey: string | null }[]; more: number }>();
  if (!viewerId || !gameIds.length) return likes;
  const [{ muted }, rows] = await Promise.all([
    apartOf(viewerId),
    prisma().gameMark.findMany({
      where: {
        kind: "like",
        gameId: { in: [...gameIds] },
        user: {
          status: "active",
          ...notApart(viewerId),
          makerPage: { listed: true },
          followers: { some: { followerId: viewerId } },
          follows: { some: { makerId: viewerId } },
          studio: null,
        },
      },
      select: {
        gameId: true,
        userId: true,
        user: { select: { adultOn: true, makerPage: { select: { name: true, photoKey: true } } } },
      },
      orderBy: [{ madeAt: "desc" }, { id: "desc" }],
    }),
  ]);
  for (const { gameId, userId, user } of rows) {
    if (muted.has(userId)) continue;
    const entry = likes.get(gameId) ?? { faces: [], more: 0 };
    const page = user.makerPage!;
    if (entry.faces.length === 3) entry.more++;
    else entry.faces.push({ name: page.name, photoKey: isAdultOn(user.adultOn, clock) ? page.photoKey : null });
    likes.set(gameId, entry);
  }
  return likes;
}

export async function followedMakerIds(followerId: string, makerIds?: readonly string[]) {
  const rows = await prisma().makerFollow.findMany({
    where: {
      followerId,
      makerId: makerIds && { in: [...makerIds] },
      maker: { status: "active", makerPage: { listed: true } },
    },
    orderBy: [{ followedAt: "desc" }, { id: "desc" }],
    select: { makerId: true },
  });
  return rows.map(row => row.makerId);
}

export async function followedAmong(followerId: string, makerIds: readonly string[]) {
  return new Set(await followedMakerIds(followerId, makerIds));
}

const tile = { id: true, slug: true, name: true, oneLine: true, releasedAt: true, makerUserId: true } as const;

export function markedGames(viewer: Player, kind: Mark) {
  return prisma().gameMark.findMany({
    where: { userId: viewer.userId, kind, game: visible(viewer) },
    select: { madeAt: true, game: { select: tile } },
    orderBy: [{ madeAt: "desc" }, { id: "desc" }],
  });
}

export function wishlistOf(viewer: Player) {
  return prisma().wishlist.findMany({
    where: { userId: viewer.userId, game: visible(viewer) },
    select: { addedAt: true, game: { select: tile } },
    orderBy: [{ game: { releasedAt: "asc" } }, { id: "desc" }],
  });
}

export async function gameActions(userId: string, gameId: string) {
  const where = { userId, gameId };
  const following = await prisma().gameFollow.count({ where });
  const wishlisted = await prisma().wishlist.count({ where });
  return { following: !!following, wishlisted: !!wishlisted };
}

export function chipsOf(viewer: Player) {
  return prisma().feedTaste.findMany({
    where: { userId: viewer.userId, OR: [{ game: null }, { game: visible(viewer) }] },
    select: {
      id: true,
      value: true,
      kind: true,
      direction: true,
      game: { select: { name: true } },
      maker: { select: { makerPage: { select: { name: true } } } },
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
  });
}

export async function gameTaste(viewer: Player, slug: string) {
  const game = await actionRepository().game(viewer, slug);
  if (!game) return null;
  const chips = await prisma().feedTaste.findMany({
    where: { userId: viewer.userId, value: { in: [game.id, game.makerUserId, ...game.moods, ...game.genres] } },
    select: { value: true, direction: true, kind: true },
  });
  return { rows: tasteRows(game, chips) };
}

// It looks only at whether the game is out: whoever calls it shows the answer only after gamePage has checked the viewer's age. Never expose an unlisted handle or a user id.
export async function pageActions(slug: string, viewer: Player | null | undefined) {
  const where = { userId: viewer?.userId ?? { in: [] } };
  const game = await prisma().game.findFirst({
    where: { slug, state: "live" },
    select: {
      makerUserId: true,
      maker: {
        select: {
          status: true,
          makerPage: { select: { handle: true, listed: true } },
          _count: { select: { followers: { where: { followerId: where.userId } } } },
        },
      },
      _count: {
        select: { gameFollows: { where }, wishlist: { where }, marks: { where: { ...where, kind: "repost" } } },
      },
    },
  });
  if (!game) return null;
  const { maker, _count } = game;
  return {
    own: isTheirs(viewer, game.makerUserId),
    handle: maker.status === "active" && maker.makerPage?.listed ? maker.makerPage.handle : null,
    following: !!maker._count.followers,
    updates: !!_count.gameFollows,
    wishlisted: !!_count.wishlist,
    reposted: !!_count.marks,
  };
}
