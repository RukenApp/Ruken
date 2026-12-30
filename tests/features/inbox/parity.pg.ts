import { setLimit } from "../../../src/features/people/people.ts";
import { threadForAsker } from "../../../src/features/gethelp/gethelp.ts";
import { afterAll, beforeAll, expect, it } from "bun:test";
import { GAMES, MEMBERS, seed } from "../../../scripts/seed-preview.ts";
import { holdsYes } from "../../../src/features/accounts/repository.ts";
import { sendTalk, yourTurn } from "../../../src/features/sends/sends.ts";
import { rules } from "../sends/handlers.ts";
import { undoCommand, followedMakerIds, gameActions, wishlistOf } from "../../../src/features/actions/actions.ts";
import { gamePage, gamesRepository, updatesOf, ownGameOr404, createGames } from "../../../src/features/games/games.ts";
import {
  alerts,
  setAlert,
  decodeCursor,
  inboxNew,
  inboxPage,
  markSeen,
  type NoticeKind,
} from "../../../src/features/inbox/inbox.ts";
import { playtestsOf } from "../../../src/features/playtest/playtest.ts";
import { reviewsOf } from "../../../src/features/reviews/reviews.ts";
import { repliesOf, thread } from "../../../src/features/talks/talks.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import type { PrismaClient } from "../../support/generated/prisma/client.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

