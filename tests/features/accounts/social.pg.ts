import { expect, it } from "bun:test";
import {
  beginDeletion,
  cancelDeletion,
  dueDeletions,
  finishDeletion,
} from "../../../src/features/accounts/repository.ts";
import { leavers } from "../../../src/features/money/store/leaving.ts";
import { startTestDatabase } from "./database.ts";
import { countsInView } from "./counts-in-view.pg.ts";

it("removes activity from view during the wait, restores it on return and purges it without orphaning answer reports", async () => {
  const database = await startTestDatabase();
  const db = database.prisma;
  try {
    const userId = "maker",
      gameId = "orbit";
    const madeAt = new Date("2026-12-01T12:00:00Z");
    const dates = { madeAt, changedAt: madeAt };
    await db.user.createMany({
      data: [userId, "one", "two"].map(id => ({ id, name: "Test " + id, email: id + "@test.ruken.invalid" })),
    });
    await db.game.create({
      data: { id: gameId, publicId: "testorbit2", makerUserId: userId, slug: "test-orbit", name: "Test Orbit" },
    });
    await db.game.create({
      data: { id: "garden", publicId: "testmossy3", makerUserId: "one", slug: "test-garden", name: "Test Garden" },
    });
    await db.commandReceipt.create({
      data: { userId, id: crypto.randomUUID(), kind: "save", fingerprint: "a".repeat(64), result: {}, madeAt },
    });
    await db.gameFollow.create({ data: { userId, gameId: "garden", followedAt: madeAt } });
    await db.yourTurnRemoval.create({ data: { userId, gameId: "garden", removedAt: madeAt } });
    const review = { stars: 5, playedSeconds: 900, ...dates };
    await db.playerReview.createMany({
      data: [
        { ...review, id: "first", userId: "one", gameId, yesCount: 1, noCount: 1 },
        { ...review, id: "second", userId: "two", gameId, noCount: 1 },
        { ...review, id: "own", userId, gameId: "garden" },
      ],
    });
    await db.reviewVote.createMany({
      data: [
        { userId, reviewId: "first", helpful: true, votedAt: madeAt },
        { userId: "two", reviewId: "first", helpful: false, votedAt: madeAt },
        { userId, reviewId: "second", helpful: false, votedAt: madeAt },
      ],
    });
    await db.reviewAnswer.create({ data: { userId, reviewId: "first", words: "Test answer", ...dates } });
    const report = { userId: "two", reviewId: "first", reason: "other" as const, ...dates };
    await db.reviewReport.createMany({ data: [report, { ...report, onAnswer: true }, { ...report, userId }] });
    const talkId = "thread",
      latest = new Date(madeAt.getTime() + 60_000);
    await db.talk.createMany({
      data: [
        {
          id: talkId,
          userId: "one",
          gameId,
          title: "Test thread",
          replyCount: 3,
          likeCount: 1,
          lastReplyAt: latest,
          ...dates,
        },
        { id: "own", userId, gameId, title: "Test talk", ...dates },
      ],
    });
    const reply = { talkId, userId: "two", words: "Test reply", ...dates };
    await db.talkReply.createMany({
      data: [
        { ...reply, id: "kept", likeCount: 1 },
        { ...reply, id: "parent", userId },
        { ...reply, id: "child", parentId: "parent", madeAt: latest, changedAt: latest },
        { ...reply, id: "hidden", hiddenAt: latest, hiddenReason: "other" },
        { ...reply, id: "under-hidden", parentId: "hidden" },
      ],
    });
    await db.talkLike.createMany({
      data: [
        { userId, talkId, likedAt: madeAt },
        { userId, replyId: "kept", likedAt: madeAt },
      ],
    });
    await db.talkReport.createMany({
      data: [
        { userId, talkId, reason: "other", ...dates },
        { userId: "one", replyId: "child", reason: "other", ...dates },
      ],
    });

    const before = await countsInView(db);
    const now = latest.getTime(),
      due = new Date(now + 14 * 86_400_000);
    await beginDeletion(db, userId, null, now, due);
    const waiting = await countsInView(db);
    expect(waiting.reviews).toHaveLength(3);
    expect(waiting.talks.find(t => t.id === talkId)).toMatchObject({
      replyCount: 1,
      likeCount: 0,
      lastReplyAt: madeAt,
    });
    expect(await cancelDeletion(db, userId, latest)).toBe(true);
    expect(await countsInView(db)).toEqual(before);

    await beginDeletion(db, userId, null, now, due);
    expect(await countsInView(db)).toEqual(waiting);
    const [request] = await dueDeletions(db, due);
    expect(
      await finishDeletion(
        db,
        request!.id,
        userId,
        due,
        "test",
        ["testorbit2"],
        leavers(false, undefined, db).closeMoney,
      ),
    ).toBe(true);
    const purged = await countsInView(db);
    expect(purged.reviews.map(r => r.id)).toEqual(["first", "second"]);
    expect(purged.talks.map(t => t.id)).toEqual([talkId]);
    expect(purged.talks[0]!.replies.map(r => r.id)).toEqual(["hidden", "kept", "under-hidden"]);
    expect(await db.reviewReport.findMany()).toMatchObject([{ userId: "two", reviewId: "first", onAnswer: false }]);
    expect(await db.reviewReport.count({ where: { onAnswer: true } })).toBe(0);
    expect(await db.reviewAnswer.count()).toBe(0);
    expect(await db.commandReceipt.count()).toBe(0);
    expect(await db.gameFollow.count()).toBe(0);
    expect(await db.yourTurnRemoval.count()).toBe(0);
    expect(await db.reviewVote.count()).toBe(1);
    expect(await db.talkLike.count()).toBe(0);
    expect(await db.talkReport.count()).toBe(0);
  } finally {
    await database.stop();
  }
});
