import { afterAll, beforeAll, expect, it } from "bun:test";
import { GAMES, seed } from "../../../scripts/seed-preview.ts";
import { SINCE } from "../../../src/features/creators/gates.ts";
import { noticesOf } from "../../../src/features/creators/creators.ts";
import { decodeCursor, inboxNew, inboxPage, markSeen } from "../../../src/features/inbox/inbox.ts";
import { notice } from "../../../src/features/inbox/rows.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { pickInboxWords } from "../../../src/lib/words/inbox/index.ts";
import { pickProfileWords } from "../../../src/lib/words/profiles/index.ts";
import { pickTalkWords } from "../../../src/lib/words/talks/index.ts";
import type { PrismaClient } from "../../support/generated/prisma/client.ts";
import { grownUp, shownClip } from "../../support/posts.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

let database: TestDatabase, db: PrismaClient;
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
const clock = new TestClock("2026-12-24T12:00:00Z"),
  at = new Date(clock.epochMs());
const open = { clock, opensAt: null, production: false },
  shut = { ...open, production: true };
const gameId = GAMES[0].id;
beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma as unknown as PrismaClient;
  await seed(db);
}, 60_000);
afterAll(async () => {
  await database?.stop();
});

it("keeps each decision and its original reason through hiding, showing again and deletion", () =>
  inside(async () => {
    const userId = await grownUp(db),
      viewer = { userId, ageBand: "adult" as const };
    const postId = await shownClip(db, userId, gameId);
    const clip = { userId, gameId, postId, at };
    await db.creatorNotice.createMany({
      data: [
        { ...clip, kind: "shown" },
        { ...clip, kind: "taken_down", why: "copied" },
        { ...clip, kind: "sent_back", why: "other_game" },
        { ...clip, kind: "failed", why: "ours" },
        { userId, at, kind: "streams_stopped" },
        { userId, at, kind: "streams_on" },
        { ...clip, kind: "hidden" },
        { ...clip, kind: "shown_again" },
        { ...clip, kind: "shown", at: new Date(at.getTime() - 90 * 86_400_000) },
        { userId: await grownUp(db), at, kind: "streams_on" },
      ],
    });
    const read = async () => (await inboxPage(viewer, open)).rows;
    const first = await read();
    expect(first.map(row => row.extra.event).sort()).toEqual([
      "failed",
      "sent_back",
      "shown",
      "streams_on",
      "streams_stopped",
      "taken_down",
    ]);
    expect(first.filter(row => row.targetId === postId)).toHaveLength(4);
    expect(await inboxNew(viewer, open)).toBe(6);
    expect(await inboxNew(viewer, shut)).toBe(0);
    expect((await inboxPage(viewer, shut)).rows).toEqual([]);
    for (const filter of ["answers", "games"] as const)
      expect((await inboxPage(viewer, open, filter)).rows).toEqual([]);
    for (const door of ["uploads", "streams"] as const) {
      const options = { ...shut, since: { ...SINCE, [door]: "2026-12-24" } };
      const expected = first.filter(row => row.extra.event!.startsWith("streams_") === (door === "streams"));
      expect((await inboxPage(viewer, options)).rows).toEqual(expected);
      expect(await inboxNew(viewer, options)).toBe(expected.length);
    }
    await db.fanClipsOff.create({ data: { gameId, at } });
    expect(await read()).toEqual(first);
    await db.fanClipsOff.delete({ where: { gameId } });
    expect(await read()).toEqual(first);
    await db.creatorPost.update({
      where: { id: postId },
      data: { state: "taken_down", why: "other", downAt: at, downById: "staff" },
    });
    expect(await read()).toEqual(first);
    await db.creatorPost.update({ where: { id: postId }, data: { state: "locked", lockedAt: at } });
    await db.lockedPostDeleted.create({ data: { postId, at } });
    const locked = (await noticesOf(userId, clock)).filter(one => one.game);
    expect(locked).toHaveLength(4);
    expect(locked.every(one => one.post === null)).toBe(true);
    expect(await read()).toEqual(first.map(row => ({ ...row, targetId: null })));
    await db.creatorPost.update({ where: { id: postId }, data: { state: "deleted", lockedAt: null } });
    const deleted = await read();
    expect(deleted).toEqual(first.map(row => ({ ...row, targetId: null })));
    for (const row of deleted) {
      const item = notice(row, at.toISOString(), pickInboxWords(), pickProfileWords(), pickTalkWords().ago);
      const stream = row.extra.event!.startsWith("streams_");
      expect(item.href).toBe(stream ? "/studio/creator/streams" : null);
      if (row.extra.event === "failed") expect(item.quote).toBe("We couldn't get this clip ready. Try again.");
      if (row.extra.event === "sent_back") expect(item.quote).toBe("It isn't the game you picked.");
      if (row.extra.event === "taken_down") expect(item.quote).toBe("It's someone else's video.");
    }
    await markSeen(viewer, at, clock);
    expect(await inboxNew(viewer, open)).toBe(0);
  }));

it("pages mixed rows once across a creator cursor and keeps the original page when shut", () =>
  inside(async () => {
    const userId = await grownUp(db),
      viewer = { userId, ageBand: "adult" as const };
    await db.moderationNotice.create({ data: { userId, kind: "page_back", at } });
    const original = await inboxPage(viewer, open);
    expect(original).toEqual(await inboxPage(viewer, shut));
    await db.creatorNotice.createMany({ data: Array.from({ length: 24 }, () => ({ userId, at, kind: "streams_on" })) });
    expect(await inboxPage(viewer, shut)).toEqual(original);
    expect(await inboxNew(viewer, shut)).toBe(1);
    expect(await inboxNew(viewer, open)).toBe(25);
    const first = await inboxPage(viewer, open);
    expect(first.rows).toHaveLength(20);
    expect(first.rows[0]).toEqual(original.rows[0]!);
    const cursor = decodeCursor(first.next!);
    expect(cursor?.key).toBe(first.rows[19]!.key);
    const rest = await inboxPage(viewer, open, "everything", cursor);
    expect(rest.next).toBeNull();
    const keys = [...first.rows, ...rest.rows].map(row => row.key);
    expect(keys).toHaveLength(25);
    expect(new Set(keys).size).toBe(25);
    expect(keys).toEqual(keys.toSorted().reverse());
  }));
