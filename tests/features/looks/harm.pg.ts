import { afterAll, beforeAll, beforeEach, expect, it as test } from "bun:test";
import { GAMES, MEMBERS, seed } from "../../../scripts/seed-preview.ts";
import { clearCases, lockWords } from "../../../src/features/childsafety/childsafety.ts";
import { reportWords, returnWords, sweepLooks } from "../../../src/features/looks/looks.ts";
import { setAiLimit, wantLook, type StaffJob } from "../../../src/features/record/record.ts";
import { answerReview, makerReviews, reviewRepository, reviewsOf } from "../../../src/features/reviews/reviews.ts";
import type { CaseView } from "../../../src/features/staff/rooms/child-safety.browser.ts";
import { shellOf } from "../../../src/features/staff/staff.ts";
import { repliesOf, thread } from "../../../src/features/talks/talks.ts";
import { systemClock } from "../../../src/lib/clock.ts";
import { createOffDecisions } from "../../../src/lib/server/ai-decisions.ts";
import { createOffWriter } from "../../../src/lib/server/ai-writer.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { createFakeLooker, type Look, type Looker } from "../../../src/lib/server/looker.ts";
import { POST as answer } from "../../../src/routes/api/staff/child-safety/[id=id]/+server.ts";
import { load as opened } from "../../../src/routes/staff/child-safety/[id=id]/+page.server.ts";
import type { PrismaClient } from "../../support/generated/prisma/client.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { atWork, pressBy } from "../../support/press.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";
import { key } from "../actions/handlers.ts";

// Possible harm to a child in what somebody wrote, from our AI's lock to the Owner's answer and the clearing (AI moderation spec,
// section 5). run.pg.ts has when it is locked, and that a deletion and a purge leave it.
const { id: gameId, slug } = GAMES[0], reporter = MEMBERS[1].id, origin = "https://example.test", DAY = 86_400_000;
const KINDS = ["review", "answer", "talk", "reply"] as const;
type Kind = (typeof KINDS)[number];
type Staff = { userId: string; job: StaffJob };
const ava: Staff = { userId: "ava", job: "owner" }, lena: Staff = { userId: "lena", job: "lead" }, rae: Staff = { userId: "rae", job: "checker" };
const show = { do: "show" }, report = { do: "report", number: "123456789" };
/** That it isn't harm, by someone who was shown that the post is still there, or that it is gone. */
const notHarm = { do: "not-harm", gone: false }, notHarmGone = { do: "not-harm", gone: true };
let database: TestDatabase, db: TestDatabase["prisma"], files: MemoryFileStore, made = 0;

const it = (title: string, body: () => Promise<void>) => test(title, () => inside(body), 60_000);
async function inside(work: () => Promise<void>) {
  let failed: unknown;
  await databasePerRequest(() => db, () => {})({ event: {} as never, resolve: async () => {
    try { await work(); } catch (cause) { failed = cause; }
    return new Response();
  } });
  if (failed) throw failed;
}
const viewer = (userId: string) => ({ userId, ageBand: "adult" as const });
const locals = ({ userId, job }: Staff) => ({ root: { files, play: {}, auth: {}, ai: { decisions: createOffDecisions(), writer: createOffWriter() } },
  viewer: { ...viewer(userId), name: userId, isStaff: true }, staff: { userId, job, ticks: [], firstWeek: false, solo: false, sessionId: userId + "-staff" } });
function press(staff: Staff, id: string, body: object) {
  const url = new URL(origin), request = new Request(url, { method: "POST", body: JSON.stringify(body), headers: { origin, "content-type": "application/json" } });
  return Promise.resolve(answer({ request, url, params: { id }, locals: locals(staff) } as never));
}
/** What the Owner's press comes to: its status, and what it says when it says something. */
async function said(id: string, body: object) {
  const response = await press(ava, id, body), text = await response.text();
  return [response.status, text ? JSON.parse(text) as unknown : null];
}
/** The case as this person opens it, or the status they get. */
async function open(id: string, staff = ava) {
  try { return (await opened({ url: new URL(origin), params: { id }, locals: locals(staff) } as never) as { view: CaseView }).view; }
  catch (cause) { return (cause as { status?: number }).status; }
}