let database: TestDatabase;
const handle = databasePerRequest(
  () => database.prisma,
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
  earlier = new Date(clock.epochMs() - 1000),
  later = new Date(clock.epochMs() + 1000);
const options = { clock, opensAt: null };
const { id: gameId, slug, makerUserId: maker } = GAMES[0];
const actor = MEMBERS[1].id,
  userId = "reader";
const viewer = {
  userId,
  ageBand: "under16" as const,
  name: "Reader",
  handle: "reader",
  sessionId: "session",
  ageVerified: false,
  isMember: false,
  isStaff: false,
};
const posted = { madeAt: now, changedAt: now };
const hidden = { hiddenAt: now, hiddenReason: "other" as const },
  shown = { hiddenAt: null, hiddenReason: null };

beforeAll(async () => {
  database = await startTestDatabase();
  await seed(database.prisma as unknown as PrismaClient);
}, 60_000);
afterAll(async () => {
  await database?.stop();
});

it(
  "checks each source against its reader and removes inaccessible rows from both reads",
  () =>
    inside(async () => {
      const db = database.prisma;
      await db.user.create({
        data: {
          id: userId,
          name: "Reader",
          email: "reader@example.test",
          makerPage: { create: { name: "Reader", handle: "reader", listed: true } },
        },
      });
      const game = { id: gameId };
      await db.game.update({ where: game, data: { releasedAt: now, ageRating: "age_3" } });
      // A playtest is over once its game comes out, so the one here is of another game of the same maker's.
      const soon = { id: "seed-game-soon" };
      await db.game.update({
        where: soon,
        data: { state: "live", releasedAt: later, ageRating: "age_3", contentMarks: [] },
      });
      const { id: talkId } = await db.talk.create({ data: { userId, gameId, title: "Talk", ...posted } });
      const parent = await db.talkReply.create({ data: { userId, talkId, words: "Parent", ...posted } });
      const child = await db.talkReply.create({
        data: { userId: actor, talkId, parentId: parent.id, words: "x".repeat(200), ...posted },
      });
      const { id: reviewId } = await db.playerReview.create({
        data: { gameId, userId, stars: 4, playedSeconds: 900, ...posted },
      });
      await db.reviewAnswer.create({ data: { reviewId, userId: maker, words: "Thanks", ...posted } });
      await db.reviewVote.create({ data: { reviewId, userId: actor, helpful: true, votedAt: now } });
      await db.talkLike.create({ data: { talkId, userId: actor, likedAt: now } });
      await db.makerFollow.create({ data: { makerId: userId, followerId: actor, followedAt: now } });
      const tester = await db.playtester.create({
        data: { userId, gameId: soon.id, state: "in", via: "invite", decidedAt: now },
      });
      await db.wishlist.create({ data: { userId, gameId, addedAt: earlier } });
      await db.gameFollow.create({ data: { userId, gameId, followedAt: earlier } });
      const post = await db.gameUpdate.create({ data: { gameId, title: "Fresh", body: "Details", publishedAt: now } });
      await db.parentAsk.create({
        data: {
          teenUserId: userId,
          askedAt: earlier,
          answeredAt: now,
          answer: "yes",
          phoneHash: "c".repeat(64),
          tokenHash: "d".repeat(64),
        },
      });

      const all: NoticeKind[] = [
        "talk_reply",
        "review_answer",
        "review_liked",
        "talk_liked",
        "follower",
        "playtest",
        "wishlist_out",
        "game_update",
        "parent_answer",
      ];
      async function check(out: NoticeKind[] = [], opensAt: Date | null = null) {
        const expected = all.filter(kind => !out.includes(kind));
        const { rows } = await inboxPage(viewer, { clock, opensAt });
        expect(rows.map(row => row.kind).sort()).toEqual(expected.sort());
        expect(await inboxNew(viewer, { clock, opensAt })).toBe(expected.length);
        return rows;
      }
      expect(await inboxNew(viewer, options)).toBe(5);
      expect((await inboxPage(viewer, options, "answers")).rows).toHaveLength(2);
      expect((await inboxPage(viewer, options, "games")).rows).toHaveLength(3);
      expect(await db.inboxState.findUnique({ where: { userId } })).toBeNull();
      const defaults = { answers: true, playtests: true, wishlist: true, likes: false, updates: false };
      expect(await alerts(viewer)).toEqual(defaults);
      const id = crypto.randomUUID();
      expect(await setAlert(viewer, id, "answers", false, clock)).toEqual({ result: { on: false } });
      expect(await alerts(viewer)).toEqual({ ...defaults, answers: false });
      expect((await db.commandReceipt.findUniqueOrThrow({ where: { userId_id: { userId, id } } })).result).toEqual({
        on: false,
      });
      expect(await setAlert(viewer, id, "likes", false, clock)).toBe(409);
      expect(await setAlert(viewer, id, "answers", true, clock)).toBe(409);
      for (const [kind, on, count] of [
        ["playtests", false, 2],
        ["wishlist", false, 1],
        ["answers", true, 3],
        ["likes", true, 6],
        ["updates", true, 7],
        ["wishlist", true, 8],
        ["playtests", true, 9],
      ] as const) {
        expect(await setAlert(viewer, crypto.randomUUID(), kind, on, clock)).toEqual({ result: { on } });
        expect(await inboxNew(viewer, options)).toBe(count);
        expect((await inboxPage(viewer, options)).rows.map(row => row.kind).sort()).toEqual([...all].sort());
      }
      expect(await setAlert(viewer, id, "answers", false, clock)).toEqual({ result: { on: false } });
      expect(await alerts(viewer)).toEqual({ ...defaults, likes: true, updates: true });
      for (const kind of ["mute", "restrict", "block"] as const) {
        for (const otherId of [actor, maker]) {
          const limit = (on: boolean) => db.$transaction(tx => setLimit(tx, { userId, otherId, kind, on, now }));
          await limit(true);
          if (otherId === actor)
            await check(
              kind === "restrict" ? ["talk_reply"] : ["talk_reply", "review_liked", "talk_liked", "follower"],
            );
          else await check(kind === "restrict" ? ["review_answer"] : ["review_answer", "playtest", "game_update"]);
          await limit(false);
          if (kind === "block" && otherId === actor)
            await db.makerFollow.create({ data: { makerId: userId, followerId: actor, followedAt: now } });
        }
      }
      const rows = await check();
      expect(rows.find(row => row.kind === "talk_reply")?.extra.quote).toBe("x".repeat(140));
      expect(rows.find(row => row.kind === "follower")?.href).toBe("/@" + MEMBERS[1].handle);
      const photoKey = "photos/123456789abcdef0.jpg";
      await db.makerPage.update({ where: { userId: actor }, data: { photoKey } });
      const follower = async () => (await check()).find(row => row.kind === "follower");
      await db.user.update({ where: { id: actor }, data: { adultOn: new Date("2026-12-21") } });
      expect((await follower())?.photoKey).toBeNull();
      await db.user.update({ where: { id: actor }, data: { adultOn: now } });
      expect((await follower())?.photoKey).toBe(photoKey);
      await db.makerPage.update({ where: { userId: actor }, data: { listed: false } });
      expect((await follower())?.photoKey).toBeNull();
      expect((await check()).find(row => row.kind === "follower")?.href).toBeNull();

      const topic = () => thread(viewer, talkId, clock);
      const replies = () => repliesOf(viewer, talkId, 0, parent.id, clock);
      const review = async () =>
        (await reviewsOf(viewer, slug, { sort: "newest", cursor: null }, clock))?.reviews.find(r => r.id === reviewId);
      const updates = async () => {
        const page = await gamePage(slug, viewer, clock);
        return page.state === "ready" && page.updates.some(u => u.title === post.title);
      };
      const invited = async (opensAt: Date | null) =>
        (await playtestsOf(viewer, opensAt, now)).some(p => p.id === soon.id && p.invited);
      expect((await topic())?.hidden).toBe(false);
      expect((await replies())?.replies[0]?.id).toBe(child.id);
      expect((await review())?.answer?.words).toBe("Thanks");
      expect(await updates()).toBe(true);
      expect(await wishlistOf(viewer)).toHaveLength(1);
      expect(await followedMakerIds(actor)).toContain(userId);
      expect(await holdsYes(db, userId)).toBe(true);

      // With no day of its own a game comes out when Ruken opens. With one it comes out then, whenever that is.
      for (const releasedAt of [null, now, later])
        for (const opensAt of [null, later, now, earlier]) {
          await db.game.update({ where: soon, data: { releasedAt } });
          const open = releasedAt ? releasedAt > now : opensAt === null || opensAt > now;
          expect(await invited(opensAt)).toBe(open);
          await check(open ? [] : ["playtest"], opensAt);
        }
      await db.game.update({ where: game, data: { releasedAt: later } });
      await check(["wishlist_out"], earlier);
      await db.game.update({ where: game, data: { releasedAt: now } });
      const where = { id: tester.id };
      await db.playtester.update({ where, data: { state: "removed" } });
      expect(await invited(null)).toBe(false);
      await check(["playtest"]);
      // The playtest list includes self-service links. Only asks and invites notify.
      await db.playtester.update({ where, data: { state: "in", via: "link" } });
      await check(["playtest"]);
      await db.playtester.update({ where, data: { via: "ask", askedAt: earlier } });
      expect((await check()).find(r => r.kind === "playtest")?.extra.via).toBe("ask");
      await db.playtester.update({ where, data: { via: "invite" } });

      for (const data of [
        { state: "draft" },
        { state: "taken_down" },
        { state: "live", ageRating: "age_18" },
        { ageRating: "age_16" },
      ] as const) {
        await db.game.updateMany({
          where: { id: { in: [gameId, soon.id] } },
          data: { ...data, contentMarks: "ageRating" in data && data.ageRating === "age_18" ? ["sex_or_nudity"] : [] },
        });
        expect(await topic()).toBeNull();
        expect(await review()).toBeUndefined();
        expect(await updates()).toBe(false);
        expect(await wishlistOf(viewer)).toHaveLength(0);
        expect(await invited(null)).toBe(false);
        await check(all.filter(k => k !== "parent_answer" && k !== "follower"));
      }
      await db.game.updateMany({ where: { id: { in: [gameId, soon.id] } }, data: { ageRating: "age_3" } });
      await db.talk.update({ where: { id: talkId }, data: hidden });
      expect((await topic())?.hidden).toBe("checking");
      await check(["talk_reply", "talk_liked"]);
      await db.talk.update({ where: { id: talkId }, data: shown });
      for (const { id } of [parent, child]) {
        await db.talkReply.update({ where: { id }, data: hidden });
        expect((await replies())?.replies.length ?? 0).toBe(0);
        await check(["talk_reply"]);
        await db.talkReply.update({ where: { id }, data: shown });
      }
      await db.playerReview.update({ where: { id: reviewId }, data: hidden });
      expect(await review()).toBeUndefined();
      await check(["review_answer", "review_liked"]);
      await db.playerReview.update({ where: { id: reviewId }, data: shown });
      await db.reviewAnswer.update({ where: { reviewId }, data: hidden });
      expect((await review())?.answer).toBeNull();
      await check(["review_answer"]);
      await db.reviewAnswer.update({ where: { reviewId }, data: shown });

      const leaving = (id: string, on: boolean) =>
        db.user.update({ where: { id }, data: { status: on ? "pending_deletion" : "active" } });
      await leaving(userId, true);
      await check(all);
      await leaving(userId, false);
      await leaving(maker, true);
      expect((await review())?.answer).toBeNull();
      await check(["review_answer", "game_update", "playtest"]);
      await leaving(maker, false);
      await leaving(actor, true);
      expect((await replies())?.replies).toHaveLength(0);
      const absent: NoticeKind[] = ["talk_reply", "talk_liked", "review_liked", "follower"];
      await check(absent);
      await db.talkLike.create({ data: { talkId, userId: maker, likedAt: earlier } });
      await db.reviewVote.create({ data: { reviewId, userId: maker, helpful: true, votedAt: earlier } });
      const likes = async (out: NoticeKind[]) =>
        (await check(out)).filter(r => r.kind.endsWith("_liked")).map(r => r.n);
      expect(await likes(["talk_reply", "follower"])).toEqual([1, 1]);
      await leaving(actor, false);
      expect(await likes([])).toEqual([2, 2]);
      await db.talkLike.create({ data: { replyId: parent.id, userId: actor, likedAt: now } });
      expect((await inboxPage(viewer, options)).rows.filter(r => r.extra.reply)).toHaveLength(1);
      expect(await inboxNew(viewer, options)).toBe(10);
      await db.talkReply.update({ where: { id: parent.id }, data: hidden });
      await check(["talk_reply"]);
      await db.talkLike.deleteMany({ where: { replyId: parent.id } });
      await db.talkReply.update({ where: { id: parent.id }, data: shown });

      for (const publishedAt of [earlier, later]) {
        await db.gameUpdate.update({ where: { id: post.id }, data: { publishedAt } });
        await check(["game_update"]);
      }
      await db.gameUpdate.update({ where: { id: post.id }, data: { waiting: true, publishedAt: now } });
      expect(await updates()).toBe(false);
      await check(["game_update"]);
      await db.gameUpdate.update({ where: { id: post.id }, data: { waiting: false } });
      await db.gameFollow.deleteMany({ where: { userId } });
      expect((await gameActions(userId, gameId)).following).toBe(false);
      await check(["game_update"]);
      await db.gameFollow.create({ data: { gameId, userId, followedAt: earlier } });
      await check();
      await db.gameUpdate.delete({ where: { id: post.id } });
      expect(await updates()).toBe(false);
      await check(["game_update"]);
      await db.wishlist.deleteMany({ where: { userId } });
      expect(await wishlistOf(viewer)).toHaveLength(0);
      await check(["game_update", "wishlist_out"]);
      await db.makerFollow.deleteMany({ where: { makerId: userId } });
      expect(await followedMakerIds(actor)).not.toContain(userId);
      await check(["game_update", "wishlist_out", "follower"]);
      await db.parentAsk.updateMany({ where: { teenUserId: userId }, data: { revokedAt: now } });
      expect(await holdsYes(db, userId)).toBe(false);
      await check(["game_update", "wishlist_out", "follower", "parent_answer"]);
    }),
  30_000,
);

it(
  "pages ties once, caps the bell, and clamps repeated and out-of-order marks",
  () =>
    inside(async () => {
      const db = database.prisma;
      const reader = { ...viewer, userId: "paging" };
      const ids = Array.from({ length: 102 }, (_, i) => "person" + i);
      await db.user.createMany({
        data: [...ids, reader.userId].map(id => ({ id, name: id, email: id + "@example.test" })),
      });
      await db.makerFollow.createMany({
        data: ids.map(followerId => ({ followerId, makerId: reader.userId, followedAt: now })),
      });
      await markSeen(reader, earlier, clock);
      expect(await inboxNew(reader, options)).toBe(0);
      await db.inboxState.update({ where: { userId: reader.userId }, data: { pingLikes: true } });
      expect(await inboxNew(reader, options)).toBe(99);
      const keys = new Set<string>();
      let page = await inboxPage(reader, options);
      while (page.next) {
        expect(page.rows).toHaveLength(20);
        for (const row of page.rows) {
          expect(keys.has(row.key)).toBe(false);
          keys.add(row.key);
        }
        const cursor = decodeCursor(page.next);
        expect(cursor).not.toBeNull();
        page = await inboxPage(reader, options, "everything", cursor);
        expect(keys.has(page.rows[0]!.key)).toBe(false);
      }
      for (const row of page.rows) keys.add(row.key);
      expect(keys.size).toBe(102);
      for (const date of [later, now, earlier]) {
        await markSeen(reader, date, clock);
        expect((await inboxPage(reader, options)).seenAt).toBe(now.toISOString());
        expect(await inboxNew(reader, options)).toBe(0);
      }
      const old = { ...options, clock: new TestClock("2027-04-01T00:00:00Z") };
      expect((await inboxPage(reader, old)).rows).toHaveLength(0);
      expect(await inboxNew(reader, old)).toBe(0);
    }),
  30_000,
);

it("always counts private report results through the exact 90-day boundary", () =>
  inside(async () => {
    const db = database.prisma;
    const userId = "reporter",
      reporter = { ...viewer, userId };
    await db.user.create({
      data: {
        id: userId,
        name: "Reporter",
        email: "reporter@example.test",
        inboxState: {
          create: {
            changedAt: now,
            pingAnswers: false,
            pingPlaytests: false,
            pingWishlist: false,
            pingUpdates: false,
            pingLikes: false,
          },
        },
      },
    });
    const cutoff = +now - 90 * 86_400_000;
    await db.reportOutcome.createMany({
      data: [cutoff - 1, cutoff].map(at => ({
        userId,
        kind: "talk" as const,
        outcome: "taken_down" as const,
        decidedAt: new Date(at),
      })),
    });
    const { rows } = await inboxPage(reporter, options);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      kind: "report_outcome",
      at: new Date(cutoff).toISOString(),
      href: null,
      name: null,
      photoKey: null,
      targetId: null,
      game: null,
      slug: null,
      extra: { kind: "talk", outcome: "taken_down" },
    });
    expect(await inboxNew(reporter, options)).toBe(1);
  }));

