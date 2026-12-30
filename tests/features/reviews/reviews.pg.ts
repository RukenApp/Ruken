import { setLimit } from "../../../src/features/people/people.ts";
import { afterAll, beforeAll, expect, it } from "bun:test";
import { GAMES, MAKERS, MEMBERS, REVIEWS, STAFF, seed } from "../../../scripts/seed-preview.ts";
import { beginDeletion, cancelDeletion } from "../../../src/features/accounts/repository.ts";
import {
  answerReview,
  makerReviews,
  makerReviewTally,
  moderateReview,
  readDecision,
  reportedReviews,
  reviewCase,
  reviewRepository,
  reviewsOf,
} from "../../../src/features/reviews/reviews.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { PUT, DELETE } from "../../../src/routes/api/games/[slug]/review/+server.ts";
import { GET } from "../../../src/routes/api/games/[slug]/reviews/+server.ts";
import { PUT as helpful } from "../../../src/routes/api/reviews/[review=id]/helpful/+server.ts";
import * as report from "../../../src/routes/api/reviews/[review=id]/report/+server.ts";
import * as answer from "../../../src/routes/api/reviews/[review=id]/answer/report/+server.ts";
import type { PrismaClient } from "../../support/generated/prisma/client.ts";
import { pressBy } from "../../support/press.ts";
import { TestClock } from "../../support/test-clock.ts";
import { countsInView } from "../accounts/counts-in-view.pg.ts";
import { createUser } from "../accounts/create-user.ts";
import { scoreSince } from "../../../src/features/reviews/reviews.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";
import { key } from "../actions/handlers.ts";

let database: TestDatabase;
const db = () => database.prisma;
const handle = databasePerRequest(db, () => {});
const inside = async (work: () => Promise<void>) =>
  handle({
    event: {} as never,
    resolve: async () => {
      await work();
      return new Response();
    },
  });
const clock = new TestClock("2026-12-19T12:00:00Z");
const repo = reviewRepository(clock);
const { slug, id: gameId } = GAMES[0];
const one = MEMBERS[0].id,
  two = MEMBERS[1].id,
  teen = MEMBERS[2].id,
  maker = MAKERS[0].id;
const reviewId = REVIEWS[0].id;
const viewer = (userId: string) => ({ userId, ageBand: "adult" as const });
const page = (sort: "helpful" | "newest" | "lowest" | "playtest" = "helpful", cursor: string | null = null) =>
  reviewsOf(null, slug, { sort, cursor }, clock);

beforeAll(async () => {
  database = await startTestDatabase();
  await seed(db() as unknown as PrismaClient);
  // These moderation and ownership scenarios require mutually visible posts.
  const now = new Date(clock.epochMs());
  await db().$transaction(tx =>
    setLimit(tx, { userId: MEMBERS[0].id, otherId: MAKERS[0].id, kind: "mute", on: false, now }),
  );
}, 60000);
afterAll(async () => {
  await database?.stop();
});

async function call(
  handler: typeof PUT | typeof helpful | typeof GET | typeof report.PUT | typeof answer.PUT,
  userId: string | null,
  status: number,
  body?: object,
  review: string = reviewId,
  id = key(),
) {
  const url = new URL("https://example.test");
  const headers = new Headers({ origin: url.origin, "Idempotency-Key": id });
  if (body) headers.set("content-type", "application/json");
  const request = new Request(url, {
    method: handler === GET ? "GET" : body ? "PUT" : "DELETE",
    headers,
    body: body ? JSON.stringify(body) : handler === GET ? undefined : "unread",
  });
  const response = await handler({
    url,
    request,
    params: { slug, review },
    locals: { viewer: userId && viewer(userId), root: { looker: { name: "off" }, runInBackground: () => {} } },
  } as never);
  expect(response.status).toBe(status);
  expect(response.headers.get("cache-control")).toBe("no-store");
  if (status === 429) expect(Number(response.headers.get("retry-after"))).toBeGreaterThan(0);
  if (!body) expect(request.bodyUsed).toBe(false);
  return response;
}

