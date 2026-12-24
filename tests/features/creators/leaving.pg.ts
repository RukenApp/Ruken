import { afterAll, beforeAll, beforeEach, expect, it as test, setDefaultTimeout } from "bun:test";
import { purgeDueAccounts, requestDeletion } from "../../../src/features/accounts/deletion.ts";
import type { Decider } from "../../../src/features/actions/actions.ts";
import { lockFanPost, lockReportedPost, returnFanClip, safetyRows, settleCases } from "../../../src/features/childsafety/childsafety.ts";
import { clipIdOf, closeCreator, originalOf } from "../../../src/features/creators/creators.ts";
import { restOfFanLook } from "../../../src/features/looks/looks.ts";
import { leavers } from "../../../src/features/money/store/leaving.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import type { AppRoot } from "../../../src/lib/server/root.ts";
import { empty } from "../../support/empty.ts";
import { clipIn, creatorWorld } from "../../support/fan-clips.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

setDefaultTimeout(60_000);
let database: TestDatabase, db: TestDatabase["prisma"], files: MemoryFileStore, root: AppRoot, clock: TestClock;
const userId = "creator", day = 86400_000;
const owner: Decider = { job: "owner", actorId: "owner", doneAlone: false, still: async () => true, alone: async () => false };
const now = () => new Date(clock.epochMs());
const bytes = new TextEncoder().encode("an upload");
const post = (id: string) => db.creatorPost.findUniqueOrThrow({ where: { id }, include: { clip: true, stream: true, deletedWhileLocked: true, days: true, stops: true } });
const report = (postId: string) => db.creatorReport.create({ data: { postId, userId: "viewer", reason: "child", madeAt: now(), changedAt: now() } });
const issue = (subjectId: string) => db.childSafetyCase.findFirstOrThrow({ where: { subjectId } });
const key = (id: string) => originalOf(id, 1, "video/mp4");
const it = (name: string, run: () => Promise<void>) => test(name, async () => {
  await databasePerRequest(() => db, () => {})({ event: {} as never, resolve: async () => { await run(); return new Response(); } });
});
beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
});
afterAll(async () => { await database?.stop(); });
beforeEach(async () => {
  await empty(db, "User", "Game", "ChildSafetyCase", "StaffRecord", "AiLook", "RateLimit");
  await creatorWorld(db, "owner");
  files = new MemoryFileStore();
  clock = new TestClock("2027-04-01T12:00:00Z");
  root = { files, auth: { production: true }, looks: { postLockSince: null } } as unknown as AppRoot;
});

async function stream(place = "twitch", name = "example") {
  const at = now();
  const channel = await db.creatorChannel.create({ data: { userId, place, name, placeUserId: name, linkedAt: at, askedAt: at, answer: "live" } });
  const { id } = await db.creatorPost.create({ data: { kind: "stream", state: "live", creatorUserId: userId, gameId: "game", createdAt: at, shownAt: at,
    stream: { create: { place, channelId: channel.id, startedAt: at, seenAt: at, title: "Private title", watching: 31 } } } });
  return { id, channelId: channel.id };
}
async function end(id: string, down = false) {
  await db.$transaction(async tx => {
    if (down) {
      await tx.creatorPost.update({ where: { id }, data: { state: "taken_down", why: "other", downAt: now(), downById: "owner" } });
      await tx.streamsStopped.create({ data: { postId: id, userId, at: now() } });
    } else await tx.creatorPost.update({ where: { id }, data: { state: "ended" } });
    await tx.liveStream.update({ where: { postId: id }, data: { endedAt: now() } });
  });
}
const ask = () => db.channelAsk.create({ data: { userId, place: "twitch", sessionId: "session", stateHash: "a".repeat(64),
  verifier: "x".repeat(43), until: new Date(clock.epochMs() + 600_000) } });
async function leave() {
  await requestDeletion({ prisma: db, clock }, userId);
  clock.advance(14 * day);
}
const purge = () => purgeDueAccounts({ prisma: db, clock, files, secret: "test-secret-that-is-long-enough", money: leavers(false, clock, db),
  closeCreator: (tx, person, at) => closeCreator(tx, person, at, lockReportedPost) });

it("purges an account without any creator rows with every gate closed", async () => {
  await leave();
  expect(await purge()).toBe(1);
  expect(await db.user.findUnique({ where: { id: userId } })).toMatchObject({ status: "deleted", name: "Deleted" });
  expect(await db.creatorPost.count()).toBe(0);
  expect(await db.childSafetyCase.count()).toBe(0);
});