it("tells followers once, only after publication and only while the game is visible", () =>
  inside(async () => {
    const db = database.prisma;
    const followerId = "studio-fan";
    await db.user.create({ data: { id: followerId, name: "Fan", email: "fan@example.test" } });
    const follow = await db.makerFollow.create({ data: { followerId, makerId: maker, followedAt: earlier } });
    const where = { id: GAMES[3].id };
    const game = await db.game.update({ where, data: { state: "draft", ageRating: "age_3", contentMarks: [] } });
    const editClock = new TestClock(now.toISOString());
    const posts = updatesOf(await ownGameOr404(createGames(), game.slug, maker), editClock);
    const ids = async (userId = followerId) =>
      (await inboxPage({ ...viewer, userId }, options, "games")).rows
        .filter(row => row.slug === game.slug && row.kind === "game_update")
        .map(row => row.targetId);
    const draft = await posts.save({ title: "Draft", body: "Soon", tellFollowers: true });
    expect(draft.waiting).toBe(false);
    expect(await ids()).toEqual([]);
    await db.game.update({ where, data: { state: "live" } });
    expect(await ids()).toEqual([draft.id]);
    await db.makerFollow.update({ where: { id: follow.id }, data: { followedAt: now } });
    expect(await ids()).toEqual([]);
    await db.makerFollow.update({ where: { id: follow.id }, data: { followedAt: earlier } });
    await posts.remove(draft.id);
    expect(await db.updateTell.findUnique({ where: { updateId: draft.id } })).toBeNull();
    const quiet = await posts.save({ title: "Quiet", body: "Here" });
    expect(quiet.tellFollowers).toBe(false);
    const post = await posts.save({ title: "News", body: "Read", tellFollowers: true });
    expect(post.waiting).toBe(true);
    expect(await ids()).toEqual([]);
    await gamesRepository().locked(game.slug, maker, store => store.promoteMedia(game.id, now));
    expect(await ids()).toEqual([post.id]);
    editClock.advance(1000);
    await expect(posts.save({ tellFollowers: "yes" }, post.id)).rejects.toThrow("Choose Yes or No.");
    const muted = await posts.save({ tellFollowers: false }, post.id);
    expect(muted).toMatchObject({
      tellFollowers: false,
      waiting: false,
      heldTitle: null,
      heldBody: null,
      heldPictureKey: null,
      publishedAt: now,
    });
    expect((await ownGameOr404(createGames(), game.slug, maker)).hasHeldMedia).toBe(false);
    expect(await ids()).toEqual([]);
    const edited = await posts.save({ title: "Held", tellFollowers: true }, post.id);
    expect(edited).toMatchObject({ title: "News", heldTitle: "Held", publishedAt: now });
    expect((await posts.save({ body: "Second" }, post.id)).tellFollowers).toBe(true);
    expect(await ids()).toEqual([post.id]);
    await db.game.update({ where, data: { ageRating: "age_18", contentMarks: ["sex_or_nudity"] } });
    expect(await ids()).toEqual([]);
    await db.game.update({ where, data: { ageRating: "age_3", contentMarks: [] } });
    await db.gameFollow.createMany({
      data: [maker, followerId].map(userId => ({ userId, gameId: game.id, followedAt: earlier })),
    });
    expect(await ids(maker)).toEqual([]);
    expect((await ids()).sort()).toEqual([post.id, quiet.id].sort());
  }));

