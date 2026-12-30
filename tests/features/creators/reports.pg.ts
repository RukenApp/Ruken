import { afterAll, beforeAll, beforeEach, expect, it as test, setDefaultTimeout } from "bun:test";
import {
  lockFanClip,
  lockFanPost,
  lockReportedPost,
  returnFanClip,
  safetyRows,
} from "../../../src/features/childsafety/childsafety.ts";
import { POST as askAgain } from "../../../src/routes/api/appeals/+server.ts";
import { POST as answerFlag } from "../../../src/routes/api/staff/held/[id=id]/+server.ts";
import {
  answerHeldClip,
  clipIdOf,
  heldClips,
  originalOf,
  ownClipPage,
  PERSON_WHY,
  sweepCreators,
  answerReport,
  creatorCase,
  creatorCases,
  deletePost,
  letChannelOn,
  reportPost,
  seenPosts,
  type PostReport,
} from "../../../src/features/creators/creators.ts";
import { restOfFanLook } from "../../../src/features/looks/looks.ts";
import { reportsWaiting } from "../../../src/features/staff/store/desk.ts";
import { waitingCounts } from "../../../src/features/staff/repository.ts";
import { answerAppeal, appealState, askAbout, openAppeals } from "../../../src/features/staff/store/appeals.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import type { AppRoot } from "../../../src/lib/server/root.ts";
import { DELETE } from "../../../src/routes/api/creators/posts/[post=id]/+server.ts";
import { POST } from "../../../src/routes/api/creators/posts/[post=id]/report/+server.ts";
import { PUT } from "../../../src/routes/api/staff/creators/posts/[post=id]/+server.ts";
import { load } from "../../../src/routes/staff/reports/clip/[post=id]/+page.server.ts";
import { empty } from "../../support/empty.ts";
import { keepUpload, startUpload } from "../../../src/features/creators/store/posts.ts";
import { clipIn, creatorWorld, moveClip } from "../../support/fan-clips.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { atWork, pressBy } from "../../support/press.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

setDefaultTimeout(60_000);
let database: TestDatabase, db: TestDatabase["prisma"], clock: TestClock, root: AppRoot;
const owner = { ...pressBy("owner"), job: "owner" as const },
  checker = pressBy("checker");
const preview = { auth: { production: false } },
  origin = "https://example.test";
const now = () => new Date(clock.epochMs());
const it = (name: string, run: () => Promise<void>) =>
  test(name, async () => {
    await databasePerRequest(
      () => db,
      () => {},
    )({
      event: {} as never,
      resolve: async () => {
        await run();
        return new Response();
      },
    });
  });
beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
});
afterAll(async () => {
  await database?.stop();
});
beforeEach(async () => {
  await empty(db, "User", "Game", "StaffRecord", "ChildSafetyCase", "RateLimit", "Appeal", "AiFlag");
  await creatorWorld(db, "owner", "checker", "second");
  clock = new TestClock("2027-04-01T12:00:00Z");
  root = {
    runInBackground: (run: () => Promise<void>) => {
      void run();
    },
    auth: { production: true, baseURL: origin },
    files: new MemoryFileStore(),
    looks: { postLockSince: null },
  } as unknown as AppRoot;
});

const clip = () => clipIn(db, "shown");
const see = async (id: string) => (await seenPosts(preview, null, [id], clock)).get(id);
const report = async (id: string, reason: PostReport = "child", user = "viewer") =>
  reportPost(user, (await see(id))!, { reason, note: null }, clock);
const leave = (id: string) => answerReport(owner, id, { leaveUp: true }, clock);
const down = (id: string) => answerReport(owner, id, { takeDown: "copied" }, clock);
const back = (id: string) => answerReport(checker, id, { putBack: true }, clock);
async function stream(place: "twitch" | "kick") {
  const at = now(),
    channel = await db.creatorChannel.create({
      data: { userId: "creator", place, placeUserId: place, name: "example", linkedAt: at },
    });
  const post = await db.creatorPost.create({
    data: {
      creatorUserId: "creator",
      gameId: "game",
      state: "live",
      kind: "stream",
      createdAt: at,
      shownAt: at,
      stream: { create: { place, channelId: channel.id, startedAt: at, seenAt: at } },
    },
  });
  return post.id;
}