it("forgets a creator's details, keeps decisions without their words and ends a live stream", async () => {
  const id = await clipIn(db, "taken_down"), thingId = clipIdOf(id, 1), live = await stream(), at = now();
  await files.put(key(id), bytes);
  await db.postDay.create({ data: { postId: id, day: at, watched: 4 } });
  await db.creatorMark.create({ data: { userId, postId: id, kind: "save", at } });
  await db.creatorNotice.create({ data: { userId, postId: id, kind: "shown", at } });
  await db.creatorReport.createMany({ data: [
    { userId, postId: id, reason: "other", note: "closed", madeAt: at, changedAt: at, closedAt: at, closedAs: "left_up" },
    { userId, postId: live.id, reason: "other", note: "open", madeAt: at, changedAt: at },
  ] });
  await ask();
  await db.appeal.create({ data: { userId, subjectKind: "fan_clip", subjectId: thingId, askedAt: at, words: "Please check" } });
  await db.aiLook.create({ data: { kind: "fan_clip", thingId, personId: userId, state: "done", at, dueAt: at, doneAt: at } });
  await leave();
  expect(await purge()).toBe(1);
  expect(await files.list("fan/")).toEqual([]);
  expect(await post(id)).toMatchObject({ state: "deleted", why: "other", clip: { says: null }, days: [] });
  expect(await db.fanClipSent.count()).toBe(1);
  expect(await db.aiLook.count()).toBe(1);
  expect(await db.appeal.findFirst()).toMatchObject({ subjectId: thingId, words: "" });
  expect(await db.creatorMark.count()).toBe(0);
  expect(await db.creatorNotice.count()).toBe(0);
  expect(await db.creatorReport.findMany()).toMatchObject([{ postId: live.id, note: null, closedAt: null }]);
  expect(await db.channelAsk.count()).toBe(0);
  expect(await db.creatorChannel.findUnique({ where: { id: live.channelId } })).toMatchObject({ unlinkedAt: now(), answer: null, askedAt: null });
  expect(await post(live.id)).toMatchObject({ state: "ended", stream: { endedAt: now(), title: null, watching: null } });
});

it("keeps the stop and takedown on a stream that was down before its lock", async () => {
  const { id } = await stream();
  await end(id, true);
  expect(await lockFanPost(id, null, owner, root, clock)).toBe("done");
  await leave();
  expect(await purge()).toBe(1);
  const found = await issue(id);
  expect(await safetyRows(clock).show(found.id, owner)).toBe("done");
  expect(await returnFanClip(found.id, true, owner, root, restOfFanLook, clock)).toBe("kept");
  expect(await post(id)).toMatchObject({ state: "taken_down", stops: [{ endedAt: null }] });
});

it("locks outstanding harm reports before deleting files and never loses an earlier locked copy", async () => {
  const locked = await clipIn(db, "shown"), reported = await clipIn(db, "shown"), other = await clipIn(db, "draft"), live = await stream();
  for (const id of [locked, reported, other]) await files.put(key(id), bytes);
  expect(await lockFanPost(locked, 1, owner, root, clock)).toBe("done");
  const first = await issue(clipIdOf(locked, 1));
  await report(reported);
  await report(live.id);
  await db.postDay.create({ data: { postId: reported, day: now(), watched: 1 } });
  const remove = files.deleteAll.bind(files);
  files.deleteAll = async folder => {
    expect(await db.childSafetyCase.count()).toBe(3);
    expect(await db.lockedPostDeleted.count()).toBe(3);
    return remove(folder);
  };
  await leave();
  expect(await purge()).toBe(1);
  expect(await files.head(key(other))).toBeNull();
  expect(await files.head(first.lockedKey)).toMatchObject({ size: bytes.length });
  expect(await post(reported)).toMatchObject({ state: "locked", clip: { says: "Level 4" }, days: [{ watched: 1 }] });
  expect(await post(live.id)).toMatchObject({ state: "locked", stream: { title: null, watching: null }, stops: [{ endedAt: null }] });
  await settleCases(files);
  const second = await issue(clipIdOf(reported, 1));
  expect(second.facts).toMatchObject({ name: userId });
  expect(await files.head(second.lockedKey)).toMatchObject({ size: bytes.length });
  for (const found of [second, await issue(live.id)]) {
    expect(await safetyRows(clock).show(found.id, owner)).toBe("done");
    expect(await returnFanClip(found.id, true, owner, root, restOfFanLook, clock)).toBe("kept");
  }
  expect(await post(reported)).toMatchObject({ state: "deleted", clip: { says: null }, days: [] });
  expect(await post(live.id)).toMatchObject({ state: "ended", stops: [{ endedById: "system" }] });
});

it("waits for a claimed look, then for its harm answer to reach a case", async () => {
  const id = await clipIn(db, "waiting"), thingId = clipIdOf(id, 1);
  await files.put(key(id), bytes);
  await leave();
  const at = now(), where = { kind_thingId: { kind: "fan_clip", thingId } };
  await db.aiLook.create({ data: { kind: "fan_clip", thingId, personId: userId, state: "waiting", at, dueAt: at, leaseUntil: new Date(+at + 60_000) } });
  expect(await purge()).toBe(0);
  await db.aiLook.update({ where, data: { leaseUntil: null, scores: { harm: [{}] } } });
  expect(await purge()).toBe(0);
  expect(await files.head(key(id))).not.toBeNull();
  expect((await post(id)).state).toBe("waiting");
  await db.aiLook.update({ where, data: { state: "done", doneAt: at, scores: { got: "answers" } } });
  expect(await purge()).toBe(1);
  expect(await files.head(key(id))).toBeNull();
});
