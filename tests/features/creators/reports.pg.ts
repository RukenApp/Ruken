import { afterAll, beforeAll, beforeEach, expect, it as test, setDefaultTimeout } from "bun:test";
import { lockFanPost, lockReportedPost, returnFanClip, safetyRows } from "../../../src/features/childsafety/childsafety.ts";
import { answerReport, creatorCase, creatorCases, deletePost, letChannelOn, reportPost, seenPosts, type PostReport } from "../../../src/features/creators/creators.ts";
import { restOfFanLook } from "../../../src/features/looks/looks.ts";
import { answerAppeal, appealState, askAbout, openAppeals } from "../../../src/features/staff/store/appeals.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import type { AppRoot } from "../../../src/lib/server/root.ts";
import { POST } from "../../../src/routes/api/creators/posts/[post=id]/report/+server.ts";
import { PUT } from "../../../src/routes/api/staff/creators/posts/[post=id]/+server.ts";
import { load } from "../../../src/routes/staff/reports/clip/[post=id]/+page.server.ts";
import { empty } from "../../support/empty.ts";
import { clipIn, creatorWorld } from "../../support/fan-clips.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { atWork, pressBy } from "../../support/press.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

setDefaultTimeout(60_000);
let database: TestDatabase, db: TestDatabase["prisma"], clock: TestClock, root: AppRoot;
const owner = { ...pressBy("owner"), job: "owner" as const }, checker = pressBy("checker");
const preview = { auth: { production: false } }, origin = "https://example.test";
const now = () => new Date(clock.epochMs());
const it = (name: string, run: () => Promise<void>) => test(name, async () => {
  await databasePerRequest(() => db, () => {})({ event: {} as never, resolve: async () => { await run(); return new Response(); } });
});
beforeAll(async () => { database = await startTestDatabase(); db = database.prisma; });
afterAll(async () => { await database?.stop(); });
beforeEach(async () => {
  await empty(db, "User", "Game", "StaffRecord", "ChildSafetyCase", "RateLimit", "Appeal");
  await creatorWorld(db, "owner", "checker", "second");
  clock = new TestClock("2027-04-01T12:00:00Z");
  root = { runInBackground: (run: () => Promise<void>) => { void run(); }, auth: { production: true, baseURL: origin }, files: new MemoryFileStore(), looks: { postLockSince: null } } as unknown as AppRoot;
});

const clip = () => clipIn(db, "shown");
const see = async (id: string) => (await seenPosts(preview, null, [id], clock)).get(id);
const report = async (id: string, reason: PostReport = "child", user = "viewer") =>
  reportPost(user, (await see(id))!, { reason, note: null }, clock);
const leave = (id: string) => answerReport(owner, id, { leaveUp: true }, clock);
const down = (id: string) => answerReport(owner, id, { takeDown: "copied" }, clock);
const back = (id: string) => answerReport(checker, id, { putBack: true }, clock);
async function stream(place: "twitch" | "kick") {
  const at = now(), channel = await db.creatorChannel.create({ data: { userId: "creator", place, placeUserId: place, name: "example", linkedAt: at } });
  const post = await db.creatorPost.create({ data: { creatorUserId: "creator", gameId: "game", state: "live", kind: "stream", createdAt: at,
    shownAt: at, stream: { create: { place, channelId: channel.id, startedAt: at, seenAt: at } } } });
  return post.id;
}

it("keeps a hundred ordinary reports visible, hides once for harm, and leaves later reports waiting", async () => {
  const id = await clip(), ids = Array.from({ length: 100 }, (_, i) => "person" + i);
  await db.user.createMany({ data: ids.map(id => ({ id, name: id, email: id + "@example.test" })) });
  await db.creatorReport.createMany({ data: ids.map(userId => ({ userId, postId: id, reason: "copied", madeAt: now(), changedAt: now() })) });
  expect(await see(id)).toBeDefined();
  expect(await report(id)).toBe("kept");
  expect(await see(id)).toBeUndefined();
  expect(await creatorCases()).toMatchObject([{ id, count: 101, harm: true }]);
  expect(await leave(id)).toBe("done");
  expect(await report(id, "child", "second")).toBe("kept");
  expect(await see(id)).toBeDefined();
});