it("locks a clip with an open child report when its creator presses Delete with uploads shut", async () => {
  const id = await clip(),
    files = new MemoryFileStore(),
    jobs: Promise<void>[] = [];
  await files.put(originalOf(id, 1, "video/mp4"), new Uint8Array(1000));
  expect(await report(id)).toBe("kept");
  const response = await DELETE({
    params: { post: id },
    url: new URL(origin),
    locals: {
      viewer: { userId: "creator" },
      root: {
        ...root,
        files,
        runInBackground: (run: () => Promise<void>) => {
          jobs.push(run());
        },
      },
    },
    request: new Request(origin, { method: "DELETE", headers: { origin } }),
  } as never);
  await Promise.all(jobs);
  expect(jobs).toHaveLength(1);
  expect(response.status).toBe(204);
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  expect(await db.creatorPost.findUniqueOrThrow({ where: { id } })).toMatchObject({ state: "locked" });
  expect(await db.lockedPostDeleted.count({ where: { postId: id } })).toBe(1);
  const cases = await db.childSafetyCase.findMany({ where: { subjectId: clipIdOf(id, 1) } });
  expect(cases).toHaveLength(1);
  expect(cases[0]).toMatchObject({ settledAt: expect.any(Date) });
  expect(await files.head(originalOf(id, 1, "video/mp4"))).toBeNull();
});

it("keeps a hundred ordinary reports visible, hides once for harm, and leaves later reports waiting", async () => {
  const id = await clip(),
    ids = Array.from({ length: 100 }, (_, i) => "person" + i);
  await db.user.createMany({ data: ids.map(id => ({ id, name: id, email: id + "@example.test" })) });
  await db.creatorReport.createMany({
    data: ids.map(userId => ({ userId, postId: id, reason: "copied", madeAt: now(), changedAt: now() })),
  });
  expect(await see(id)).toBeDefined();
  expect(await report(id)).toBe("kept");
  expect(await see(id)).toBeUndefined();
  expect(await creatorCases()).toMatchObject([{ id, count: 101, harm: true }]);
  expect(await leave(id)).toBe("done");
  expect(await report(id, "child", "second")).toBe("kept");
  expect(await see(id)).toBeDefined();
});

it("changes an open report, refuses one's own, keeps two reasons distinct and never edits an answer", async () => {
  const id = await clip(),
    seen = (await see(id))!;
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
  const a = await clip(),
    b = await clip(),
    c = await clip(),
    seen = (await see(c))!;
  for (const id of [a, b, c]) await report(id);
  expect(await see(b)).toBeUndefined();
  await leave(a);
  expect(await see(b)).toBeDefined();
  expect(await creatorCase(preview, b, clock)).toMatchObject({ hiding: false });
  expect(await see(c)).toBeDefined();
  expect(await creatorCases()).toHaveLength(2);
  await reportPost("second", seen, { reason: "child", note: null }, clock);
  expect(await see(c)).toBeUndefined();
  const d = await clip();
  await report(d);
  expect(await see(d)).toBeDefined();
  clock.advance(100);
  await down(b);
  expect(await db.creatorNotice.findFirst({ where: { postId: b, kind: "taken_down" } })).toMatchObject({
    gameId: "game",
  });
  expect(await see(d)).toBeUndefined();
  await back(b);
  expect(await db.creatorNotice.findFirst({ where: { postId: b, kind: "shown" } })).toMatchObject({ gameId: "game" });
  expect(await see(d)).toBeDefined();
  expect(await see(c)).toBeUndefined();
});

async function heldClip() {
  const post = await clipIn(db, "waiting"),
    thingId = clipIdOf(post, 1);
  const { id } = await db.aiFlag.create({
    data: { kind: "fan_clip", thingId, personId: "creator", reason: "unsure", wouldHide: false, at: now() },
  });
  return { post, id };
}