async function person(page = true) {
  const id = "harm-writer-" + ++made;
  await db.user.create({ data: { id, name: "Somebody", email: id + "@example.test", adultOn: new Date("2000-01-01"), countryCode: "US", regionCode: "IL",
    ...page && { makerPage: { create: { name: "Somebody", handle: id, listed: true } } } } });
  return id;
}
const words = () => `[child 90] Meet me ${++made}`;
const wanted = (kind: Kind, thingId: string, personId: string) => db.$transaction(tx => wantLook(tx, { name: "fake" }, { kind, thingId, personId, at: new Date() }));
/** Posts by someone, reported once, with its look written down as saving it does. Whoever answers a review made its game. */
async function post(kind: Kind, by: string, wrote: string) {
  const at = new Date(), dates = { madeAt: at, changedAt: at }, reports = { create: { userId: reporter, reason: "other" as const, ...dates } };
  const review = { gameId, stars: 3, playedSeconds: 900, ...dates };
  let id: string;
  if (kind === "review") ({ id } = await db.playerReview.create({ data: { ...review, userId: by, words: wrote, reports } }));
  else if (kind === "answer") {
    await db.game.update({ where: { id: gameId }, data: { makerUserId: by } });
    ({ id } = await db.playerReview.create({ data: { ...review, userId: await person(), answer: { create: { userId: by, words: wrote, ...dates } },
      reports: { create: { ...reports.create, onAnswer: true } } } }));
  } else if (kind === "talk") ({ id } = await db.talk.create({ data: { gameId, userId: by, title: wrote, ...dates, reports } }));
  else {
    const talk = await db.talk.create({ data: { gameId, userId: reporter, title: "Any tips?", replyCount: 1, lastReplyAt: at, ...dates } });
    ({ id } = await db.talkReply.create({ data: { talkId: talk.id, userId: by, words: wrote, ...dates, reports } }));
  }
  await wanted(kind, id, by);
  return id;
}
/** All that is kept of a post, its reports and the count of its talk too. */
const whole = async (kind: Kind, id: string) => kind === "talk" ? await db.talk.findUnique({ where: { id }, include: { reports: true } })
  : kind === "reply" ? await db.talkReply.findUnique({ where: { id }, include: { reports: true, talk: true } })
  : await db.playerReview.findUnique({ where: { id }, include: { reports: true, answer: true } });
type Mark = { hiddenAt?: Date; hiddenById?: string | null; hiddenReason?: "scam"; changedAt?: Date };
const mark = (kind: Kind, id: string, data: Mark, wrote?: string): Promise<unknown> => kind === "review" ? db.playerReview.update({ where: { id }, data: { ...data, words: wrote } })
  : kind === "answer" ? db.reviewAnswer.update({ where: { reviewId: id }, data: { ...data, words: wrote } })
  : kind === "talk" ? db.talk.update({ where: { id }, data: { ...data, title: wrote } }) : db.talkReply.update({ where: { id }, data: { ...data, words: wrote } });
const remove = (kind: Kind, id: string): Promise<unknown> => kind === "review" ? db.playerReview.delete({ where: { id } })
  : kind === "answer" ? db.reviewAnswer.delete({ where: { reviewId: id } }) : kind === "talk" ? db.talk.delete({ where: { id } }) : db.talkReply.delete({ where: { id } });
/** How their own post reads to its writer: whether it is hidden, and whether what they wrote is there. */
async function reads(kind: Kind, id: string, by: string, wrote: string): Promise<unknown[]> {
  const found = kind === "review" ? (await reviewsOf(viewer(by), slug, { sort: "helpful", cursor: null }))?.mine
    : kind === "answer" ? (await makerReviews(viewer(by), slug))?.reviews.find(row => row.id === id)?.answer
    : kind === "talk" ? await thread(viewer(by), id)
    : (await repliesOf(viewer(by), (await db.talkReply.findUniqueOrThrow({ where: { id } })).talkId))?.replies.find(row => row.id === id);
  return [found?.hidden, JSON.stringify(found).includes(wrote)];
}