it("shows shared talks only to current friends who can read them, even with alerts off", () =>
  inside(async () => {
    const db = database.prisma;
    const teen = { userId: "young-friend", ageBand: "under16" as const };
    const sender = { userId: actor, ageBand: "adult" as const };
    const toId = teen.userId;
    await db.user.create({
      data: {
        id: toId,
        name: "Lee",
        email: "lee@example.test",
        makerPage: { create: { name: "Lee", handle: toId, listed: true } },
        inboxState: {
          create: {
            changedAt: earlier,
            pingAnswers: false,
            pingPlaytests: false,
            pingWishlist: false,
            pingUpdates: false,
            pingLikes: false,
          },
        },
      },
    });
    const follow = { followerId: toId, makerId: actor, followedAt: new Date(0) };
    await db.makerFollow.createMany({ data: [follow, { followerId: actor, makerId: toId, followedAt: new Date(0) }] });
    const { id: talkId } = await db.talk.create({ data: { userId: maker, gameId, title: "Shortcut", ...posted } });
    const game = { id: gameId };
    await db.game.update({
      where: game,
      data: { state: "live", ageRating: "age_18", contentMarks: ["sex_or_nudity"] },
    });
    const send = async (id: string) =>
      expect(await sendTalk(sender, id, talkId, [toId], rules, clock)).toEqual({ result: { sent: 1 } });
    async function check(visible: boolean) {
      const { rows } = await inboxPage(teen, options);
      expect(rows.map(row => row.kind)).toEqual(visible ? ["talk_shared"] : []);
      if (visible) expect(rows[0]).toMatchObject({ targetId: talkId, slug, extra: { title: "Shortcut" } });
      expect(await inboxNew(teen, options)).toBe(Number(visible));
      expect(await yourTurn(toId, clock)).toEqual([]);
    }
    const id = crypto.randomUUID();
    await send(id);
    await check(false);
    await db.game.update({ where: game, data: { ageRating: "age_3", contentMarks: [] } });
    await check(true);
    await db.user.update({ where: { id: actor }, data: { status: "pending_deletion" } });
    await check(false);
    await db.user.update({ where: { id: actor }, data: { status: "active" } });
    await db.talk.update({ where: { id: talkId }, data: hidden });
    await check(false);
    await db.talk.update({ where: { id: talkId }, data: shown });
    await db.game.update({ where: game, data: { state: "draft" } });
    await check(false);
    await db.game.update({ where: game, data: { state: "live" } });
    await db.makerFollow.deleteMany({ where: follow });
    await check(false);
    await db.makerFollow.create({ data: follow });
    await check(true);

    const duplicate = crypto.randomUUID();
    await send(duplicate);
    const undo = async (key: string) =>
      expect(await undoCommand(sender, key, clock)).toEqual({ result: { undone: true } });
    await undo(duplicate);
    await check(true);
    const other = await db.talkSend.create({ data: { talkId, fromId: maker, toId, sentAt: now } });
    await undo(id);
    await check(false);
    await undo(id);
    expect(await db.talkSend.findMany({ where: { talkId } })).toEqual([other]);
  }));