it("answers only a waiting upload in Held, never one's own, with one winner and one 409", async () => {
  const { id, post } = await heldClip();
  expect(await heldClips()).toMatchObject([{ id, video: `/media/fan/${post}/1/240.mp4` }]);
  expect(await see(post)).toBeUndefined();
  expect((await seenPosts(preview, "reports", [post])).get(post)?.files).toBe("asked");
  const own = await atWork(db, "creator", "owner"),
    a = await atWork(db, "checker", "checker"),
    b = await atWork(db, "second", "checker");
  const send = (staff: typeof a, fields: Record<string, unknown> = {}) =>
    answerFlag({
      params: { id },
      url: new URL(origin),
      locals: { staff, root, viewer: { userId: staff.userId, ageBand: "adult" } },
      request: new Request(origin, {
        method: "POST",
        headers: { origin, "content-type": "application/json" },
        body: JSON.stringify({ do: "show-clip", state: "waiting", ...fields }),
      }),
    } as never);
  expect((await send(own)).status).toBe(404);
  expect((await send(a, { state: "shown" })).status).toBe(400);
  expect((await send(a, { do: "send-back", reason: "other" })).status).toBe(400);
  expect((await send(a, { reason: "music" })).status).toBe(400);
  expect((await send(a, { unknown: true })).status).toBe(400);
  expect((await send(a, { do: "send-back", reason: "music", unknown: true })).status).toBe(400);
  const answers = await Promise.all([send(a), send(b, { do: "send-back", reason: "music" })]);
  expect(answers.map(r => r.status).sort()).toEqual([204, 409]);
  for (const r of answers) expect(r.headers.get("cache-control")).toBe("private, no-store");
  expect(await heldClips()).toEqual([]);
  expect(await db.creatorNotice.count({ where: { postId: post } })).toBe(1);
  expect(await db.creatorPost.findUniqueOrThrow({ where: { id: post } })).toMatchObject(
    answers[0]!.ok ? { state: "shown" } : { state: "sent_back", why: "music" },
  );
});

it("removes a locked upload from Held and its desk count", async () => {
  const { post, id } = await heldClip(),
    before = (await waitingCounts()).held;
  expect(await lockFanClip(clipIdOf(post, 1), "creator", { aiCallId: null }, now())).toMatchObject({ result: "done" });
  expect(await db.aiFlag.findUniqueOrThrow({ where: { id } })).toMatchObject({ decision: "locked", decidedAt: now() });
  expect(await heldClips()).toEqual([]);
  expect((await waitingCounts()).held).toBe(before - 1);
});

it("publishes the held round once and ignores deleted clips", async () => {
  const yes = await heldClip(),
    gone = await heldClip();
  expect(await answerHeldClip(yes.id, { by: checker, why: null }, now())).toBe("done");
  expect(await see(yes.post)).toBeDefined();
  await deletePost(root, "creator", gone.post, lockReportedPost);
  expect(await answerHeldClip(gone.id, { by: checker, why: null }, now())).toBe("gone");
  expect(await heldClips()).toEqual([]);
  expect(await see(gone.post)).toBeUndefined();
});

it("accepts each drawn reason and closes staff access until an appeal", async () => {
  for (const why of PERSON_WHY) {
    const { post, id } = await heldClip();
    expect(await answerHeldClip(id, { by: checker, why }, now())).toBe("done");
    expect(await db.creatorNotice.findFirst({ where: { postId: post } })).toMatchObject({ kind: "sent_back", why });
    expect((await seenPosts(preview, "reports", [post])).has(post)).toBe(false);
  }
});

it("requires another checker to answer an appeal about a clip sent back in Held", async () => {
  const { post, id } = await heldClip(),
    subjectId = clipIdOf(post, 1);
  const staff = await atWork(db, "checker", "checker"),
    other = await atWork(db, "second", "checker");
  expect(await answerHeldClip(id, { by: checker, why: "music" }, now())).toBe("done");
  expect(await askAbout("creator", "fan_clip", subjectId, "My song")).toBeNull();
  const ask = await db.appeal.findFirstOrThrow({ where: { subjectId } });
  expect(ask.firstCallById).toBe("checker");
  const [row] = await openAppeals(["fan_clip"], { id: "second", owner: false });
  expect(row?.decision).toMatchObject({ first: ["checker"], at: now() });
  const change = { change: true, why: "Original song", phoneKey: new Uint8Array(32) };
  expect(await answerAppeal(ask.id, { staff, press: checker }, change)).toBe("missing");
  expect(await answerAppeal(ask.id, { staff: other, press: pressBy("second") }, change)).toBeNull();
});