const fake = createFakeLooker();
/** Our AI looks at what waits. `meanwhile` happens while it does. */
function sweep(meanwhile: () => Promise<unknown> = () => Promise.resolve()) {
  if (fake.name === "off") throw new Error("The fake one looks");
  const looker: Looker = { ...fake, look: async (look: Look) => { await meanwhile(); return fake.look(look); } };
  return sweepLooks({ looker, files, looks: { saidKey: new Uint8Array(32) } } as never, systemClock, () => Promise.resolve());
}
/** Our AI locks this post. Answers its case. */
async function locked(id: string, meanwhile?: () => Promise<unknown>) {
  await sweep(meanwhile);
  return db.childSafetyCase.findFirstOrThrow({ where: { subjectId: id, notHarmAt: null, reportedAt: null } });
}
const caseOf = (id: string) => db.childSafetyCase.findUniqueOrThrow({ where: { id } });
const copyOf = async ({ lockedKey }: { lockedKey: string }) => { const found = await files.get(lockedKey); return found && await new Response(found.body).text(); };
/** Makes a wrong call this much older, as if that time had passed. Only a trigger that is off lets a test do it. */
const passes = (ms: number, id: string) => db.$transaction(async tx => {
  const { notHarmAt, clearsAt } = await tx.childSafetyCase.findUniqueOrThrow({ where: { id } });
  await tx.$executeRaw`ALTER TABLE "ChildSafetyCase" DISABLE TRIGGER USER`;
  await tx.childSafetyCase.update({ where: { id }, data: { notHarmAt: new Date(notHarmAt!.getTime() - ms), clearsAt: new Date(clearsAt!.getTime() - ms) } });
  await tx.$executeRaw`ALTER TABLE "ChildSafetyCase" ENABLE TRIGGER USER`;
});

beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  await seed(db as unknown as PrismaClient);
  // There is only ever one Owner, and the seed has its own.
  await db.staffMember.updateMany({ where: { job: "owner" }, data: { endedAt: new Date() } });
  for (const { userId, job } of [ava, lena, rae]) {
    await db.user.create({ data: { id: userId, name: "Name of " + userId, email: userId + "@example.test" } });
    await atWork(db, userId, job);
  }
}, 60_000);
afterAll(async () => { await database?.stop(); });
beforeEach(async () => {
  files = new MemoryFileStore();
  for (const table of [db.aiLook, db.aiFlag, db.aiHold, db.aiBudget, db.rateLimit, db.staffSwitch, db.moderationNotice] as { deleteMany(): Promise<unknown> }[]) await table.deleteMany();
  for (const name of ["StaffRecord", "AiCall", "ChildSafetyCase"]) await db.$executeRawUnsafe(`ALTER TABLE "${name}" DISABLE TRIGGER USER`);
  await db.$executeRaw`TRUNCATE "StaffRecord", "AiCall", "ChildSafetyCase" CASCADE`;
  for (const name of ["StaffRecord", "AiCall", "ChildSafetyCase"]) await db.$executeRawUnsafe(`ALTER TABLE "${name}" ENABLE TRIGGER USER`);
  await db.staffSwitch.create({ data: { name: "ai_looks", off: false, why: "A test", byId: "ava", at: new Date() } });
  await db.$transaction(tx => setAiLimit(tx, { limitMicros: 25_000_000, changedById: "ava", now: new Date() }));
  // The hourly job has been running.
  await inside(() => clearCases(files));
});