it("changes an open report, refuses one's own, keeps two reasons distinct and never edits an answer", async () => {
  const id = await clip(), seen = (await see(id))!;
  const say = (reason: PostReport, note: string | null = null) => reportPost("viewer", seen, { reason, note }, clock);
  expect(await reportPost("creator", seen, { reason: "other", note: null }, clock)).toBe("own");
  expect(await say("other")).toBe("kept");
  expect(await say("copied", "My video")).toBe("kept");
  expect(await say("child")).toBe("kept");
  expect(await say("child")).toBe("told");
  expect(await db.creatorReport.count({ where: { postId: id } })).toBe(2);
  expect((await creatorCase(preview, id, clock))?.reports).toContainEqual({ reason: "copied", note: "My video" });
  expect((await Promise.all([leave(id), leave(id)])).sort()).toEqual(["changed", "done"]);
  expect(await say("scam")).toBe("answered");
  const other = await clip();
  await report(other, "other");
  await leave(other);
  expect(await report(other, "copied")).toBe("answered");
  expect(await report(other)).toBe("kept");
});

it("reconsiders all pending harm reports on each answer, independently for each reporter", async () => {
  const a = await clip(), b = await clip(), c = await clip(), seen = (await see(c))!;
  for (const id of [a, b, c]) await report(id);
  expect(await see(b)).toBeUndefined();
  await leave(a);
  expect(await see(b)).toBeDefined();
  expect(await see(c)).toBeDefined();
  expect(await creatorCases()).toHaveLength(2);
  await reportPost("second", seen, { reason: "child", note: null }, clock);
  expect(await see(c)).toBeUndefined();
  const d = await clip();
  await report(d);
  expect(await see(d)).toBeDefined();
  clock.advance(100);
  await down(b);
  expect(await see(d)).toBeUndefined();
  await back(b);
  expect(await see(d)).toBeDefined();
  expect(await see(c)).toBeUndefined();
});

it("allows an appeal for each takedown and corrects the original reports without moving the answer time", async () => {
  const id = await clip(), staff = await atWork(db, "owner", "owner"), other = await atWork(db, "checker", "checker");
  const ask = () => askAbout("creator", "fan_clip", id, "Please look again");
  await report(id);
  const first = now();
  await down(id);
  expect(await ask()).toBeNull();
  expect(await ask()).toBe("asked");
  expect(await back(id)).toBe("changed");
  const [request] = await openAppeals(["fan_clip"], { id: "checker", owner: false });
  expect((await db.appeal.findUniqueOrThrow({ where: { id: request!.id } })).subjectId).toBe(id + "." + first.getTime());
  const change = { change: true, why: "Original video", phoneKey: new Uint8Array(32) };
  expect(await answerAppeal(request!.id, { staff, press: owner }, change)).toBe("missing");
  expect(await answerAppeal(request!.id, { staff: other, press: checker }, change)).toBeNull();
  expect(await db.creatorReport.findFirst()).toMatchObject({ closedAs: "left_up", closedAt: first });
  clock.advance(1000);
  await report(id, "copied", "second");
  await down(id);
  expect(await appealState("creator", "fan_clip", id)).toBe("open");
  expect(await ask()).toBeNull();
  await db.staffMember.update({ where: { userId: "checker" }, data: { pausedAt: now() } });
  const again = await db.appeal.findFirstOrThrow({ where: { decidedAt: null } });
  expect(await answerAppeal(again.id, { staff, press: owner }, change)).toBeNull();
  expect(await db.appeal.findUnique({ where: { id: again.id } })).toMatchObject({ doneAlone: true });
});