it(
  "reads public scores, sorts, votes and hidden-free cards, with age checks on reads and writes",
  () =>
    inside(async () => {
      const result = await call(GET, null, 200);
      expect(await result.json()).toMatchObject({ score: { mean: 3.7, count: 3 }, mine: null });
      expect((await page())?.reviews[0]?.id).toBe(REVIEWS[1].id);
      expect((await page("newest"))?.reviews[0]?.id).toBe(REVIEWS[2].id);
      expect((await page("lowest"))?.reviews[0]?.stars).toBe(2);
      expect((await page("playtest"))?.reviews).toEqual([]);
      const hidden = REVIEWS[4].id;
      await call(helpful, one, 404, { vote: "yes" }, hidden);
      const night = await db().game.findUniqueOrThrow({ where: { id: "seed-game-night" } });
      const madeAt = new Date(clock.epochMs());
      const snippet = "a".repeat(99) + "🪁";
      const adult = await db().playerReview.create({
        data: {
          gameId: night.id,
          userId: one,
          words: snippet + "!",
          stars: 4,
          playedSeconds: 900,
          madeAt,
          changedAt: madeAt,
        },
      });
      expect(await reviewsOf(null, night.slug, { sort: "helpful", cursor: null })).toBeNull();
      expect(
        await repo.save({ userId: two, ageBand: "under18" }, key(), {
          kind: "helpful",
          reviewId: adult.id,
          vote: "yes",
        }),
      ).toBe(404);
      await call(report.PUT, two, 200, { reason: "other" }, adult.id);
      const staff = { userId: STAFF.id, ageBand: "under18" } as const;
      expect((await reportedReviews(staff.userId))?.find(row => row.id === adult.id)?.words).toBe(snippet);
      const reported = await reviewCase(staff.userId, "review", adult.id);
      expect(
        await moderateReview(
          repo,
          staff,
          key(),
          "review",
          adult.id,
          {
            action: "take-down",
            version: reported!.version,
            reason: "other",
          },
          pressBy(STAFF.id),
        ),
      ).toEqual({ result: { hidden: true } });
    }),
  30000,
);

it(
  "counts beats at 900, remembers the original playtest, protects faces and cascades a bodyless deletion",
  () =>
    inside(async () => {
      const input = { stars: 4, words: "private receipt test", showsPlayed: false };
      await call(PUT, maker, 403, input);
      await call(PUT, teen, 403, input);
      const writer = await createUser(db());
      const startedAt = new Date(clock.epochMs()),
        pullId = GAMES[0].pullId;
      const pass = await db().playPass.create({
        data: {
          id: "review-test".padEnd(22, "0"),
          gameId,
          pullId,
          userId: writer,
          madeAt: startedAt,
          expiresAt: new Date(clock.epochMs() + 3600000),
        },
      });
      async function basis(basis: "staff" | "own_game" | "playtest" | "member") {
        await db().playSession.create({
          data: {
            id: ("review-" + basis).padEnd(22, "0"),
            userId: writer,
            gameId,
            pullId,
            passId: pass.id,
            startedAt,
            basis,
            tokenHash: "a".repeat(64),
            beats: {
              create: Array.from({ length: 30 }, (_, i) => ({
                receivedAt: new Date(startedAt.getTime() + (i + 1) * 30000),
                attentive: true,
              })),
            },
          },
        });
      }
      for (const excluded of ["staff", "own_game"] as const) {
        await basis(excluded);
        await call(PUT, writer, 403, input);
      }
      await basis("playtest");
      const id = key();
      const result = (await (await call(PUT, writer, 200, input, reviewId, id)).json()) as { id: string };
      expect(await (await call(PUT, writer, 200, input, reviewId, id)).json()).toEqual(result);
      await call(PUT, writer, 409, { stars: 1 }, reviewId, id);
      expect(JSON.stringify(await db().commandReceipt.findMany({ where: { id } }))).not.toContain(input.words);
      const where = { id: result.id };
      expect(await db().playerReview.findUnique({ where })).toMatchObject({ playedSeconds: 900, fromPlaytest: true });
      await basis("member");
      await call(PUT, writer, 200, { ...input, stars: 5 });
      const edited = await db().playerReview.findUniqueOrThrow({ where });
      expect(edited.changedAt > edited.madeAt).toBe(true);
      await db().user.update({ where: { id: writer }, data: { adultOn: new Date("2032-01-01") } });
      await db().makerPage.create({
        data: {
          userId: writer,
          name: "Test",
          handle: "test-writer",
          listed: true,
          photoKey: "photos/5eed000000000002.jpg",
        },
      });
      expect((await page("playtest"))?.reviews[0]).toMatchObject({
        ...where,
        stars: 5,
        photo: null,
        playedSeconds: null,
      });
      await call(helpful, one, 200, { vote: "yes" }, result.id);
      expect((await makerReviewTally(gameId, edited.madeAt)).fresh).toBe(1);
      await answerReview(repo, viewer(maker), key(), slug, result.id, { words: "Hi" });
      // Answered, so it is counted and no longer new.
      const tally = await makerReviewTally(gameId, edited.madeAt);
      expect(tally).toMatchObject({ count: (await page())!.score.count, fresh: 0 });
      await call(report.PUT, one, 200, { reason: "other" }, result.id);
      await call(answer.PUT, two, 200, { reason: "scam" }, result.id);
      const reported = await reviewCase(STAFF.id, "answer", result.id);
      expect(
        await moderateReview(
          repo,
          viewer(STAFF.id),
          key(),
          "answer",
          result.id,
          {
            action: "take-down",
            version: reported!.version,
            reason: "scam",
          },
          pressBy(STAFF.id),
        ),
      ).toEqual({ result: { hidden: true } });
      expect((await page("playtest"))?.reviews[0]?.answer).toBeNull();
      const makerPage = await makerReviews(viewer(maker), slug);
      expect(makerPage?.reviews.find(row => row.id === result.id)?.answer).toMatchObject({
        words: "Hi",
        hidden: "down",
      });
      const writerPage = await reviewsOf(viewer(writer), slug, { sort: "playtest", cursor: null });
      expect(writerPage?.mine?.answer).toBeNull();
      expect(await reviewCase(STAFF.id, "review", result.id)).toBeTruthy();
      await call(answer.PUT, two, 404, { reason: "scam" }, result.id);
      await call(DELETE, writer, 200);
      expect(await db().playerReview.count({ where })).toBe(0);
      const children = { where: { reviewId: result.id } };
      expect(
        (await db().reviewVote.count(children)) +
          (await db().reviewAnswer.count(children)) +
          (await db().reviewReport.count(children)),
      ).toBe(0);
    }),
  30000,
);