for (const kind of KINDS) for (const page of [true, false]) it(`keeps a ${kind} for the Owner alone and brings it back as it was, for a writer ${page ? "with" : "without"} a page`, async () => {
  const by = await person(page), wrote = words(), id = await post(kind, by, wrote), before = await whole(kind, id);
  expect(await reads(kind, id, by, wrote)).toEqual([false, true]);
  const row = await locked(id);
  // Its writer reads one line, with nothing that says why, and is sent nothing.
  expect([await reads(kind, id, by, wrote), await db.moderationNotice.count()]).toEqual([["checking", false], 0]);
  for (const staff of [lena, rae]) {
    expect(await open(row.id, staff)).toBe(404);
    for (const body of [show, report, notHarm]) expect((await press(staff, row.id, body)).status).toBe(404);
  }
  expect(await open(row.id)).toMatchObject({ kind: "words", type: "txt", uploaderId: by, wasUp: true, moving: false, byAi: true, lockedBy: null, post: { kind, back: "up" } });
  const shown = await press(ava, row.id, show);
  expect([shown.status, ...["cache-control", "content-type", "x-content-type-options"].map(name => shown.headers.get(name)), await shown.text()])
    .toEqual([200, "private, no-store", "text/plain; charset=utf-8", "nosniff", wrote]);

  expect(await said(row.id, notHarm)).toEqual([200, { result: "up" }]);
  expect(await whole(kind, id)).toEqual(before);
  expect([await reads(kind, id, by, wrote), await db.moderationNotice.count()]).toEqual([[false, true], 0]);
  expect(await db.staffRecord.findMany({ where: { action: "child_safety.not_harm" } })).toMatchObject([{ actorId: "ava", room: "child_safety", subjectId: row.id, detail: { back: true } }]);
  for (const body of [show, notHarm]) expect((await press(ava, row.id, body)).status).toBe(409);

  await passes(7 * DAY - 60_000, row.id);
  await clearCases(files);
  expect([(await caseOf(row.id)).facts, await copyOf(row)]).toEqual([row.facts, wrote]);
  await passes(60_000, row.id);
  await clearCases(files);
  expect([(await caseOf(row.id)).facts, await copyOf(row), await whole(kind, id)]).toEqual([{}, null, before]);
});

for (const kind of KINDS) it(`leaves a ${kind} down that was hidden for another reason too`, async () => {
  // A person took it down, or our AI hid it for something else, right before it was locked.
  for (const hiddenById of ["rae", null]) {
    const by = await person(), wrote = words(), id = await post(kind, by, wrote);
    const row = await locked(id, () => mark(kind, id, { hiddenAt: new Date(Date.now() - 1000), hiddenById, hiddenReason: "scam" })), before = await whole(kind, id);
    const read = hiddenById ? ["down", true] : ["checking", false];
    expect(await open(row.id)).toMatchObject({ post: { kind, back: "down" } });
    expect(await reads(kind, id, by, wrote)).toEqual(read);
    expect(await said(row.id, notHarm)).toEqual([200, { result: "down" }]);
    expect([await whole(kind, id), await reads(kind, id, by, wrote)]).toEqual([before, read]);
    expect(await db.staffRecord.findFirst({ where: { action: "child_safety.not_harm", subjectId: row.id } })).toMatchObject({ detail: { back: false } });
  }
});

for (const kind of KINDS) it(`keeps only our copy of a ${kind} that its writer deleted, and says so before the Owner answers`, async () => {
  const wrote = words(), id = await post(kind, await person(), wrote), row = await locked(id);
  expect(await said(row.id, notHarmGone)).toEqual([409, null]);
  await remove(kind, id);
  expect([await open(row.id), await copyOf(row)]).toMatchObject([{ post: { kind, back: "kept" } }, wrote]);
  expect(await said(row.id, notHarm)).toEqual([409, null]);
  expect(await caseOf(row.id)).toEqual(row);
  expect(await said(row.id, notHarmGone)).toEqual([200, { result: "kept" }]);
  await passes(7 * DAY, row.id);
  await clearCases(files);
  expect([(await caseOf(row.id)).facts, await copyOf(row)]).toEqual([{}, null]);
});

for (const kind of KINDS) it(`hides a ${kind} again when the Owner reports it after all, whatever it says by then`, async () => {
  const by = await person(), wrote = words(), id = await post(kind, by, wrote), row = await locked(id);
  expect(await said(row.id, notHarm)).toEqual([200, { result: "up" }]);
  await mark(kind, id, { changedAt: new Date() }, "Something else");
  expect(await reads(kind, id, by, "Something else")).toEqual([false, true]);
  expect(await said(row.id, report)).toEqual([204, null]);
  // The writer reads the same line as before, and nothing of the case is ever cleared.
  expect(await reads(kind, id, by, "Something else")).toEqual(["checking", false]);
  expect(await caseOf(row.id)).toEqual({ ...row, reportNumber: report.number, reportedAt: expect.any(Date), reportedById: "ava", settledAt: expect.any(Date) });
  await clearCases(files);
  expect([await copyOf(row), await said(row.id, notHarm), await db.moderationNotice.count()]).toEqual([wrote, [409, null], 0]);
});

