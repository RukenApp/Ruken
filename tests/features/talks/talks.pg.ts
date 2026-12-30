import { setLimit } from "../../../src/features/people/people.ts";
import { afterAll, beforeAll, expect, it } from "bun:test";
import { GAMES, MAKERS, MEMBERS, STAFF, seed } from "../../../scripts/seed-preview.ts";
import { beginDeletion, cancelDeletion } from "../../../src/features/accounts/repository.ts";
import {
  deletePost,
  editReply,
  editTalk,
  likePost,
  makerTalk,
  makerTalks,
  makerTalkTally,
  moderatePost,
  postCase,
  repliesOf,
  reply,
  reportedTalks,
  reportPost,
  startTalk,
  talkRepository,
  talksOf,
  thread,
} from "../../../src/features/talks/talks.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { createRateLimiter } from "../../../src/lib/server/rate-limit.ts";
import type { PrismaClient } from "../../support/generated/prisma/client.ts";
import { pressBy } from "../../support/press.ts";
import { TestClock } from "../../support/test-clock.ts";
import { countsInView } from "../accounts/counts-in-view.pg.ts";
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
const player = ({ id }: { id: string }) => ({ userId: id, ageBand: "adult" as const });
const maker = player(MAKERS[0]),
  staff = player(STAFF);
const press = pressBy(STAFF.id);
const one = player(MEMBERS[0]),
  two = player(MEMBERS[1]),
  teen = player(MEMBERS[2]);
const game = GAMES[0],
  topic = { title: "Test title", body: null };
const report = { reason: "private_info" as const, note: "Test note" };
const repo = talkRepository(clock);
const talkId = "seedtalkorbitjumps000000",
  replyId = "seedreplyorbitfirst00000";
const child = "seedreplyorbitsecond0000";
const input = { words: "Test reply", under: null };

beforeAll(async () => {
  database = await startTestDatabase();
  await seed(db() as unknown as PrismaClient);
  // These moderation and ownership scenarios require mutually visible posts.
  const now = new Date(clock.epochMs());
  await db().$transaction(tx =>
    setLimit(tx, { userId: MEMBERS[0].id, otherId: MAKERS[0].id, kind: "mute", on: false, now }),
  );
  await db().$transaction(tx =>
    setLimit(tx, { userId: one.userId, otherId: teen.userId, kind: "restrict", on: false, now }),
  );
}, 60000);
afterAll(async () => {
  await database?.stop();
});

it("gates by counted play, replays committed ids, and restricts ownership and maker controls", () =>
  inside(async () => {
    const id = "a".repeat(24),
      command = key(),
      fixed = talkRepository(clock, () => id);
    expect(await startTalk(repo, staff, key(), game.slug, topic)).toBe(403);
    expect(await reply(repo, staff, key(), talkId, input)).toBe(403);
    // Someone on the studio's team answers as themselves, as its maker can, and still can't pin or close.
    const team = {
      ...staff,
      teams: [{ id: maker.userId, name: "Fern", handle: "fern", role: "owner" as const, working: false }],
    };
    const said = await reply(repo, team, key(), talkId, input);
    expect(said).toHaveProperty("result");
    expect(await makerTalk(repo, team, key(), game.id, talkId, "pin", true)).toBe(404);
    await deletePost(repo, staff, key(), { replyId: (said as { result: { id: string } }).result.id });
    expect(await startTalk(fixed, maker, command, game.slug, topic)).toEqual({ result: { id } });
    expect(await startTalk(fixed, maker, command, game.slug, topic)).toEqual({ result: { id } });
    expect(await startTalk(fixed, maker, command, game.slug, { ...topic, title: "Other" })).toBe(409);
    expect(await editTalk(repo, one, key(), id, topic)).toBe(403);
    expect(await deletePost(repo, one, key(), { talkId: id })).toBe(403);
    expect(await reportPost(repo, maker, key(), { talkId: id }, report)).toBe(403);
    expect(await makerTalk(repo, one, key(), game.id, id, "closed", true)).toBe(404);
    expect(await makerTalk(repo, maker, key(), game.id, id, "closed", true)).toHaveProperty("result");
    expect(await reply(repo, one, key(), id, input)).toBe(409);
    await makerTalk(repo, maker, key(), game.id, id, "closed", false);
    expect(await reply(repo, maker, key(), id, input)).toHaveProperty("result");
    expect(await reply(repo, one, key(), id, { ...input, under: replyId })).toBe(404);
    await makerTalk(repo, maker, key(), game.id, id, "pin", true);
    expect((await talksOf(null, game.slug, "busy"))?.talks[0]?.id).toBe(id);
    expect((await talksOf(null, game.slug, "maker"))?.talks.every(t => t.writer.maker)).toBe(true);
    expect(await deletePost(repo, maker, key(), { talkId: id })).toHaveProperty("result");
    expect(await db().talkReply.count({ where: { talkId: id } })).toBe(0);
  }));

