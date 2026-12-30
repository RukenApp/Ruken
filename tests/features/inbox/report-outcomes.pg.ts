import { afterAll, afterEach, beforeAll, beforeEach, expect, it } from "bun:test";
import { GAMES, STAFF, seed } from "../../../scripts/seed-preview.ts";
import { sweepCommands } from "../../../src/features/actions/actions.ts";
import { createChecks } from "../../../src/features/checks/checks.ts";
import { createGames } from "../../../src/features/games/games.ts";
import type { Decider } from "../../../src/features/actions/actions.ts";
import { moderateReview, reviewCase, reviewRepository } from "../../../src/features/reviews/reviews.ts";
import { deletePost, moderatePost, postCase, talkRepository } from "../../../src/features/talks/talks.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import type { PrismaClient, ReportOutcomeKind, ReportOutcomeResult } from "../../support/generated/prisma/client.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { pressBy } from "../../support/press.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

let seeded: TestDatabase, database: TestDatabase;
let db: TestDatabase["prisma"];
/** The record lines of the seed. */
let kept: string[];
const handle = databasePerRequest(
  () => db,
  () => {},
);
const inside = async (work: () => Promise<void>) =>
  handle({
    event: {} as never,
    resolve: async () => {
      await work();
      return new Response();
    },
  });
const clock = new TestClock("2026-12-20T12:00:00Z");
const now = new Date(clock.epochMs()),
  version = now.toISOString();
const dates = { madeAt: now, changedAt: now };
const { id: gameId, slug, makerUserId } = GAMES[0];
const staff = { userId: STAFF.id, ageBand: "adult" as const };
const author = { userId: "writer", ageBand: "adult" as const };
const post = { ...dates, gameId, userId: author.userId };
const report = { ...dates, reason: "other" as const };
const primary = "primary-reporter",
  secondary = "secondary-reporter",
  inactive = "inactive-reporter";
const key = () => crypto.randomUUID();

beforeAll(async () => {
  seeded = await startTestDatabase();
  await seed(seeded.prisma as unknown as PrismaClient);
}, 60_000);
afterAll(async () => {
  await seeded?.stop();
});
beforeEach(async () => {
  database = await startTestDatabase(seeded);
  db = database.prisma;
  await db.reportOutcome.deleteMany();
  kept = (await db.staffRecord.findMany({ select: { id: true } })).map(({ id }) => id);
  for (const id of [author.userId, primary, secondary, inactive]) {
    await db.user.create({
      data: { id, name: "Test", email: id + "@example.test", status: id === inactive ? "pending_deletion" : "active" },
    });
  }
}, 60_000);
afterEach(async () => {
  await database?.stop();
});

function anonymous(value: unknown) {
  expect(value).toBeTruthy();
  for (const id of [primary, secondary, inactive]) expect(JSON.stringify(value)).not.toContain(id);
}

async function check(kind: ReportOutcomeKind, down: boolean, cascade?: ReportOutcomeKind) {
  const outcome: ReportOutcomeResult = down ? "taken_down" : "left_up";
  const rows = await db.reportOutcome.findMany({
    orderBy: { userId: "asc" },
    select: { userId: true, kind: true, outcome: true, decidedAt: true },
  });
  expect(rows).toEqual([
    { userId: primary, kind, outcome, decidedAt: now },
    ...(down && cascade ? [{ userId: secondary, kind: cascade, outcome, decidedAt: now }] : []),
  ]);
}

/** The same press sent twice is one press with one line, even when the job of whoever pressed has changed between. */
async function sentAgain(decide: (press: Decider) => Promise<unknown>) {
  const written = () => db.staffRecord.findMany({ where: { id: { notIn: kept } } }),
    lines = await written();
  expect(lines).toHaveLength(1);
  expect(await decide({ ...pressBy(STAFF.id), job: "lead" })).toHaveProperty("result");
  expect(await written()).toEqual(lines);
}