it(
  "serializes concurrent votes and agrees with active counts throughout a deletion wait",
  () =>
    inside(async () => {
      await call(helpful, one, 403, { vote: "yes" });
      await Promise.all([call(helpful, two, 200, { vote: "yes" }), call(helpful, maker, 200, { vote: "no" })]);
      const before = await countsInView(db());
      expect(before.reviews.find(row => row.id === reviewId)).toMatchObject({ yesCount: 1, noCount: 1 });
      const now = clock.epochMs();
      await beginDeletion(db(), two, null, now, new Date(now + 14 * 86400000));
      await countsInView(db());
      expect((await page())?.score).toMatchObject({ count: 2, mean: null });
      await call(helpful, maker, 404, { vote: "yes" }, REVIEWS[1].id);
      expect(await cancelDeletion(db(), two, new Date(now))).toBeTrue();
      expect(await countsInView(db())).toEqual(before);
      expect(await (await call(helpful, two, 200, { vote: "no" })).json()).toEqual({ yes: 0, no: 2, voted: "no" });
      expect(await (await call(helpful, maker, 200, { vote: null })).json()).toEqual({ yes: 0, no: 1, voted: null });
    }),
  30000,
);

it(
  "keeps reports anonymous, limits maker permissions and rejects stale moderation for either post",
  () =>
    inside(async () => {
      const reason = { reason: "private_info", note: "Look" } as const;
      await call(report.PUT, one, 403, reason);
      await call(answer.PUT, maker, 403, reason);
      await call(report.PUT, maker, 200, reason);
      await call(report.DELETE, maker, 200);
      await call(answer.PUT, one, 200, reason);
      await call(answer.DELETE, one, 200);
      await call(answer.PUT, one, 200, reason);
      expect(await reportedReviews(one)).toBeNull();
      expect(await reviewCase(one, "review", reviewId)).toBeNull();
      expect(await makerReviews(viewer(one), slug)).toBeNull();
      expect((await makerReviews(viewer(maker), slug))?.reviews.length).toBe(3);
      const cases = await reportedReviews(STAFF.id);
      expect(cases).toHaveLength(2);
      expect(JSON.stringify(cases)).not.toContain("userId");
      const decide = (post: "review" | "answer", version: string, hide: boolean, userId: string = STAFF.id) =>
        moderateReview(
          repo,
          viewer(userId),
          key(),
          post,
          reviewId,
          readDecision({
            action: hide ? "take-down" : "leave-up",
            version,
            reason: hide ? "other" : null,
          })!,
          pressBy(userId),
        );
      const old = await reviewCase(STAFF.id, "answer", reviewId);
      expect(old?.reports[0]).toEqual({ ...reason, at: expect.any(String) });
      expect(await decide("answer", old!.version, true, maker)).toBe(404);
      const write = (userId: string) => answerReview(repo, viewer(userId), key(), slug, reviewId, { words: "Updated" });
      expect(await write(two)).toBe(404);
      expect(await write(maker)).toEqual({ result: { id: reviewId } });
      expect(await decide("answer", old!.version, true)).toBe(409);
      const changed = await reviewCase(STAFF.id, "answer", reviewId);
      expect(await decide("answer", changed!.version, false)).toEqual({ result: { hidden: false } });
      expect(await reviewCase(STAFF.id, "answer", reviewId)).toBeNull();
      await call(answer.PUT, one, 200, reason);
      const original = await reviewCase(STAFF.id, "review", reviewId);
      await call(PUT, one, 200, { stars: 5, words: "Updated" });
      expect(await decide("review", original!.version, true)).toBe(409);
      const current = await reviewCase(STAFF.id, "review", reviewId);
      expect(await decide("review", current!.version, true)).toEqual({ result: { hidden: true } });
      expect(await db().reviewReport.count({ where: { reviewId } })).toBe(0);
      const publicPage = await page();
      expect(publicPage?.score).toMatchObject({ count: 2, mean: null });
      expect(publicPage?.reviews.map(row => row.id)).not.toContain(reviewId);
      const own = await reviewsOf(viewer(one), slug, { sort: "helpful", cursor: null });
      expect(own?.mine).toMatchObject({ id: reviewId, hidden: "down", words: "Updated" });
      expect(own?.score).toEqual(publicPage!.score);
      expect(own?.score.bars.reduce((sum, bar) => sum + bar.count, 0)).toBe(2);
      expect(own?.reviews.map(row => row.id)).not.toContain(reviewId);
      expect((await makerReviews(viewer(maker), slug))?.reviews.map(row => row.id)).not.toContain(reviewId);
      await call(answer.PUT, one, 404, reason);
      await call(PUT, one, 404, { stars: 2 });
      await call(DELETE, one, 200);
      expect(await db().playerReview.findUnique({ where: { id: reviewId } })).toBeNull();
      await countsInView(db());
    }),
  30000,
);