it(
  "serializes likes and replies, flattens grandchildren and recounts through a wait and a take-down",
  () =>
    inside(async () => {
      const answers = await Promise.all(
        [one, maker, teen].flatMap(viewer => [
          likePost(repo, viewer, key(), { talkId }, true),
          likePost(repo, viewer, key(), { replyId }, true),
          reply(repo, viewer, key(), talkId, { ...input, under: child }),
        ]),
      );
      for (const answer of answers) expect(answer).toHaveProperty("result");
      await db().makerPage.update({ where: { userId: teen.userId }, data: { photoKey: "private" } });
      const root = (await repliesOf(null, talkId))!.replies[0]!;
      expect(root.children).toHaveLength(4);
      expect(root.children.every(r => r.parentId === replyId)).toBe(true);
      expect(root.children.find(r => r.writer.handle === MEMBERS[2].handle)?.writer.photoKey).toBeNull();
      await likePost(repo, maker, key(), { replyId }, false);
      await likePost(repo, maker, key(), { talkId }, false);
      const before = await countsInView(db());
      const now = clock.epochMs();
      await beginDeletion(db(), two.userId, null, now, new Date(now + 14 * 86400000));
      expect((await repliesOf(null, talkId))?.replies).toEqual([]);
      expect(await likePost(repo, one, key(), { replyId: child }, true)).toBe(404);
      expect((await thread(null, talkId))?.replyCount).toBe(0);
      await countsInView(db());
      await cancelDeletion(db(), two.userId, new Date(now));
      expect(await countsInView(db())).toEqual(before);

      expect(await reportPost(repo, two, key(), { replyId }, report)).toBe(403);
      expect(await reportPost(repo, maker, key(), { replyId: child }, report)).toHaveProperty("result");
      expect(await postCase(one.userId, { replyId })).toBeNull();
      const current = (await postCase(staff.userId, { replyId }))!;
      expect(Object.keys(current.reports[0]!).sort()).toEqual(["changedAt", "note", "reason"]);
      const decision = { action: "take-down" as const, reason: report.reason, version: current.version };
      expect(await moderatePost(repo, maker, key(), { replyId }, decision, pressBy(maker.userId))).toBe(404);
      expect(await editReply(repo, one, key(), replyId, "Changed")).toBe(403);
      expect(await editReply(repo, two, key(), replyId, "Changed")).toHaveProperty("result");
      expect(await moderatePost(repo, staff, key(), { replyId }, decision, press)).toBe(409);
      const version = (await postCase(staff.userId, { replyId }))!.version;
      expect(await moderatePost(repo, staff, key(), { replyId }, { ...decision, version }, press)).toEqual({
        result: { hidden: true },
      });
      expect(await reportedTalks(staff.userId)).toEqual([]);
      expect(await db().talkReport.count()).toBe(0);
      expect((await repliesOf(two, talkId))?.replies).toMatchObject([{ hidden: "down", children: [] }]);
      expect((await repliesOf(one, talkId))?.replies).toEqual([]);
      expect(await editReply(repo, one, key(), child, "Changed")).toBe(404);
      expect(await reportPost(repo, maker, key(), { replyId: child }, report)).toBe(404);
      expect(await reply(repo, maker, key(), talkId, { ...input, under: child })).toBe(404);
      expect(await thread(null, talkId)).toMatchObject({ replyCount: 0, lastReplyAt: null });
      await countsInView(db());
      expect(await deletePost(repo, two, key(), { replyId })).toHaveProperty("result");
      // Deleting this branch must leave the unrelated pending-deletion member's reply intact.
      expect(await db().talkReply.findMany({ where: { talkId }, select: { id: true } })).toEqual([
        { id: "seedreplyleaving00000000" },
      ]);
      await countsInView(db());
    }),
  30000,
);

