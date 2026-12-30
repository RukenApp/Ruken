import { apartOf, apartSql, notApart, relationTo } from "../people/people.ts";
import { systemClock } from "../../lib/clock.ts";
import { prisma } from "../../lib/server/db.ts";
import { Prisma } from "../../lib/server/generated/prisma/client.ts";
import type { Looker } from "../../lib/server/looker.ts";
import { createRateLimiter } from "../../lib/server/rate-limit.ts";
import { whole } from "../../lib/whole.ts";
import { isTheirs, isAdultOn, selvesOf } from "../accounts/accounts.ts";
import {
  decided,
  decideReported,
  fingerprint,
  hiddenAs,
  holdTold,
  ownOf,
  receipted,
  recordOutcomes,
  waitingSince,
  type Decider,
  type HiddenResult,
  type Player,
  type Refusal,
  type Result,
  type Whose,
} from "../actions/actions.ts";
import { mayReadReports } from "../checks/checks.ts";
import { wordsLocked } from "../childsafety/childsafety.ts";
import { visibleAges } from "../games/games.ts";
import { playedSecondsOf } from "../play/play.ts";
import { appendRecord, closeFlag, wantLook } from "../record/record.ts";
import type { PostKind, ReportReason, ReviewChange, ReviewPage, ReviewRepository, ScoreSince } from "./ports.ts";
import { reportLimit } from "./reports.ts";
import { minimumSeconds } from "./rules.ts";
import { reviewScore } from "./score.ts";

type Tx = Prisma.TransactionClient;
type Effect = Refusal | { result: Result };
const active = { user: { status: "active" } } as const;
const up = { hiddenAt: null, ...active };
const live = { state: "live" as const, livePullId: { not: null } };
const visible = (viewer: Player | null) => ({
  ...live,
  ageRating: { in: visibleAges(viewer) },
});

/** What saves words is given the `looker` that will look at them. Without one, nothing is written down to look at. */
export function reviewRepository(
  clock = systemClock,
  looker: Pick<Looker, "name"> = { name: "off" },
): ReviewRepository {
  return {
    game: (viewer, slug) => prisma().game.findFirst({ where: { slug, ...visible(viewer) }, select: { id: true } }),
    async save(viewer, id, change) {
      const { userId } = viewer;
      const { kind, ...fields } = change;
      // Who pressed is not part of what was asked, so a job that changes between two tries is still one press.
      const asked =
        "by" in fields ? { post: fields.post, reviewId: fields.reviewId, decision: fields.decision } : fields;
      const limiter = createRateLimiter(prisma(), clock);
      const limit =
        kind === "report-review"
          ? () => reportLimit(limiter, userId)
          : kind === "review"
            ? () => limiter.hit(`api:review:${userId}`, { max: 10, windowMs: 3_600_000 })
            : undefined;
      // Read beats before opening the receipt transaction, which holds a connection of its own.
      const played = change.kind === "review" && change.input ? await playedSecondsOf(userId, change.gameId) : null;
      const muted = kind === "review" || kind === "moderate-review" ? [] : [...(await apartOf(userId)).muted];
      let canReport = true;
      if (change.kind === "report-review" && change.post === "answer") {
        const row = await prisma().playerReview.findUnique({
          where: { id: change.reviewId },
          select: { userId: true, game: { select: { makerUserId: true } }, answer: { select: { userId: true } } },
        });
        canReport =
          !!row?.answer &&
          (row.game.makerUserId === userId || (await answerVisibility(userId)(row.userId, row.answer.userId)));
      }
      return receipted(
        { userId, id, kind, fingerprint: await fingerprint(kind, asked), limit },
        async (tx, now) => {
          if (!canReport) return 404;
          const turn = { tx, viewer, now, looker };
          return change.kind === "review" ? saveReview(turn, change, played) : onPost(turn, change, muted);
        },
        clock,
      );
    },
  };
}

function revision(now: Date, prior: { changedAt: Date } | null) {
  return prior && prior.changedAt >= now ? new Date(prior.changedAt.getTime() + 1) : now;
}

/** What every change to a review is made with. */
interface Turn {
  tx: Tx;
  viewer: Player;
  now: Date;
  looker: Pick<Looker, "name">;
}
type Of<Kind extends ReviewChange["kind"]> = Extract<ReviewChange, { kind: Kind }>;