it("never brings back a post that was reported in another case, and says nothing new to its writer", async () => {
  const by = await person(), id = await post("reply", by, words()), first = await locked(id), wrote = words();
  expect(await said(first.id, notHarm)).toEqual([200, { result: "up" }]);
  await mark("reply", id, { changedAt: new Date() }, wrote);
  await wanted("reply", id, by);
  const second = await locked(id);
  expect(await said(first.id, report)).toEqual([204, null]);
  expect(await said(second.id, notHarm)).toEqual([409, { result: "already" }]);
  expect(await said(second.id, report)).toEqual([204, null]);
  expect([await reads("reply", id, by, wrote), await db.moderationNotice.count()]).toEqual([["checking", false], 0]);
});

it("takes no answer from someone taken off staff after they pressed", async () => {
  const by = await person(), wrote = words(), row = await locked(await post("review", by, wrote)), gone = { ...pressBy("ava"), still: async () => false };
  expect([await returnWords(row.id, false, gone), await reportWords(row.id, report.number, gone)]).toEqual(["off", "off"]);
  expect([await caseOf(row.id), await reads("review", row.subjectId, by, wrote)]).toEqual([row, ["checking", false]]);
});

it("lets a maker answer a review again, or change their answer, once the Owner says it isn't harm", async () => {
  for (const kind of ["review", "answer"] as const) {
    const id = await post(kind, await person(), words()), row = await locked(id), { makerUserId } = await db.game.findUniqueOrThrow({ where: { id: gameId } });
    const reply = () => answerReview(reviewRepository(), viewer(makerUserId), key(), slug, id, { words: "Thanks for playing" });
    expect(await reply()).toBe(404);
    expect(await said(row.id, notHarm)).toEqual([200, { result: "up" }]);
    expect(await reply()).toEqual({ result: { id } });
  }
});

it("puts what our AI locked first in the Owner's rooms, and in nobody else's", async () => {
  const shell = (staff: Staff) => shellOf(["/staff/desk", "/staff/child-safety", "/staff/held"])(locals(staff) as never);
  const row = await locked(await post("talk", await person(), words()));
  expect(await shell(ava)).toMatchObject({ unreported: { count: 1, since: row.lockedAt.toISOString() }, rooms: [{ id: "child_safety" }, { id: "desk" }, { id: "held" }] });
  for (const staff of [lena, rae]) {
    const { unreported, rooms } = await shell(staff);
    expect([unreported, rooms.map(({ id }) => id)]).toEqual([null, ["desk", "held"]]);
  }
  expect(await said(row.id, notHarm)).toEqual([200, { result: "up" }]);
  expect((await shell(ava)).unreported).toBeNull();
});

it("clears nothing about someone without a page while another lock of theirs isn't over", async () => {
  const by = await person(false), wrote = words(), row = await locked(await post("reply", by, wrote)), seen = { over: false };
  expect(await said(row.id, notHarm)).toEqual([200, { result: "up" }]);
  await passes(7 * DAY, row.id);
  const { clearing } = await db.$transaction(async tx => {
    // As a look does it: the writer's account first, and the case last.
    await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${by} FOR KEY SHARE`;
    await lockWords(tx, { kind: "talk", id: "another", lockedKey: "locked/words/talk/another/1.txt", sentAt: new Date(), writerId: by, aiCallId: null }, new Date());
    const clearing = clearCases(files).then(() => { seen.over = true; });
    for (let i = 0; ; i++) {
      const [found] = await db.$queryRaw<{ n: number }[]>`SELECT count(*)::int AS n FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'`;
      if (found!.n) break;
      if (i > 200) throw new Error("Nothing waits");
      await Bun.sleep(10);
    }
    expect(seen.over).toBe(false);
    return { clearing };
  }, { timeout: 30_000 });
  await clearing;
  expect([seen.over, (await caseOf(row.id)).facts, await copyOf(row)]).toEqual([true, row.facts, wrote]);
});