it("holds every stream on one harm report, and corrects a mistaken lock", async () => {
  const id = await stream("twitch"), other = await stream("kick");
  await report(id);
  expect(await see(other)).toBeUndefined();
  expect(await lockFanPost(id, null, owner, root, clock)).toBe("done");
  expect(await letChannelOn(owner, id, clock)).toBe("locked");
  const held = await db.childSafetyCase.findFirstOrThrow({ where: { subjectId: id } });
  expect(await safetyRows(clock).show(held.id, owner)).toBe("done");
  expect(await returnFanClip(held.id, false, owner, root, restOfFanLook, clock)).toBe("back");
  expect(await db.creatorReport.findFirst()).toMatchObject({ closedAs: "left_up" });
  expect(await letChannelOn(owner, id, clock)).toBe("on");
  expect(await see(other)).toBeDefined();
});

it("keeps the existing stop when an ended stream is taken down again", async () => {
  const id = await stream("twitch");
  await report(id, "other");
  await down(id);
  await back(id);
  clock.advance(100);
  const at = now();
  await db.creatorReport.create({ data: { userId: "second", postId: id, reason: "copied", madeAt: at, changedAt: at } });
  expect(await down(id)).toBe("done");
  expect(await db.streamsStopped.count({ where: { postId: id } })).toBe(1);
});

it("edits through the member route and explains duplicate harm even after the report hid the clip", async () => {
  const id = await clip();
  const send = (reason: string, userId = "viewer", from = origin) => POST({ params: { post: id }, url: new URL(origin),
    locals: { viewer: userId ? { userId, ageBand: "adult" } : null, root: preview },
    request: new Request(origin, { method: "POST", headers: { origin: from, "content-type": "application/json" }, body: JSON.stringify({ reason }) }) } as never);
  expect((await send("other", "")).status).toBe(401);
  expect((await send("other", "viewer", "https://elsewhere.test")).status).toBe(403);
  expect(await (await send("other", "creator")).json()).toEqual({ result: "own" });
  expect((await send("copied")).status).toBe(200);
  expect((await send("child")).status).toBe(200);
  const duplicate = await send("child");
  expect(duplicate.status).toBe(409);
  expect(await duplicate.json()).toEqual({ result: "told" });
  expect(duplicate.headers.get("cache-control")).toBe("private, no-store");
});

it("ends each stop once, even with two staff pressing together, and tells the creator only once", async () => {
  const a = await stream("twitch"), b = await stream("kick");
  await report(a, "copied");
  await report(b, "other");
  await down(a);
  await down(b);
  expect((await Promise.all([letChannelOn(owner, a, clock), letChannelOn(checker, b, clock)])).sort()).toEqual(["on", "others"]);
  expect(await letChannelOn(owner, a, clock)).toBe("none");
  expect(await db.creatorNotice.count({ where: { kind: "streams_on" } })).toBe(1);
});

it("answers and ends a stop with the gates closed, keeps the file shut and refuses an unreported post", async () => {
  const staff = await atWork(db, "owner", "owner"), id = await stream("twitch"), none = await clip();
  const locals = { root, viewer: { userId: "owner", ageBand: "adult" }, staff };
  const event = (post: string, body = {}) => ({ locals, params: { post }, url: new URL(origin),
    request: new Request(origin, { method: "PUT", headers: { origin, "content-type": "application/json" }, body: JSON.stringify(body) }) } as never);
  expect((await POST(event(id))).status).toBe(404);
  expect((await PUT(event(none, { leaveUp: true }))).status).toBe(404);
  await expect(Promise.resolve(load(event(none)))).rejects.toMatchObject({ status: 404 });
  await report(id, "other");
  expect((await PUT(event(id, { takeDown: "copied" }))).status).toBe(204);
  expect((await PUT(event(id, { letOn: true }))).status).toBe(200);
  const post = await clip();
  await report(post, "copied");
  expect(await creatorCase(root, post)).toMatchObject({ video: null });
  await deletePost(root, "creator", post, lockReportedPost);
  expect(await creatorCase(root, post)).toMatchObject({ state: "deleted", open: false, video: null });
  expect(await leave(post)).toBe("changed");
});