/** Writes, changes or deletes this person's own review of a game. */
async function saveReview(
  { tx, viewer, now, looker }: Turn,
  { gameId, input }: Of<"review">,
  played: Awaited<ReturnType<typeof playedSecondsOf>> | null,
): Promise<Effect> {
  const { userId } = viewer,
    game = await tx.game.findFirst({ where: { id: gameId, ...visible(viewer) }, select: { makerUserId: true } });
  if (!game) return 404;
  if (isTheirs(viewer, game.makerUserId)) return 403;
  // Serialize even two first writes, when there is no review row to lock yet.
  await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR NO KEY UPDATE`;
  await tx.$queryRaw`SELECT id FROM "PlayerReview" WHERE "gameId" = ${gameId} AND "userId" = ${userId} FOR UPDATE`;
  const where = { gameId_userId: { gameId, userId } };
  const prior = await tx.playerReview.findUnique({
    where,
    select: { hiddenAt: true, changedAt: true, words: true },
  });
  if (!input) {
    await tx.playerReview.deleteMany({ where: { gameId, userId } });
    return { result: { deleted: true } };
  }
  if (prior?.hiddenAt) return 404;
  if (!played || played.seconds < minimumSeconds) return 403;
  const data = { ...input, playedSeconds: played.seconds, changedAt: revision(now, prior) };
  const result = await tx.playerReview.upsert({
    where,
    update: data,
    select: { id: true },
    create: { ...data, userId, gameId, madeAt: now, fromPlaytest: played.playtestOnly },
  });
  // Words that were taken out are a change too: an answer about them is thrown away. Stars alone need no look.
  if (input.words || prior?.words)
    await wantLook(tx, looker, { kind: "review", thingId: result.id, personId: userId, at: now });
  return { result };
}

/** Changes something on a review that is there: a vote, the maker's answer, a report, or a person's decision on one. */
async function onPost(turn: Turn, change: Exclude<ReviewChange, { kind: "review" }>, muted: string[]): Promise<Effect> {
  const found = await lockReview(turn, change, muted);
  if (!found) return 404;
  if (change.kind === "helpful") return vote(turn, found, change);
  if (change.kind === "answer") return answerIt(turn, found, change);
  const { review, visibleAnswer } = found,
    post = change.post === "answer" ? visibleAnswer : review;
  if (!post) return 404;
  return change.kind === "report-review" ? report(turn, post, change) : moderate(turn, found, post, change);
}

/** Locks the review a change is about, and answers it as it is then. Nothing when this person can't reach it. */
async function lockReview({ tx, viewer }: Turn, change: Exclude<ReviewChange, { kind: "review" }>, muted: string[]) {
  const { userId } = viewer,
    { reviewId } = change;
  if (change.kind === "moderate-review" && !(await staff(tx, userId))) return null;
  const held = change.kind === "moderate-review" ? await holdPeople(tx, change.post, reviewId) : undefined;
  await tx.$queryRaw`SELECT id FROM "PlayerReview" WHERE id = ${reviewId} FOR UPDATE`;
  const review = await tx.playerReview.findFirst({
    where: {
      id: reviewId,
      ...up,
      ...(change.kind !== "moderate-review" && {
        OR: [
          { user: { ...notApart(userId), id: { notIn: muted } } },
          ...(change.kind === "report-review" ? [{ game: { makerUserId: userId } }] : []),
        ],
      }),
      ...(change.kind === "report-review" && change.gameId && { gameId: change.gameId }),
      game: change.kind === "moderate-review" ? live : visible(viewer),
    },
    select: {
      userId: true,
      changedAt: true,
      game: { select: { slug: true, makerUserId: true } },
      answer: { select: { userId: true, changedAt: true, hiddenAt: true, user: { select: { status: true } } } },
    },
  });
  if (!review) return null;
  const { answer } = review;
  return {
    review,
    held,
    visibleAnswer: answer && !answer.hiddenAt && answer.user.status === "active" ? answer : null,
  };
}
type Found = NonNullable<Awaited<ReturnType<typeof lockReview>>>;
/** A review or its answer, whichever a change is about. */
type Target = Pick<Found["review"], "userId" | "changedAt">;

async function vote(
  { tx, viewer: { userId }, now }: Turn,
  { review }: Found,
  { reviewId, vote }: Of<"helpful">,
): Promise<Effect> {
  if (review.userId === userId) return 403;
  const key = { reviewId, userId };
  const data = { helpful: vote === "yes", votedAt: now };
  if (vote === null) await tx.reviewVote.deleteMany({ where: key });
  else await tx.reviewVote.upsert({ where: { reviewId_userId: key }, create: { ...key, ...data }, update: data });
  const counts = await tx.reviewVote.groupBy({ by: ["helpful"], where: { reviewId, ...active }, _count: true });
  const yes = counts.find(row => row.helpful)?._count ?? 0,
    no = counts.find(row => !row.helpful)?._count ?? 0;
  await tx.playerReview.update({ where: { id: reviewId }, data: { yesCount: yes, noCount: no } });
  return { result: { yes, no, voted: vote !== null } };
}

async function answerIt(
  { tx, viewer: { userId }, now, looker }: Turn,
  { review, visibleAnswer }: Found,
  { reviewId, game, words }: Of<"answer">,
): Promise<Effect> {
  const { answer } = review;
  if (review.game.slug !== game || review.game.makerUserId !== userId || (answer && !visibleAnswer)) return 404;
  // The answer is the maker's. One from before the game moved into a studio becomes the studio's once it changes it.
  const data = { words, changedAt: revision(now, answer) };
  await tx.reviewAnswer.upsert({
    where: { reviewId },
    create: { ...data, reviewId, userId, madeAt: now },
    update: { ...data, userId },
  });
  await wantLook(tx, looker, { kind: "answer", thingId: reviewId, personId: userId, at: now });
  return { result: { id: reviewId } };
}

async function report(
  { tx, viewer: { userId }, now }: Turn,
  target: Target,
  { reviewId, post, report }: Of<"report-review">,
): Promise<Effect> {
  if (target.userId === userId) return 403;
  const key = { userId, reviewId, onAnswer: post === "answer" };
  if (!report) await tx.reviewReport.deleteMany({ where: key });
  else
    await tx.reviewReport.upsert({
      where: { userId_reviewId_onAnswer: key },
      select: { id: true },
      create: { ...key, ...report, madeAt: now, changedAt: now },
      update: { ...report, changedAt: now },
    });
  return { result: { reported: !!report } };
}

async function moderate(
  { tx, now }: Turn,
  { review, held }: Found,
  { userId, changedAt }: Target,
  { reviewId, post, decision, by }: Of<"moderate-review">,
): Promise<Effect> {
  const onAnswer = post === "answer",
    writers = { review: review.userId, answer: review.answer?.userId };
  return decideReported(tx, {
    by,
    decision,
    at: now,
    post: { kind: post, thingId: reviewId, userId, changedAt },
    held,
    whose: await whoseReview(post, reviewId, tx),
    reports: () => tx.reviewReport.count({ where: { reviewId, onAnswer, ...active } }),
    hide: data =>
      onAnswer
        ? tx.reviewAnswer.update({ where: { reviewId }, data })
        : tx.playerReview.update({ where: { id: reviewId }, data }),
    close: down => closeReports(tx, post, reviewId, down, writers, now),
  });
}

/** Holds everyone a decision on a review or its answer may tell, before the review is locked, and answers whose it was then. */
async function holdPeople(tx: Tx, kind: PostKind, id: string) {
  const whose = (await whoseReviews([{ kind, id }], tx)).get(kind + " " + id);
  if (whose) await holdTold(tx, whose);
  return whose;
}

/** Closes a post's reports, tells who made them, and answers how many. A review taken down closes those on its answer too. */
async function closeReports(
  tx: Tx,
  kind: PostKind,
  reviewId: string,
  hidden: boolean,
  writers: Partial<Record<PostKind, string>>,
  now: Date,
) {
  const onAnswer = kind === "answer",
    where = { reviewId, onAnswer: hidden && !onAnswer ? undefined : onAnswer };
  const reports = await tx.reviewReport.findMany({ where, select: { userId: true, onAnswer: true } });
  const primary = new Set(reports.filter(r => r.onAnswer === onAnswer).map(r => r.userId));
  await recordOutcomes(tx, [...primary], kind, hidden ? "taken_down" : "left_up", now, writers[kind]);
  if (hidden && !onAnswer) {
    const others = reports.filter(r => r.onAnswer && !primary.has(r.userId));
    await recordOutcomes(
      tx,
      others.map(r => r.userId),
      "answer",
      "taken_down",
      now,
      writers.answer,
    );
  }
  return (await tx.reviewReport.deleteMany({ where })).count;
}

/**
 * Hides a reported review or answer until a person looks, and answers who wrote it. It hides nothing, and answers null, once
 * it is hidden already, its words have changed since `changedAt`, or no report on it from before `at`, when the AI read it, is
 * open. A person who left it up closed those, so a newer one is for a person. What a look at a new post found needs no report
 * (`found`), and is hidden wherever its game or its writer stands by now. Then the caller has held the accounts it needs, and
 * knows what staff said of the post.
 */
export async function hideReview(
  tx: Tx,
  kind: PostKind,
  id: string,
  changedAt: Date,
  reason: ReportReason,
  at: Date,
  found = false,
): Promise<string | null> {
  const onAnswer = kind === "answer";
  if (!found) await holdPeople(tx, kind, id);
  await tx.$queryRaw`SELECT id FROM "PlayerReview" WHERE id = ${id} FOR UPDATE`;
  const shown = { hiddenAt: null },
    notHidden = onAnswer ? { answer: shown } : shown;
  const reported = {
    ...up,
    game: live,
    ...(onAnswer && { answer: up }),
    reports: { some: { onAnswer, ...active, madeAt: { lte: at } } },
  };
  const review = await tx.playerReview.findFirst({
    where: { id, ...(found ? notHidden : reported) },
    select: { userId: true, changedAt: true, answer: { select: { userId: true, changedAt: true } } },
  });
  const post = onAnswer ? review?.answer : review;
  if (!post || +post.changedAt !== +changedAt) return null;
  const data = { hiddenAt: at, hiddenById: null, hiddenReason: reason };
  if (onAnswer) await tx.reviewAnswer.update({ where: { reviewId: id }, data });
  else await tx.playerReview.update({ where: { id }, data });
  return post.userId;
}

/**
 * A person's decision on a post nobody but the AI has hidden: it stays hidden, as if they had taken it down, or it shows again.
 * Either way its reports close. While the Owner has a case about its words, it is theirs alone: `gone`. The caller holds its open
 * row in Held, and nothing else may call this. Answers who wrote it, and why it was hidden.
 */
export async function decideHiddenReview(
  tx: Tx,
  by: Decider,
  kind: PostKind,
  id: string,
  keep: boolean,
  at: Date,
): Promise<HiddenResult> {
  const onAnswer = kind === "answer",
    mark = { userId: true, changedAt: true, hiddenAt: true, hiddenById: true, hiddenReason: true } as const;
  // Nobody can report a hidden post, so these are all of them.
  await holdPeople(tx, kind, id);
  await tx.$queryRaw`SELECT id FROM "PlayerReview" WHERE id = ${id} FOR UPDATE`;
  const review = await tx.playerReview.findUnique({ where: { id }, select: { ...mark, answer: { select: mark } } });
  const post = onAnswer ? review?.answer : review;
  if (!review || !post?.hiddenAt || post.hiddenById || (await wordsLocked({ kind, id }, tx))) return "gone";
  const press = await decided(tx, by, await whoseReview(kind, id, tx));
  if (!press) return "own";
  const data = keep ? { hiddenById: by.actorId } : { hiddenAt: null, hiddenReason: null };
  if (onAnswer) await tx.reviewAnswer.update({ where: { reviewId: id }, data });
  else await tx.playerReview.update({ where: { id }, data });
  const reports = await closeReports(tx, kind, id, keep, { review: review.userId, answer: review.answer?.userId }, at);
  await closeFlag(
    tx,
    { kind, thingId: id, changedAt: post.changedAt },
    keep ? "kept_hidden" : "put_back",
    by.actorId,
    at,
  );
  await appendRecord(tx, {
    actor: "person",
    ...press,
    at,
    action: keep ? "held.keep_hidden" : "held.put_back",
    room: "held",
    subjectKind: kind,
    subjectId: id,
    detail: { reports, ...(keep && { reason: post.hiddenReason! }) },
  });
  return { writer: post.userId, reason: post.hiddenReason! };
}

/** Shows a review or an answer that was taken down, in the transaction of the second look, which holds its row. */
export async function undoHidden(tx: Tx, kind: PostKind, reviewId: string) {
  const data = { hiddenAt: null, hiddenById: null, hiddenReason: null };
  if (kind === "answer") await tx.reviewAnswer.update({ where: { reviewId }, data });
  else await tx.playerReview.update({ where: { id: reviewId }, data });
}

/**
 * Everyone each post is about, by its kind and id. One that is gone isn't here. A review taken down closes the reports on its
 * answer too, so for a review they count.
 */
export async function whoseReviews(
  posts: { kind: PostKind; id: string }[],
  db: Tx = prisma(),
): Promise<Map<string, Whose>> {
  const rows = await db.playerReview.findMany({
    where: { id: { in: posts.map(({ id }) => id) } },
    select: {
      id: true,
      userId: true,
      game: { select: { makerUserId: true } },
      answer: { select: { userId: true } },
      reports: { select: { userId: true, onAnswer: true } },
    },
  });
  const of = (reports: { userId: string }[], writer: string, maker: string): Whose => ({
    writer,
    reporters: reports.map(report => report.userId),
    maker,
  });
  return new Map(
    rows.flatMap(({ id, userId, game: { makerUserId }, answer, reports }) => [
      ["review " + id, of(reports, userId, makerUserId)] as const,
      ...(answer
        ? [
            [
              "answer " + id,
              of(
                reports.filter(({ onAnswer }) => onAnswer),
                answer.userId,
                makerUserId,
              ),
            ] as const,
          ]
        : []),
    ]),
  );
}
export async function whoseReview(kind: PostKind, id: string, db?: Tx): Promise<Whose> {
  const whose = (await whoseReviews([{ kind, id }], db)).get(kind + " " + id);
  if (!whose) throw new Error("the " + kind + " is gone");
  return whose;
}

async function staff(tx: Tx, userId: string) {
  const roles = await tx.staffAssignment.findMany({ where: { userId, ...active }, select: { role: true } });
  return mayReadReports(roles.map(row => row.role));
}

const author = {
  select: { name: true, adultOn: true, makerPage: { select: { photoKey: true, listed: true } } },
} as const;
const dates = { madeAt: true, changedAt: true } as const;

// A maker may have answered every card. Read their incoming restrictions once.
function answerVisibility(viewer: string | null) {
  const makers = new Map<string, Promise<ReadonlySet<string> | null>>();
  async function restrictions(maker: string) {
    const relation = await relationTo(viewer, maker);
    if (relation.blocked || relation.blockedMe || relation.muted) return null;
    return (await apartOf(maker)).restrictedBy;
  }
  return async (writer: string, maker: string) => {
    if (viewer === maker) return true;
    if (!makers.has(maker)) makers.set(maker, restrictions(maker));
    const owners = await makers.get(maker);
    if (!owners || owners.has(writer)) return false;
    // A full incoming set may have been truncated.
    return owners.size < 5000 || !(await relationTo(writer, maker)).restricted;
  };
}

export function reviewsOf(viewer: Player | null, slug: string, page: ReviewPage, clock = systemClock) {
  return reviewPage(viewer, slug, page, clock, false);
}

async function reviewPage(
  viewer: Player | null,
  slug: string,
  page: ReviewPage,
  clock: typeof systemClock,
  studio: boolean,
) {
  const reader = studio ? null : (viewer?.userId ?? null);
  const { muted } = await apartOf(reader);
  return prisma()
    .$transaction(
      async tx => {
        const game = await tx.game.findFirst({ where: { slug, ...visible(viewer) }, select: { id: true } });
        if (!game) return null;
        const gameId = game.id;
        const groups = await tx.playerReview.groupBy({
          by: ["stars", "tellAFriend", "fromPlaytest"],
          where: { gameId, ...up },
          _count: true,
        });
        const { sort, cursor } = page;
        // Resolve a cursor only within this game's visible, sorted set.
        const ids = await tx.$queryRaw<{ id: string }[]>(Prisma.sql`
      WITH ranked AS (
        SELECT r.id, row_number() OVER (ORDER BY
          CASE WHEN ${sort} = 'helpful' THEN r."yesCount" - r."noCount" END DESC,
          CASE WHEN ${sort} = 'lowest' THEN r.stars END, r."madeAt" DESC, r.id) AS position
        FROM "PlayerReview" r JOIN "User" u ON u.id = r."userId"
        WHERE r."gameId" = ${gameId} AND r."hiddenAt" IS NULL AND u.status = 'active'
          AND ${apartSql(reader, Prisma.sql`u.id`)} AND u.id <> ALL(${[...muted]}::text[])
          AND (${sort} <> 'playtest' OR r."fromPlaytest")
      )
      SELECT id FROM ranked WHERE ${cursor}::text IS NULL OR position > (SELECT position FROM ranked WHERE id = ${cursor})
      ORDER BY position LIMIT 11`);
        const selected = ids.slice(0, 10).map(row => row.id);
        const rows = await tx.playerReview.findMany({
          where: {
            gameId,
            ...active,
            OR: [{ id: { in: selected }, hiddenAt: null }, ...(viewer ? [{ userId: viewer.userId }] : [])],
          },
          select: {
            id: true,
            userId: true,
            user: author,
            hiddenAt: true,
            hiddenById: true,
            stars: true,
            words: true,
            ...dates,
            tellAFriend: true,
            showsPlayed: true,
            playedSeconds: true,
            fromPlaytest: true,
            yesCount: true,
            noCount: true,
            votes: { where: { userId: viewer?.userId ?? "", ...active }, select: { helpful: true } },
            answer: {
              select: {
                userId: true,
                words: true,
                ...dates,
                hiddenAt: true,
                hiddenById: true,
                user: { select: { status: true, name: true } },
              },
            },
          },
        });
        return { rows, selected, groups, ids };
      },
      { isolationLevel: "RepeatableRead" },
    )
    .then(async snapshot => {
      if (!snapshot) return null;
      const { rows, selected, groups, ids } = snapshot;
      const shown = answerVisibility(reader);
      const cards = await Promise.all(
        rows.map(
          async ({
            user,
            userId,
            hiddenAt,
            hiddenById,
            words,
            votes,
            answer,
            playedSeconds,
            yesCount,
            noCount,
            ...row
          }) => {
            const mine = viewer?.userId === userId,
              hidden = hiddenAs({ hiddenAt, hiddenById }),
              under = answer ? hiddenAs(answer) : false;
            return {
              ...row,
              words: hidden === "checking" ? null : words,
              mine,
              hidden,
              name: user.name,
              photo: user.makerPage?.listed && isAdultOn(user.adultOn, clock) ? user.makerPage.photoKey : null,
              playedSeconds: row.showsPlayed || mine ? playedSeconds : null,
              yes: yesCount,
              no: noCount,
              voted: votes[0] ? (votes[0].helpful ? "yes" : "no") : null,
              answer:
                answer &&
                answer.user.status === "active" &&
                (!answer.hiddenAt || viewer?.userId === answer.userId) &&
                (studio || (await shown(userId, answer.userId)))
                  ? {
                      hidden: under,
                      name: answer.user.name,
                      words: under === "checking" ? "" : answer.words,
                      madeAt: answer.madeAt,
                      changedAt: answer.changedAt,
                    }
                  : null,
            };
          },
        ),
      );
      return {
        score: reviewScore(groups),
        mine: cards.find(card => card.mine) ?? null,
        reviews: selected.map(id => cards.find(card => card.id === id)!),
        cursor: ids.length > 10 ? selected[9] : null,
      };
    });
}

export async function makerReviews(viewer: Player, game: string, cursor: string | null = null, clock = systemClock) {
  const row = await prisma().game.findFirst({
    where: { slug: game, makerUserId: viewer.userId, ...visible(viewer) },
    select: { slug: true },
  });
  return row ? reviewPage(viewer, row.slug, { sort: "newest", cursor }, clock, true) : null;
}

/** What a game's room list says of its reviews. `fresh` came since a moment and its maker hasn't answered it. */
export async function makerReviewTally(gameId: string, since: Date) {
  const [groups, fresh] = await Promise.all([
    prisma().playerReview.groupBy({
      by: ["stars", "tellAFriend", "fromPlaytest"],
      where: { gameId, ...up },
      _count: true,
    }),
    prisma().playerReview.count({ where: { gameId, ...up, madeAt: { gte: since }, answer: { is: null } } }),
  ]);
  const { mean, count } = reviewScore(groups);
  return { mean, count, fresh };
}

/**
 * A game's score as its page says it, how many reviews came since `start`, and what the score was before. That is null when an older review
 * was changed or hidden since, because nobody kept what it said.
 */
export async function scoreSince(gameId: string, start: Date | null): Promise<ScoreSince> {
  const db = prisma(),
    by = (since?: Prisma.DateTimeFilter) =>
      db.playerReview.groupBy({
        by: ["stars", "tellAFriend", "fromPlaytest"],
        where: { gameId, ...up, madeAt: since },
        _count: true,
      });
  const now = reviewScore(await by());
  if (!start) return { score: now.mean, before: null, fresh: null, all: now.count };
  const [earlier, moved] = await Promise.all([
    by({ lt: start }),
    db.playerReview.count({
      where: { gameId, madeAt: { lt: start }, OR: [{ changedAt: { gte: start } }, { hiddenAt: { gte: start } }] },
    }),
  ]);
  const before = reviewScore(earlier);
  return { score: now.mean, before: moved ? null : before.mean, fresh: now.count - before.count, all: now.count };
}

const snippet = (words: string) => [...words].slice(0, 100).join("");

export async function reportedReviews(userId: string) {
  if (!(await staff(prisma(), userId))) return null;
  const rows = await prisma().playerReview.findMany({
    where: { ...up, reports: { some: active }, game: live },
    select: {
      id: true,
      words: true,
      stars: true,
      userId: true,
      changedAt: true,
      game: { select: { slug: true, name: true, makerUserId: true } },
      answer: {
        select: { words: true, hiddenAt: true, userId: true, changedAt: true, user: { select: { status: true } } },
      },
      reports: { where: active, select: { onAnswer: true, userId: true, madeAt: true } },
    },
  });
  const selves = await selvesOf(userId);
  return rows.flatMap(({ id, game: { makerUserId, ...game }, words, stars, answer, reports, ...review }) => {
    const by = (rows: typeof reports) => ({ reporters: rows.map(report => report.userId), maker: makerUserId });
    const answers = reports.filter(r => r.onAnswer),
      reviews = reports.filter(r => !r.onAnswer);
    return [
      ...(reviews.length
        ? [
            {
              kind: "review" as const,
              id,
              game,
              stars,
              words: words === null ? null : snippet(words),
              ...waitingSince(reviews),
              version: review.changedAt.toISOString(),
              own: ownOf({ writer: review.userId, ...by(reports) }, selves),
            },
          ]
        : []),
      ...(answers.length && whole(answer, "user") && !answer.hiddenAt && answer.user.status === "active"
        ? [
            {
              kind: "answer" as const,
              id,
              game,
              stars: null,
              words: snippet(answer.words),
              ...waitingSince(answers),
              version: answer.changedAt.toISOString(),
              own: ownOf({ writer: answer.userId, ...by(answers) }, selves),
            },
          ]
        : []),
    ];
  });
}

export async function reviewCase(userId: string, kind: PostKind, id: string) {
  if (!(await staff(prisma(), userId))) return null;
  const onAnswer = kind === "answer";
  const row = await prisma().playerReview.findFirst({
    where: { id, ...up, ...(onAnswer ? { answer: up } : {}), game: live },
    select: {
      words: true,
      stars: true,
      changedAt: true,
      user: { select: { name: true } },
      game: { select: { slug: true, name: true } },
      answer: { select: { words: true, changedAt: true, user: { select: { name: true } } } },
      reports: {
        where: { onAnswer, ...active },
        select: { reason: true, note: true, changedAt: true },
        orderBy: { changedAt: "asc" },
      },
    },
  });
  if (!row?.reports.length) return null;
  const post = onAnswer ? row.answer! : row;
  return {
    id,
    kind,
    game: row.game,
    words: post.words,
    stars: onAnswer ? null : row.stars,
    writer: post.user.name,
    version: post.changedAt.toISOString(),
    reports: row.reports.map(({ reason, note, changedAt }) => ({ reason, note, at: changedAt.toISOString() })),
  };
}