const gameReport = { ...dates, gameId, reason: "ads" as const };
for (const down of [false, true]) {
  const outcome = down ? "taken_down" : "left_up";
  const takeDown = { action: "take-down", reason: "other", version } as const;
  it("game " + outcome + " excludes the maker and inactive reporters", () =>
    inside(async () => {
      const checks = createChecks(
        {
          files: new MemoryFileStore(),
          play: {
            siteOrigin: "https://example.test",
            gameAddressPattern: "https://{name}.games.test",
            pathHost: "",
            passSecret: "example",
          },
        },
        clock,
      );
      await db.gameReport.createMany({
        data: [primary, makerUserId, inactive].map(userId => ({ ...gameReport, userId })),
      });
      const opened = await checks.reported(STAFF.id, slug);
      anonymous(opened);
      const decide = (reason: string) =>
        checks.resolveReports(
          pressBy(STAFF.id),
          slug,
          opened.version,
          down ? { do: "take-down", reason } : { do: "leave-up" },
        );
      if (down) {
        await expect(decide("")).rejects.toThrow();
        expect(await db.reportOutcome.count()).toBe(0);
        expect(await db.gameReport.count({ where: { gameId } })).toBe(3);
      }
      anonymous(await decide("Removed."));
      await check("game", down);
    }),
  );

  for (const kind of ["review", "answer"] as const) {
    it(kind + " " + outcome + " resolves only the deleted reports", () =>
      inside(async () => {
        const { id: reviewId } = await db.playerReview.create({ data: { ...post, stars: 4, playedSeconds: 900 } });
        await db.reviewAnswer.create({ data: { ...dates, reviewId, userId: makerUserId, words: "Thanks" } });
        const onAnswer = kind === "answer";
        await db.reviewReport.createMany({
          data: [
            { ...report, reviewId, userId: primary, onAnswer },
            ...[primary, secondary].map(userId => ({ ...report, reviewId, userId, onAnswer: !onAnswer })),
          ],
        });
        anonymous(await reviewCase(STAFF.id, kind, reviewId));
        const id = key(),
          decide = (press = pressBy(STAFF.id)) =>
            moderateReview(
              reviewRepository(clock),
              staff,
              id,
              kind,
              reviewId,
              down ? takeDown : { action: "leave-up", reason: null, version },
              press,
            );
        expect(await decide()).toEqual({ result: { hidden: down } });
        await sentAgain(decide);
        expect(await db.reviewReport.count({ where: { reviewId } })).toBe(down && !onAnswer ? 0 : 2);
        await check(kind, down, onAnswer ? undefined : "answer");
      }),
    );
  }

  for (const kind of ["talk", "reply"] as const) {
    it(kind + " " + outcome + " deduplicates reporters across descendants", () =>
      inside(async () => {
        const { id: talkId } = await db.talk.create({ data: { ...post, title: "Tips" } });
        const reply = { talkId, ...dates, userId: makerUserId, words: "Jump" };
        const parent = await db.talkReply.create({ data: reply });
        const child = await db.talkReply.create({ data: { ...reply, parentId: parent.id } });
        const target = kind === "talk" ? { talkId } : { replyId: parent.id };
        await db.talkReport.createMany({
          data: [
            { ...report, userId: primary, ...target },
            ...[primary, secondary, makerUserId].map(userId => ({ ...report, userId, replyId: child.id })),
            ...(kind === "talk" ? [{ ...report, userId: secondary, replyId: parent.id }] : []),
          ],
        });
        anonymous(await postCase(STAFF.id, target));
        const id = key(),
          decide = (press = pressBy(STAFF.id)) =>
            moderatePost(
              talkRepository(clock),
              staff,
              id,
              target,
              down ? takeDown : { action: "leave", reason: null, version },
              press,
            );
        expect(await decide()).toEqual({ result: { hidden: down } });
        await sentAgain(decide);
        expect(await db.talkReport.count({ where: { replyId: child.id } })).toBe(down ? 0 : 3);
        await check(kind, down, "reply");
      }),
    );
  }
}

it("author deletion and maker take-off do not decide reports", () =>
  inside(async () => {
    const { id: talkId } = await db.talk.create({ data: { ...post, title: "Tips" } });
    await db.talkReport.create({ data: { ...report, talkId, userId: primary } });
    expect(await deletePost(talkRepository(clock), author, key(), { talkId })).toEqual({ result: { deleted: true } });
    await db.gameReport.create({ data: { ...gameReport, userId: primary } });
    await createGames(undefined, clock).takeOff(slug, makerUserId);
    expect(await db.reportOutcome.count()).toBe(0);
  }));

it("sweeps only results older than 90 days", () =>
  inside(async () => {
    const cutoff = +now - 90 * 86_400_000;
    for (const at of [cutoff - 1, cutoff, +now])
      await db.reportOutcome.create({
        data: { userId: primary, kind: "talk", outcome: "left_up", decidedAt: new Date(at) },
      });
    await sweepCommands(clock);
    expect(await db.reportOutcome.findMany({ select: { decidedAt: true }, orderBy: { decidedAt: "asc" } })).toEqual([
      { decidedAt: new Date(cutoff) },
      { decidedAt: now },
    ]);
  }));