it(
  "pages ten at a time and shares report and action counters while bounding review writes",
  () =>
    inside(async () => {
      const now = new Date(clock.epochMs());
      const users = await Promise.all(Array.from({ length: 12 }, () => createUser(db())));
      await db().playerReview.createMany({
        data: users.map(userId => ({
          gameId,
          userId,
          stars: 5,
          playedSeconds: 900,
          madeAt: now,
          changedAt: now,
        })),
      });
      const first = await page();
      expect(first?.reviews).toHaveLength(10);
      const second = await page("helpful", first!.cursor);
      expect(new Set([...first!.reviews, ...second!.reviews].map(r => r.id)).size).toBe(first!.score.count);
      expect(second?.cursor).toBeNull();
      const target = REVIEWS[2].id;
      for (const [prefix, count, handler, body] of [
        ["api:actions", 300, helpful, { vote: "yes" }],
        ["api:report:hour", 10, report.PUT, { reason: "other" }],
        ["api:report:day", 30, report.PUT, { reason: "other" }],
        ["api:review", 10, PUT, { stars: 4 }],
      ] as const) {
        const userId = await createUser(db());
        await db().rateLimit.create({ data: { key: prefix + ":" + userId, count, lastRequest: BigInt(Date.now()) } });
        await call(handler, userId, 429, body, target);
      }
    }),
  30000,
);

it("says a game's score, what it was before these days, and how many reviews are new, without one that is hidden", async () => {
  await inside(async () => {
    const game = await db().game.findFirstOrThrow({
      where: { state: "live", playerReviews: { none: {} } },
      select: { id: true },
    });
    const add = async (stars: number, madeAt: string, hidden = false) => {
      const userId = await createUser(db());
      const at = new Date(madeAt);
      await db().playerReview.create({
        data: {
          gameId: game.id,
          userId,
          stars,
          playedSeconds: 900,
          madeAt: at,
          changedAt: at,
          ...(hidden && { hiddenAt: at, hiddenReason: "other" }),
        },
      });
    };
    const since = new Date("2027-01-10T00:00:00Z"),
      before = "2027-01-01T00:00:00Z",
      now = "2027-01-12T00:00:00Z";
    expect(await scoreSince(game.id, since)).toEqual({ score: null, before: null, fresh: 0, all: 0 });
    await add(5, before);
    await add(3, before);
    await add(4, now);
    expect(await scoreSince(game.id, since)).toEqual({ score: 4, before: null, fresh: 1, all: 3 });
    await add(4, before);
    await add(5, now);
    await add(1, now, true);
    expect(await scoreSince(game.id, since)).toEqual({ score: 4.2, before: 4, fresh: 2, all: 5 });
    // All time has nothing before it.
    expect(await scoreSince(game.id, null)).toEqual({ score: 4.2, before: null, fresh: null, all: 5 });
    // Nobody kept what a review said before it was changed, so then there is nothing to compare with.
    const older = await db().playerReview.findFirstOrThrow({ where: { gameId: game.id, madeAt: { lt: since } } });
    await db().playerReview.update({ where: { id: older.id }, data: { stars: 1, changedAt: new Date(now) } });
    expect(await scoreSince(game.id, since)).toMatchObject({ before: null, fresh: 2, all: 5 });
  });
});