it("pages by twenty and recounts after a visible branch is deleted", () =>
  inside(async () => {
    const madeAt = new Date(clock.epochMs());
    const common = { madeAt, changedAt: madeAt, userId: one.userId };
    await db().talk.createMany({ data: Array.from({ length: 21 }, () => ({ ...common, ...topic, gameId: game.id })) });
    const first = (await talksOf(null, game.slug, "newest"))!;
    expect(first.talks).toHaveLength(20);
    const second = (await talksOf(null, game.slug, "newest", Number(atob(first.next!))))!;
    expect(new Set([...first.talks, ...second.talks].map(t => t.id)).size).toBe(first.total);
    const id = first.talks[0]!.id;
    const parent = "p".repeat(24);
    await reply(
      talkRepository(clock, () => parent),
      one,
      key(),
      id,
      input,
    );
    await reply(repo, two, key(), id, { ...input, under: parent });
    await countsInView(db());
    await deletePost(repo, one, key(), { replyId: parent });
    expect(await thread(null, id)).toMatchObject({ replyCount: 0, lastReplyAt: null });
    await countsInView(db());
  }));

it("shares the report and action counters and enforces both creation windows", () =>
  inside(async () => {
    const limiter = createRateLimiter(db(), clock);
    for (const [bucket, max, run] of [
      ["report:hour", 10, () => reportPost(repo, teen, key(), { talkId }, report)],
      ["actions", 300, () => likePost(repo, teen, key(), { talkId }, false)],
      ["talk:hour", 5, () => startTalk(repo, teen, key(), game.slug, topic)],
      ["reply:day", 200, () => reply(repo, teen, key(), talkId, input)],
    ] as const) {
      await limiter.hit(
        `api:${bucket}:${teen.userId}`,
        { windowMs: bucket.endsWith("day") ? 86400000 : 3600000, max },
        max,
      );
      expect(await run()).toHaveProperty("limited");
    }
  }));

it("withdraws reports, leaves a talk up, then removes the whole thread and its cases", () =>
  inside(async () => {
    const id = "z".repeat(24),
      branch = "b".repeat(24);
    const post = { talkId: id };
    const fixed = talkRepository(clock, () => id);
    expect(await startTalk(fixed, one, key(), game.slug, topic)).toEqual({ result: { id } });
    await reply(
      talkRepository(clock, () => branch),
      maker,
      key(),
      id,
      input,
    );
    expect(await editTalk(repo, one, key(), id, { ...topic, body: "Updated" })).toHaveProperty("result");
    const version = (await thread(null, id))!.changedAt.toISOString();
    await reportPost(repo, two, key(), post, report);
    await reportPost(repo, two, key(), post, { ...report, note: "Changed" });
    expect((await postCase(staff.userId, post))?.reports).toMatchObject([{ note: "Changed" }]);
    await reportPost(repo, two, key(), post, null);
    expect(await postCase(staff.userId, post)).toBeNull();
    await reportPost(repo, two, key(), { replyId: branch }, report);
    await reportPost(repo, two, key(), post, report);
    expect(await moderatePost(repo, staff, key(), post, { action: "leave", reason: null, version }, press)).toEqual({
      result: { hidden: false },
    });
    expect(await postCase(staff.userId, post)).toBeNull();
    expect(await postCase(staff.userId, { replyId: branch })).toBeTruthy();
    await reportPost(repo, two, key(), post, report);
    expect(
      await moderatePost(repo, staff, key(), post, { action: "take-down", reason: "other", version }, press),
    ).toEqual({ result: { hidden: true } });
    expect(await thread(null, id)).toBeNull();
    expect(await thread(one, id)).toMatchObject({ hidden: "down", replyCount: 0 });
    // Its writer finds it in the list, to ask us to look again. Nobody else does, and the maker's own list never has it.
    const listed = async (
      read: typeof talksOf,
      viewer: Parameters<typeof talksOf>[0],
      sort: Parameters<typeof talksOf>[2] = "newest",
    ) => {
      const { total, talks } = (await read(viewer, game.slug, sort))!;
      return { total, found: talks.find(talk => talk.id === id) };
    };
    const mine = await listed(talksOf, one),
      others = await listed(talksOf, null);
    expect(mine.found).toMatchObject({ hidden: "down", mine: true, replyCount: 0, lastReplyAt: null });
    for (const { found } of [
      others,
      await listed(talksOf, two),
      await listed(talksOf, maker),
      await listed(makerTalks, maker),
    ])
      expect(found).toBeUndefined();
    expect(await repliesOf(maker, id)).toBeNull();
    expect(await db().talkReport.count({ where: { OR: [post, { replyId: branch }] } })).toBe(0);
    expect(await deletePost(repo, one, key(), post)).toHaveProperty("result");
    expect([(await listed(talksOf, one)).total, (await listed(talksOf, null)).total]).toEqual([
      mine.total - 1,
      others.total,
    ]);

    // A maker sees their own the same way, and still not in the Studio.
    const own = { talkId: "y".repeat(24) },
      at = new Date(clock.epochMs());
    await db().talk.create({
      data: {
        id: own.talkId,
        gameId: game.id,
        userId: maker.userId,
        ...topic,
        madeAt: at,
        changedAt: at,
        hiddenAt: at,
        hiddenReason: "other",
      },
    });
    const has = (page: Awaited<ReturnType<typeof talksOf>>) => page!.talks.some(talk => talk.id === own.talkId);
    expect([
      has(await talksOf(maker, game.slug, "maker")),
      has(await talksOf(one, game.slug, "maker")),
      has(await makerTalks(maker, game.slug, "newest")),
    ]).toEqual([true, false, false]);
    await db().talk.delete({ where: { id: own.talkId } });
  }));