it("sends back after exactly three days even with gates shut and refuses a late yes", async () => {
  const { post, id } = await heldClip();
  clock.advance(3 * 86_400_000 - 1);
  await sweepCreators(root, clock);
  expect(await heldClips()).toHaveLength(1);
  clock.advance(1);
  await sweepCreators(root, clock);
  expect(await answerHeldClip(id, { by: checker, why: null }, now())).toBe("gone");
  await sweepCreators(root, clock);
  expect(await db.creatorPost.findUniqueOrThrow({ where: { id: post } })).toMatchObject({
    state: "sent_back",
    why: "unsure",
  });
  expect(await db.creatorNotice.findMany({ where: { postId: post } })).toMatchObject([
    { kind: "sent_back", why: "unsure" },
  ]);
  const subjectId = clipIdOf(post, 1);
  expect(await askAbout("creator", "fan_clip", subjectId, "My clip")).toBeNull();
  expect((await db.appeal.findFirstOrThrow({ where: { subjectId } })).firstCallById).toBeNull();
  expect(await openAppeals(["fan_clip"], { id: "checker", owner: false })).toMatchObject([{ decision: { first: [] } }]);
});

it("lets a non-author grant a sent-back appeal, then accepts a separate takedown appeal", async () => {
  const id = await clipIn(db, "sent_back"),
    subject = clipIdOf(id, 1);
  const ask = (userId: string, production = false, thing = subject) =>
    askAgain({
      url: new URL(origin),
      locals: { root: { auth: { production } }, viewer: { userId } },
      request: new Request(origin, {
        method: "POST",
        headers: { origin, "content-type": "application/json" },
        body: JSON.stringify({ kind: "fan_clip", id: thing, words: "I made this." }),
      }),
    } as never);
  const closed = await ask("creator", true);
  expect(closed.status).toBe(404);
  expect(closed.headers.get("cache-control")).toBe("private, no-store");
  expect((await ask("viewer")).status).toBe(404);
  expect((await ask("creator", false, clipIdOf(id, 2))).status).toBe(404);
  expect(
    await ownClipPage(
      { ...root, auth: { ...root.auth, production: false } },
      { userId: "creator", ageBand: "adult" },
      id,
      null,
      clock,
    ),
  ).toMatchObject({ appealClip: subject });
  expect((await ask("creator")).status).toBe(200);
  expect((await ask("creator")).status).toBe(409);
  const staff = await atWork(db, "checker", "checker"),
    self = await atWork(db, "creator", "owner");
  const [row] = await openAppeals(["fan_clip"], { id: "checker", owner: false });
  expect(row?.decision).toMatchObject({ first: [], sentBack: { video: `/media/fan/${id}/1/240.mp4` } });
  expect((await seenPosts(preview, "reports", [id])).get(id)?.files).toBe("asked");
  const change = { change: true, why: "Original video", phoneKey: new Uint8Array(32) };
  expect(await answerAppeal(row!.id, { staff: self, press: pressBy("creator") }, change)).toBe("missing");
  expect(await answerAppeal(row!.id, { staff, press: checker }, change)).toBeNull();
  expect(await answerAppeal(row!.id, { staff, press: checker }, change)).toBe("changed");
  expect(await see(id)).toBeDefined();
  await report(id, "copied");
  expect(await down(id)).toBe("done");
  expect((await ask("creator", false, id)).status).toBe(200);
  expect(await db.appeal.findMany({ select: { subjectId: true, firstCallById: true } })).toEqual(
    expect.arrayContaining([
      { subjectId: subject, firstCallById: null },
      { subjectId: id + "." + now().getTime(), firstCallById: "owner" },
    ]),
  );
});