it("shows only the newest visible help answer, with the thread's studio and audience", () =>
  inside(async () => {
    const db = database.prisma,
      userId = "help-reader";
    const reader = { ...viewer, userId };
    await db.user.create({ data: { id: userId, name: "Ava", email: "help-reader@example.test" } });
    const where = { id: gameId };
    await db.game.update({ where, data: { state: "live", ageRating: "age_3", contentMarks: [] } });
    await db.makerPage.update({ where: { userId: maker }, data: { name: "Studio", listed: false } });
    const { id } = await db.helpThread.create({
      data: { userId, gameId, madeAt: earlier, lastAt: now, topic: "save", state: "open" },
    });
    const base = { userId: maker, threadId: id, fromMaker: true };
    const first = await db.helpMessage.create({ data: { ...base, words: "First", madeAt: earlier } });
    const last = await db.helpMessage.create({ data: { ...base, words: "Last", madeAt: now } });
    async function check(quote?: string, ping = !!quote) {
      const { rows } = await inboxPage(reader, options, "answers");
      expect(rows).toHaveLength(quote ? 1 : 0);
      expect(await inboxNew(reader, options)).toBe(Number(ping));
      const thread = await threadForAsker(reader, id, clock);
      expect(thread?.messages.filter(m => !m.hidden).at(-1)?.words).toBe(quote);
      if (quote)
        expect(rows[0]).toMatchObject({
          kind: "help_answer",
          targetId: id,
          name: thread?.maker,
          photoKey: null,
          extra: { quote },
        });
    }
    await check("Last");
    await setAlert(reader, crypto.randomUUID(), "answers", false, clock);
    await check("Last", false);
    await setAlert(reader, crypto.randomUUID(), "answers", true, clock);
    await db.game.update({ where, data: { state: "draft" } });
    await check();
    await db.game.update({ where, data: { state: "live", ageRating: "age_18", contentMarks: ["sex_or_nudity"] } });
    await check();
    expect((await inboxPage({ ...reader, ageBand: "adult" }, options)).rows).toHaveLength(1);
    await db.game.update({ where, data: { ageRating: "age_3", contentMarks: [] } });
    await db.user.update({ where: { id: maker }, data: { status: "pending_deletion" } });
    expect((await inboxPage(reader, options)).rows).toEqual([]);
    expect(await inboxNew(reader, options)).toBe(0);
    await db.user.update({ where: { id: maker }, data: { status: "active" } });
    await db.helpMessage.update({ where: { id: last.id }, data: hidden });
    await check("First");
    await db.helpMessage.update({ where: { id: first.id }, data: hidden });
    await check();
  }));