it("counts a player's new talk for its maker until they answer, and never their own", () =>
  inside(async () => {
    const at = new Date("2026-12-18T12:00:00Z"),
      since = new Date("2026-12-17T12:00:00Z"),
      id = "v".repeat(24),
      own = "w".repeat(24);
    const read = () => makerTalkTally({ id: game.id, makerUserId: maker.userId }, since),
      before = await read();
    await db().talk.createMany({
      data: [
        { id, userId: one.userId },
        { id: own, userId: maker.userId },
      ].map(row => ({ ...row, gameId: game.id, ...topic, madeAt: at, changedAt: at })),
    });
    expect(await read()).toEqual({ count: before.count + 2, fresh: before.fresh + 1 });
    expect(await reply(repo, maker, key(), id, input)).toHaveProperty("result");
    expect(await read()).toEqual({ count: before.count + 2, fresh: before.fresh });
    await db().talk.deleteMany({ where: { id: { in: [id, own] } } });
    expect(await read()).toEqual(before);

    // For a studio, whoever is on its team speaks for it on the game's page.
    const studioId = maker.userId;
    await db().studio.create({ data: { userId: studioId, startedAt: at } });
    await db().studioMember.create({ data: { studioId, userId: two.userId, role: "owner", joinedAt: at } });
    try {
      await db().talk.createMany({
        data: [
          { id, userId: one.userId },
          { id: own, userId: two.userId },
        ].map(row => ({ ...row, gameId: game.id, ...topic, madeAt: at, changedAt: at })),
      });
      expect(await read()).toEqual({ count: before.count + 2, fresh: before.fresh + 1 });
      expect(await reply(repo, two, key(), id, input)).toHaveProperty("result");
      expect(await read()).toEqual({ count: before.count + 2, fresh: before.fresh });
    } finally {
      await db().talk.deleteMany({ where: { id: { in: [id, own] } } });
      await db().studioMember.deleteMany({ where: { studioId } });
      await db().studio.delete({ where: { userId: studioId } });
    }
  }));

it("lets staff resolve a reported reply after the game is taken off", () =>
  inside(async () => {
    const id = "q".repeat(24),
      post = { replyId: id };
    const excerpt = "a".repeat(79) + "🎮";
    expect(
      await reply(
        talkRepository(clock, () => id),
        maker,
        key(),
        talkId,
        { ...input, words: excerpt + "!" },
      ),
    ).toHaveProperty("result");
    expect(await reportPost(repo, one, key(), post, report)).toHaveProperty("result");
    const where = { slug: game.slug };
    const original = await db().game.findUniqueOrThrow({ where, select: { state: true, livePullId: true } });
    await db().game.update({ where, data: { state: "taken_off", livePullId: null } });
    try {
      expect((await reportedTalks(staff.userId))?.find(row => row.id === id)?.words).toBe(excerpt);
      const version = (await postCase(staff.userId, post))!.version;
      expect(
        await moderatePost(repo, staff, key(), post, { action: "take-down", reason: report.reason, version }, press),
      ).toEqual({ result: { hidden: true } });
      expect(await postCase(staff.userId, post)).toBeNull();
    } finally {
      await db().game.update({ where, data: original });
    }
  }));