it("never lets a stale appeal publish a replacement and gives that upload its own ask", async () => {
  const id = await clipIn(db, "sent_back"),
    first = clipIdOf(id, 1),
    next = clipIdOf(id, 2);
  expect(await askAbout("creator", "fan_clip", first, "Mine")).toBeNull();
  const ask = await db.appeal.findFirstOrThrow(),
    staff = await atWork(db, "checker", "checker");
  const original = await db.creatorPost.findUniqueOrThrow({ where: { id } });
  clock = new TestClock(new Date(original.sentAt!.getTime() + 1000).toISOString());
  expect(await startUpload("creator", id, clock)).toBe(2);
  await keepUpload("creator", id, { round: 2, type: "video/mp4", bytes: 1000 }, now());
  expect(await appealState("creator", "fan_clip", next)).toBeNull();
  for (const state of ["making", "waiting", "sent_back"] as const) await moveClip(db, id, state, now());
  expect(
    await answerAppeal(ask.id, { staff, press: checker }, { change: true, why: "Mine", phoneKey: new Uint8Array(32) }),
  ).toBe("changed");
  expect(await openAppeals(["fan_clip"], { id: "checker", owner: false })).toEqual([]);
  expect(await askAbout("creator", "fan_clip", first, "Mine")).toBe("missing");
  expect(await askAbout("creator", "fan_clip", next, "Also mine")).toBeNull();
});

it("allows an appeal for each takedown and corrects the original reports without moving the answer time", async () => {
  const id = await clip(),
    staff = await atWork(db, "owner", "owner"),
    other = await atWork(db, "checker", "checker");
  const ask = () => askAbout("creator", "fan_clip", id, "Please look again");
  await report(id);
  const first = now();
  await down(id);
  expect(await ask()).toBeNull();
  expect(await ask()).toBe("asked");
  expect(await back(id)).toBe("changed");
  const [request] = await openAppeals(["fan_clip"], { id: "checker", owner: false });
  expect((await db.appeal.findUniqueOrThrow({ where: { id: request!.id } })).subjectId).toBe(
    id + "." + first.getTime(),
  );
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
  const id = await stream("twitch"),
    other = await stream("kick");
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
  await db.creatorReport.create({
    data: { userId: "second", postId: id, reason: "copied", madeAt: at, changedAt: at },
  });
  expect(await down(id)).toBe("done");
  expect(await db.streamsStopped.count({ where: { postId: id } })).toBe(1);
});

it("edits a lone harm report in place and adds harm beside an open report on a hidden clip", async () => {
  const id = await clip();
  const send = (reason: string, userId = "viewer") =>
    POST({
      params: { post: id },
      url: new URL(origin),
      locals: { viewer: { userId, ageBand: "adult" }, root: preview },
      request: new Request(origin, {
        method: "POST",
        headers: { origin, "content-type": "application/json" },
        body: JSON.stringify({ reason }),
      }),
    } as never);
  expect((await send("child")).status).toBe(200);
  const original = await db.creatorReport.findFirstOrThrow();
  expect(await creatorCase(preview, id, clock)).toMatchObject({ hiding: true });
  expect((await send("copied")).status).toBe(200);
  expect(await db.creatorReport.findMany()).toMatchObject([{ id: original.id, reason: "copied" }]);
  expect(await see(id)).toBeDefined();
  expect((await send("child", "second")).status).toBe(200);
  expect(await see(id)).toBeUndefined();
  expect((await send("child")).status).toBe(200);
  expect(await db.creatorReport.count({ where: { userId: "viewer", closedAt: null } })).toBe(2);
  expect((await send("child")).status).toBe(409);
});

it("counts distinct accounts sharing any retained address, even after a session without one", async () => {
  const id = await clip(),
    expiresAt = now();
  await db.session.createMany({
    data: [null, "192.0.2.1", "192.0.2.1", "192.0.2.1"].map((ipAddress, i) => ({
      token: "test-session-" + i,
      userId: i === 3 ? "second" : "viewer",
      expiresAt,
      ipAddress,
    })),
  });
  await report(id, "copied");
  await report(id, "other", "second");
  expect(await creatorCase(preview, id, clock)).toMatchObject({ accounts: 2, same: 2, hiding: false });
});

it("allows only the lone Owner to answer a report on their own stream and end its stop", async () => {
  const id = await stream("twitch"),
    staff = await atWork(db, "creator", "owner");
  await atWork(db, "checker", "checker");
  await report(id, "copied");
  const event = (body: object) =>
    ({
      params: { post: id },
      url: new URL(origin),
      locals: { staff, viewer: { userId: "creator", ageBand: "adult" }, root },
      request: new Request(origin, {
        method: "PUT",
        headers: { origin, "content-type": "application/json" },
        body: JSON.stringify(body),
      }),
    }) as never;
  const take = () => PUT(event({ takeDown: "copied" }));
  expect((await take()).status).toBe(404);
  await db.staffMember.update({ where: { userId: "checker" }, data: { pausedAt: now() } });
  const own = { ...pressBy("creator"), alone: async () => true };
  expect(await answerReport(own, id, { leaveUp: true }, clock)).toBe("own");
  expect(await load(event({}))).toMatchObject({ view: { own: null } });
  expect((await take()).status).toBe(204);
  expect(await reportsWaiting()).toEqual({ n: 0, since: null });
  expect(await creatorCases()).toMatchObject([{ id, count: 0 }]);
  expect(await letChannelOn(own, id, clock)).toBe("none");
  expect((await PUT(event({ letOn: true }))).status).toBe(200);
  expect(await db.staffRecord.count({ where: { subjectId: id, actorId: "creator", doneAlone: true } })).toBe(2);
});

it("refuses malformed decisions before quota and never locks a different upload", async () => {
  const id = await clip(),
    staff = await atWork(db, "owner", "owner");
  await report(id, "other");
  const send = (body: object) =>
    PUT({
      params: { post: id },
      url: new URL(origin),
      locals: { staff, viewer: { userId: "owner" }, root },
      request: new Request(origin, {
        method: "PUT",
        headers: { origin, "content-type": "application/json" },
        body: JSON.stringify(body),
      }),
    } as never);
  for (const body of [{ lock: true }, { lock: true, round: 0 }, { takeDown: "other" }, { letOn: false }])
    expect((await send(body)).status).toBe(400);
  expect(await db.rateLimit.count()).toBe(0);
  expect((await send({ lock: true, round: 2 })).status).toBe(409);
  expect(await db.childSafetyCase.count()).toBe(0);
});

it("edits through the member route and explains duplicate harm even after the report hid the clip", async () => {
  const id = await clip();
  const send = (reason: string, userId = "viewer", from = origin) =>
    POST({
      params: { post: id },
      url: new URL(origin),
      locals: { viewer: userId ? { userId, ageBand: "adult" } : null, root: preview },
      request: new Request(origin, {
        method: "POST",
        headers: { origin: from, "content-type": "application/json" },
        body: JSON.stringify({ reason }),
      }),
    } as never);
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
  const a = await stream("twitch"),
    b = await stream("kick");
  await report(a, "copied");
  await report(b, "other");
  await down(a);
  await down(b);
  expect((await Promise.all([letChannelOn(owner, a, clock), letChannelOn(checker, b, clock)])).sort()).toEqual([
    "on",
    "others",
  ]);
  expect(await letChannelOn(owner, a, clock)).toBe("none");
  expect(await db.creatorNotice.count({ where: { kind: "streams_on" } })).toBe(1);
});

it("answers and ends a stop with the gates closed, keeps the file shut and refuses an unreported post", async () => {
  const staff = await atWork(db, "owner", "owner"),
    id = await stream("twitch"),
    none = await clip();
  const locals = { root, viewer: { userId: "owner", ageBand: "adult" }, staff };
  const event = (post: string, body = {}) =>
    ({
      locals,
      params: { post },
      url: new URL(origin),
      request: new Request(origin, {
        method: "PUT",
        headers: { origin, "content-type": "application/json" },
        body: JSON.stringify(body),
      }),
    }) as never;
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
