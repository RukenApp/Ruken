import * as sentry from "@sentry/sveltekit";
import { afterAll, beforeAll, beforeEach, expect, spyOn, it as test } from "bun:test";
import { GAMES, MEMBERS, seed } from "../../../scripts/seed-preview.ts";
import { beginDeletion, finishDeletion } from "../../../src/features/accounts/repository.ts";
import { clearCases, lockWords, wordsLocked, type SafetyFacts } from "../../../src/features/childsafety/childsafety.ts";
import { reportWords, returnWords, sweepLooks } from "../../../src/features/looks/looks.ts";
import { leavers } from "../../../src/features/money/store/leaving.ts";
import { pageEditor } from "../../../src/features/profiles/profiles.ts";
import { editorRepository } from "../../../src/features/profiles/repository.ts";
import { appendRecord, setAiLimit, wantLook, type StaffJob } from "../../../src/features/record/record.ts";
import { answerReview, makerReviews, reviewRepository, reviewsOf } from "../../../src/features/reviews/reviews.ts";
import { rolesOf } from "../../../src/features/staff/jobs.ts";
import type { CaseView } from "../../../src/features/staff/rooms/child-safety.browser.ts";
import { heldRows, judgedThings } from "../../../src/features/staff/repository.ts";
import type { GonePost, ReportedPost } from "../../../src/features/staff/views.ts";
import { shellOf } from "../../../src/features/staff/staff.ts";
import { moderatePost, repliesOf, talkRepository, thread } from "../../../src/features/talks/talks.ts";
import { systemClock } from "../../../src/lib/clock.ts";
import { createOffDecisions } from "../../../src/lib/server/ai-decisions.ts";
import { createOffWriter } from "../../../src/lib/server/ai-writer.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { createFakeLinkChecker } from "../../../src/lib/server/link-check.ts";
import { createFakeLooker, type Look, type Looker } from "../../../src/lib/server/looker.ts";
import { createFakePictureChecker } from "../../../src/lib/server/picture-check.ts";
import { POST as lockIt } from "../../../src/routes/api/staff/child-safety/+server.ts";
import { POST as answer } from "../../../src/routes/api/staff/child-safety/[id=id]/+server.ts";
import { POST as decide } from "../../../src/routes/api/staff/held/[id=id]/+server.ts";
import { load as opened } from "../../../src/routes/staff/child-safety/[id=id]/+page.server.ts";
import { load as onReport } from "../../../src/routes/staff/reports/post/[kind=post]/[id=id]/+page.server.ts";
import type { PrismaClient } from "../../support/generated/prisma/client.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { oldFiles } from "../../support/old-files.ts";
import { atWork, pressBy } from "../../support/press.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";
import { key } from "../actions/handlers.ts";

// Possible harm to a child in what somebody wrote, from our AI's lock or a person's to the Owner's answer and the clearing (AI
// moderation spec, section 5). run.pg.ts has when it is locked, and that a deletion and a purge leave it.
const { id: gameId, slug, name: game } = GAMES[0],
  reporter = MEMBERS[1].id,
  origin = "https://example.test",
  DAY = 86_400_000;
const KINDS = ["review", "answer", "talk", "reply"] as const;
type Kind = (typeof KINDS)[number];
type Staff = { userId: string; job: StaffJob };
const ava: Staff = { userId: "ava", job: "owner" },
  lena: Staff = { userId: "lena", job: "lead" },
  rae: Staff = { userId: "rae", job: "checker" };
const show = { do: "show" },
  report = { do: "report", number: "123456789" };
/** That it isn't harm, by someone who was shown that the post is still there, or that it is gone. */
const notHarm = { do: "not-harm", gone: false },
  notHarmGone = { do: "not-harm", gone: true };
/** As it is once the Privacy page covers a lock of a post. */
const looks = { saidKey: new Uint8Array(32), postLockSince: "2027-01-31" as string | null };
let database: TestDatabase,
  db: TestDatabase["prisma"],
  files: MemoryFileStore,
  made = 0;

const it = (title: string, body: () => Promise<void>) => test(title, () => inside(body), 60_000);
async function inside(work: () => Promise<void>) {
  let failed: unknown;
  await databasePerRequest(
    () => db,
    () => {},
  )({
    event: {} as never,
    resolve: async () => {
      try {
        await work();
      } catch (cause) {
        failed = cause;
      }
      return new Response();
    },
  });
  if (failed) throw failed;
}
const viewer = (userId: string) => ({ userId, ageBand: "adult" as const });
const locals = ({ userId, job }: Staff) => ({
  root: { files, looks, play: {}, auth: {}, ai: { decisions: createOffDecisions(), writer: createOffWriter() } },
  viewer: { ...viewer(userId), name: userId, isStaff: true },
  staff: { userId, job, ticks: [], firstWeek: false, solo: false, sessionId: userId + "-staff" },
});
function send(route: unknown, staff: Staff, params: object, body: object) {
  const url = new URL(origin),
    request = new Request(url, {
      method: "POST",
      body: JSON.stringify(body),
      headers: { origin, "content-type": "application/json" },
    });
  return Promise.resolve(
    (route as (event: object) => Response | Promise<Response>)({ request, url, params, locals: locals(staff) }),
  );
}
const press = (staff: Staff, id: string, body: object) => send(answer, staff, { id }, body);
/** What the Owner's press comes to: its status, and what it says when it says something. */
async function said(id: string, body: object) {
  const response = await press(ava, id, body),
    text = await response.text();
  return [response.status, text ? (JSON.parse(text) as unknown) : null];
}
/** The case as this person opens it, or the status they get. */
async function open(id: string, staff = ava) {
  try {
    return (
      (await opened({ url: new URL(origin), params: { id }, locals: locals(staff) } as never)) as { view: CaseView }
    ).view;
  } catch (cause) {
    return (cause as { status?: number }).status;
  }
}
/** The page of a post as this person opens it, or the status they get. */
async function pageOf(staff: Staff, kind: Kind, id: string) {
  try {
    return (
      (await onReport({ url: new URL(origin), params: { kind, id }, locals: locals(staff) } as never)) as {
        view: ReportedPost | GonePost;
      }
    ).view;
  } catch (cause) {
    return (cause as { status?: number }).status;
  }
}

async function person(page = true) {
  const id = "harmwriter" + ++made;
  await db.user.create({
    data: {
      id,
      name: "Somebody",
      email: id + "@example.test",
      adultOn: new Date("2000-01-01"),
      countryCode: "US",
      regionCode: "IL",
      ...(page && { makerPage: { create: { name: "Somebody", handle: id, listed: true } } }),
    },
  });
  return id;
}
const words = () => `[child 90] Meet me ${++made}`;
const wanted = (kind: Kind, thingId: string, personId: string) =>
  db.$transaction(tx => wantLook(tx, { name: "fake" }, { kind, thingId, personId, at: new Date() }));
/** Posts by someone, reported once, with its look written down as saving it does. Whoever answers a review made its game. */
async function post(kind: Kind, by: string, wrote: string) {
  const at = new Date(),
    dates = { madeAt: at, changedAt: at },
    reports = { create: { userId: reporter, reason: "other" as const, ...dates } };
  const review = { gameId, stars: 3, playedSeconds: 900, ...dates };
  let id: string;
  if (kind === "review")
    ({ id } = await db.playerReview.create({ data: { ...review, userId: by, words: wrote, reports } }));
  else if (kind === "answer") {
    await db.game.update({ where: { id: gameId }, data: { makerUserId: by } });
    ({ id } = await db.playerReview.create({
      data: {
        ...review,
        words: "Too short for me",
        userId: await person(),
        answer: { create: { userId: by, words: wrote, ...dates } },
        reports: { create: { ...reports.create, onAnswer: true } },
      },
    }));
  } else if (kind === "talk")
    ({ id } = await db.talk.create({ data: { gameId, userId: by, title: wrote, ...dates, reports } }));
  else {
    const talk = await db.talk.create({
      data: { gameId, userId: reporter, title: "Any tips?", replyCount: 1, lastReplyAt: at, ...dates },
    });
    ({ id } = await db.talkReply.create({ data: { talkId: talk.id, userId: by, words: wrote, ...dates, reports } }));
  }
  await wanted(kind, id, by);
  return id;
}
/** All that is kept of a post, its reports and the count of its talk too. */
const whole = async (kind: Kind, id: string) =>
  kind === "talk"
    ? await db.talk.findUnique({ where: { id }, include: { reports: true } })
    : kind === "reply"
      ? await db.talkReply.findUnique({ where: { id }, include: { reports: true, talk: true } })
      : await db.playerReview.findUnique({ where: { id }, include: { reports: true, answer: true } });
type Mark = { hiddenAt?: Date; hiddenById?: string | null; hiddenReason?: "scam"; changedAt?: Date };
const mark = (kind: Kind, id: string, data: Mark, wrote?: string): Promise<unknown> =>
  kind === "review"
    ? db.playerReview.update({ where: { id }, data: { ...data, words: wrote } })
    : kind === "answer"
      ? db.reviewAnswer.update({ where: { reviewId: id }, data: { ...data, words: wrote } })
      : kind === "talk"
        ? db.talk.update({ where: { id }, data: { ...data, title: wrote } })
        : db.talkReply.update({ where: { id }, data: { ...data, words: wrote } });
/** What a post says of itself: when its words last changed, and whether it is hidden. */
const now = async (kind: Kind, id: string): Promise<{ changedAt: Date; hiddenAt: Date | null }> =>
  kind === "review"
    ? await db.playerReview.findUniqueOrThrow({ where: { id } })
    : kind === "answer"
      ? await db.reviewAnswer.findUniqueOrThrow({ where: { reviewId: id } })
      : kind === "talk"
        ? await db.talk.findUniqueOrThrow({ where: { id } })
        : await db.talkReply.findUniqueOrThrow({ where: { id } });
/** Someone on staff locks a post as it reads now, or with something else in what they send. Answers the status. */
const lock = async (staff: Staff, kind: Kind, id: string, more: object = {}) =>
  (
    await send(
      lockIt,
      staff,
      {},
      { room: "held", kind, id, version: (await now(kind, id)).changedAt.toISOString(), ...more },
    )
  ).status;
const remove = (kind: Kind, id: string): Promise<unknown> =>
  kind === "review"
    ? db.playerReview.delete({ where: { id } })
    : kind === "answer"
      ? db.reviewAnswer.delete({ where: { reviewId: id } })
      : kind === "talk"
        ? db.talk.delete({ where: { id } })
        : db.talkReply.delete({ where: { id } });
/** How their own post reads to its writer: whether it is hidden, and whether what they wrote is there. */
async function reads(kind: Kind, id: string, by: string, wrote: string): Promise<unknown[]> {
  const found =
    kind === "review"
      ? (await reviewsOf(viewer(by), slug, { sort: "helpful", cursor: null }))?.mine
      : kind === "answer"
        ? (await makerReviews(viewer(by), slug))?.reviews.find(row => row.id === id)?.answer
        : kind === "talk"
          ? await thread(viewer(by), id)
          : (
              await repliesOf(viewer(by), (await db.talkReply.findUniqueOrThrow({ where: { id } })).talkId)
            )?.replies.find(row => row.id === id);
  return [found?.hidden, JSON.stringify(found).includes(wrote)];
}

const fake = createFakeLooker();
/** Our AI looks at what waits. `meanwhile` happens while it does. */
function sweep(meanwhile: () => Promise<unknown> = () => Promise.resolve()) {
  if (fake.name === "off") throw new Error("The fake one looks");
  const looker: Looker = {
    ...fake,
    look: async (look: Look) => {
      await meanwhile();
      return fake.look(look);
    },
  };
  return sweepLooks({ looker, files, looks } as never, systemClock, () => Promise.resolve());
}
/** Does this the first time it is called, and nothing after. */
function once(work: () => Promise<unknown>) {
  let done = false;
  return async () => {
    if (!done) {
      done = true;
      await work();
    }
  };
}
/** The Owner opens the words of a case. Nobody can say that words they never read aren't harm. */
const openWords = async (id: string) => {
  expect((await press(ava, id, show)).status).toBe(200);
};
/** Our AI locks this post, and the Owner opens its words. Answers its case. */
async function locked(id: string, meanwhile?: () => Promise<unknown>) {
  await sweep(meanwhile);
  const row = await db.childSafetyCase.findFirstOrThrow({
    where: { subjectId: id, notHarmAt: null, reportedAt: null },
  });
  await openWords(row.id);
  return row;
}
const caseOf = (id: string) => db.childSafetyCase.findUniqueOrThrow({ where: { id } });
/** Every case about a post, the first one first. */
const casesOf = (subjectId: string) =>
  db.childSafetyCase.findMany({ where: { subjectId }, orderBy: { lockedAt: "asc" } });
/** What this person was told, the first of it first. */
const told = async (userId: string) =>
  (await db.moderationNotice.findMany({ where: { userId }, orderBy: { at: "asc" } })).map(({ kind, reason }) => [
    kind,
    reason,
  ]);
const HID = ["post_hidden", null],
  BACK = ["post_back", null];
/** Where a post was, as a case keeps it. */
const placeOf = async (kind: Kind, id: string) => ({
  game,
  address:
    `/g/${slug}/` +
    (kind === "talk"
      ? "talks/" + id
      : kind === "reply"
        ? "talks/" + (await db.talkReply.findUniqueOrThrow({ where: { id } })).talkId
        : "reviews"),
  answers: kind === "answer" ? "Too short for me" : kind === "reply" ? "Any tips?" : null,
});
const copyOf = async ({ lockedKey }: { lockedKey: string }) => {
  const found = await files.get(lockedKey);
  return found && (await new Response(found.body).text());
};
/** Makes a wrong call this much older, as if that time had passed. Only a trigger that is off lets a test do it. */
const passes = (ms: number, id: string) =>
  db.$transaction(async tx => {
    const { notHarmAt, clearsAt } = await tx.childSafetyCase.findUniqueOrThrow({ where: { id } });
    await tx.$executeRaw`ALTER TABLE "ChildSafetyCase" DISABLE TRIGGER USER`;
    await tx.childSafetyCase.update({
      where: { id },
      data: { notHarmAt: new Date(notHarmAt!.getTime() - ms), clearsAt: new Date(clearsAt!.getTime() - ms) },
    });
    await tx.$executeRaw`ALTER TABLE "ChildSafetyCase" ENABLE TRIGGER USER`;
  });

beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  await seed(db as unknown as PrismaClient);
  await oldFiles(db);
  // There is only ever one Owner, and the seed has its own.
  await db.staffMember.updateMany({ where: { job: "owner" }, data: { endedAt: new Date() } });
  for (const { userId, job } of [ava, lena, rae]) {
    await db.user.create({ data: { id: userId, name: "Name of " + userId, email: userId + "@example.test" } });
    await atWork(db, userId, job);
  }
}, 60_000);
afterAll(async () => {
  await database?.stop();
});
beforeEach(async () => {
  files = new MemoryFileStore();
  for (const table of [
    db.aiLook,
    db.aiFlag,
    db.aiHold,
    db.aiBudget,
    db.rateLimit,
    db.staffSwitch,
    db.moderationNotice,
  ] as { deleteMany(): Promise<unknown> }[])
    await table.deleteMany();
  for (const name of ["StaffRecord", "AiCall", "ChildSafetyCase"])
    await db.$executeRawUnsafe(`ALTER TABLE "${name}" DISABLE TRIGGER USER`);
  await db.$executeRaw`TRUNCATE "StaffRecord", "AiCall", "ChildSafetyCase" CASCADE`;
  for (const name of ["StaffRecord", "AiCall", "ChildSafetyCase"])
    await db.$executeRawUnsafe(`ALTER TABLE "${name}" ENABLE TRIGGER USER`);
  await db.staffSwitch.create({ data: { name: "ai_looks", off: false, why: "A test", byId: "ava", at: new Date() } });
  await db.$transaction(tx => setAiLimit(tx, { limitMicros: 25_000_000, changedById: "ava", now: new Date() }));
  // The hourly job has been running.
  await inside(() => clearCases(files));
});

for (const kind of KINDS)
  for (const page of [true, false])
    it(`keeps a ${kind} for the Owner alone and brings it back as it was, for a writer ${page ? "with" : "without"} a page`, async () => {
      const by = await person(page),
        wrote = words(),
        id = await post(kind, by, wrote),
        before = await whole(kind, id);
      expect(await reads(kind, id, by, wrote)).toEqual([false, true]);
      const row = await locked(id);
      // Its writer reads one line and is sent another, with nothing that says why. Any post our AI hides has both.
      expect([await reads(kind, id, by, wrote), await told(by), await db.moderationNotice.count()]).toEqual([
        ["checking", false],
        [HID],
        1,
      ]);
      for (const staff of [lena, rae]) {
        expect(await open(row.id, staff)).toBe(404);
        for (const body of [show, report, notHarm]) expect((await press(staff, row.id, body)).status).toBe(404);
      }
      expect(await open(row.id)).toMatchObject({
        kind: "words",
        type: "txt",
        uploaderId: by,
        wasUp: true,
        moving: false,
        byAi: true,
        lockedBy: null,
        post: { kind, back: "up" },
        facts: { name: "Somebody", post: await placeOf(kind, id) },
      });
      const shown = await press(ava, row.id, show);
      expect([
        shown.status,
        ...["cache-control", "content-type", "x-content-type-options"].map(name => shown.headers.get(name)),
        await shown.text(),
      ]).toEqual([200, "private, no-store", "text/plain; charset=utf-8", "nosniff", wrote]);

      expect(await said(row.id, notHarm)).toEqual([200, { result: "up" }]);
      expect(await whole(kind, id)).toEqual(before);
      expect([await reads(kind, id, by, wrote), await told(by), await db.aiFlag.count()]).toEqual([
        [false, true],
        [HID, BACK],
        0,
      ]);
      expect(await db.staffRecord.findMany({ where: { action: "child_safety.not_harm" } })).toMatchObject([
        { actorId: "ava", room: "child_safety", subjectId: row.id, detail: { back: true } },
      ]);
      for (const body of [show, notHarm]) expect((await press(ava, row.id, body)).status).toBe(409);

      await passes(7 * DAY - 60_000, row.id);
      await clearCases(files);
      expect([(await caseOf(row.id)).facts, await copyOf(row)]).toEqual([row.facts, wrote]);
      await passes(60_000, row.id);
      await clearCases(files);
      expect([(await caseOf(row.id)).facts, await copyOf(row), await whole(kind, id)]).toEqual([{}, null, before]);
    });

for (const kind of KINDS)
  it(`leaves a ${kind} down that was hidden for another reason too`, async () => {
    // A person took it down, or our AI hid it for something else, right before it was locked.
    for (const hiddenById of ["rae", null]) {
      const by = await person(),
        wrote = words(),
        id = await post(kind, by, wrote);
      const row = await locked(id, () =>
          mark(kind, id, { hiddenAt: new Date(Date.now() - 1000), hiddenById, hiddenReason: "scam" }),
        ),
        before = await whole(kind, id);
      const read = hiddenById ? ["down", true] : ["checking", false];
      expect(await open(row.id)).toMatchObject({ post: { kind, back: "down" } });
      expect(await reads(kind, id, by, wrote)).toEqual(read);
      expect(await said(row.id, notHarm)).toEqual([200, { result: "down" }]);
      expect([await whole(kind, id), await reads(kind, id, by, wrote)]).toEqual([before, read]);
      expect(
        await db.staffRecord.findFirst({ where: { action: "child_safety.not_harm", subjectId: row.id } }),
      ).toMatchObject({ detail: { back: false } });
    }
  });

for (const kind of KINDS)
  it(`keeps what a ${kind} said before it was changed, for the Owner alone, and leaves the new words to everyone else`, async () => {
    const by = await person(),
      wrote = words(),
      id = await post(kind, by, wrote),
      place = await placeOf(kind, id);
    const row = await locked(
        id,
        once(() => mark(kind, id, { changedAt: new Date() }, "Something else")),
      ),
      before = await whole(kind, id);
    expect([
      row.wasUp,
      (row.facts as SafetyFacts).post,
      await copyOf(row),
      await reads(kind, id, by, "Something else"),
      await told(by),
    ]).toEqual([false, place, wrote, [false, true], []]);
    expect(await open(row.id)).toMatchObject({ wasUp: false, post: { kind, back: "edited" } });
    expect(await (await press(ava, row.id, show)).text()).toBe(wrote);
    // The case holds only its copy, so staff look after what the post says now.
    expect(await db.$transaction(tx => wordsLocked({ kind, id }, tx))).toBe(false);
    expect(await said(row.id, notHarm)).toEqual([200, { result: "edited" }]);
    // Nor does a report after all hide it.
    expect(await said(row.id, report)).toEqual([204, null]);
    expect([await whole(kind, id), await told(by), (await casesOf(id)).length]).toEqual([before, [], 1]);
  });

for (const kind of KINDS)
  it(`hides a ${kind} that says the locked words again, in a case of its own, and says so before the Owner answers`, async () => {
    const by = await person(),
      wrote = `[child 90] [scam 97] Free coins ${++made} for all of you`,
      id = await post(kind, by, wrote);
    const first = await locked(
      id,
      once(() => mark(kind, id, { changedAt: new Date() }, "Something else")),
    );
    await mark(kind, id, { changedAt: new Date() }, wrote);
    // The save's own run, or the hourly job, still has to come by.
    expect(await open(first.id)).toMatchObject({ wasUp: false, post: { kind, back: "stays" } });
    await sweep();
    const [, second, ...more] = await casesOf(id);
    expect([more, second, await copyOf(second!), await reads(kind, id, by, wrote), await told(by)]).toMatchObject([
      [],
      { lockedById: "ai", wasUp: true, aiCallId: null },
      wrote,
      ["checking", false],
      [HID],
    ]);
    expect([await open(first.id), await open(second!.id)]).toMatchObject([
      { post: { back: "down" } },
      { post: { back: "up" } },
    ]);
    // One "not harm" is about the words, so nothing hides them for the older case. With no answer about them, our AI looks at the rest.
    await openWords(second!.id);
    expect(await said(second!.id, notHarm)).toEqual([200, { result: "up" }]);
    await sweep();
    expect([await open(first.id), await reads(kind, id, by, wrote), await db.aiFlag.findMany()]).toMatchObject([
      { post: { back: "stays" } },
      [false, true],
      [{ kind, thingId: id, reason: "scam", decidedAt: null }],
    ]);
    // A report of the same words does, for good, and they need no third copy.
    expect(await said(first.id, report)).toEqual([204, null]);
    await sweep();
    expect([await reads(kind, id, by, wrote), (await casesOf(id)).length, files.keys().length]).toEqual([
      ["checking", false],
      2,
      2,
    ]);
  });

for (const late of [false, true])
  it(`hides a post that says the reported words again, when the Owner reports them ${late ? "after all" : "at once"}`, async () => {
    const by = await person(),
      wrote = words(),
      id = await post("talk", by, wrote);
    const first = await locked(
      id,
      once(() => mark("talk", id, { changedAt: new Date() }, "Something else")),
    );
    await mark("talk", id, { changedAt: new Date() }, wrote);
    if (late) expect(await said(first.id, notHarm)).toEqual([200, { result: "stays" }]);
    expect(await said(first.id, report)).toEqual([204, null]);
    const [, second, ...more] = await casesOf(id);
    expect([more, second, await copyOf(second!), await reads("talk", id, by, wrote), await told(by)]).toMatchObject([
      [],
      { lockedById: "ava", wasUp: true },
      wrote,
      ["checking", false],
      [HID],
    ]);
    // The words are reported, so the other answer about their second copy shows nothing.
    await openWords(second!.id);
    expect([await said(second!.id, notHarm), await reads("talk", id, by, wrote), await told(by)]).toEqual([
      [200, { result: "down" }],
      ["checking", false],
      [HID],
    ]);
  });

it("leaves words up that come back after the Owner said they aren't harm, and asks staff about the rest of them", async () => {
  const by = await person(),
    wrote = `[child 90] [scam 97] Free coins ${++made} for all of you`,
    id = await post("talk", by, wrote);
  const row = await locked(
    id,
    once(() => mark("talk", id, { changedAt: new Date() }, "Something else")),
  );
  expect(await said(row.id, notHarm)).toEqual([200, { result: "edited" }]);
  await mark("talk", id, { changedAt: new Date() }, wrote);
  await wanted("talk", id, by);
  await sweep();
  expect([await reads("talk", id, by, wrote), await told(by), (await casesOf(id)).length]).toEqual([
    [false, true],
    [],
    1,
  ]);
  expect(await db.aiFlag.findMany()).toMatchObject([{ kind: "talk", thingId: id, reason: "scam", decidedAt: null }]);
});

for (const kind of KINDS)
  it(`asks staff about all else our AI said of a ${kind} once the Owner says that it isn't harm to a child`, async () => {
    const by = await person(),
      wrote = `[child 90] [scam 97] Free coins ${++made} for all of you`,
      id = await post(kind, by, wrote),
      row = await locked(id);
    expect(await db.aiFlag.count()).toBe(0);
    expect(await said(row.id, notHarm)).toEqual([200, { result: "up" }]);
    const card = {
      kind,
      thingId: id,
      personId: by,
      reason: "scam",
      wouldHide: true,
      aiCallId: row.aiCallId,
      decidedAt: null,
    };
    expect([await db.aiFlag.findMany(), await reads(kind, id, by, wrote)]).toMatchObject([[card], [false, true]]);
    // Saving the same words again doesn't get rid of it.
    await wanted(kind, id, by);
    await sweep();
    expect(await db.aiFlag.findMany({ orderBy: { at: "asc" } })).toMatchObject([{ decision: "changed" }, card]);
    expect((await casesOf(id)).length).toBe(1);
  });

it("still leaves words alone that staff let stay after that, once our AI no longer asks who may need help", async () => {
  await db.staffSwitch.create({
    data: { name: "ai_look_care", off: false, why: "A test", byId: "ava", at: new Date() },
  });
  const wrote = `[child 90] [scam 97] Free coins ${++made} for all of you`,
    id = await post("reply", await person(), wrote),
    row = await locked(id);
  expect(await said(row.id, notHarm)).toEqual([200, { result: "up" }]);
  expect(await db.aiFlag.count({ where: { thingId: id, decidedAt: null } })).toBe(1);
  await db.staffAssignment.createMany({
    skipDuplicates: true,
    data: rolesOf("checker").map(role => ({ userId: rae.userId, role })),
  });
  const { changedAt } = await db.talkReply.findUniqueOrThrow({ where: { id } });
  expect(
    await moderatePost(
      talkRepository(),
      viewer(rae.userId),
      key(),
      { replyId: id },
      { action: "leave", version: changedAt.toISOString(), reason: null },
      pressBy(rae.userId),
    ),
  ).toMatchObject({ result: { hidden: false } });
  await db.staffSwitch.deleteMany({ where: { name: "ai_look_care" } });
  // Someone else writes the same under a talk that says the same.
  const again = await post("reply", await person(), wrote);
  await sweep();
  expect([
    await casesOf(again),
    await db.aiFlag.count({ where: { thingId: again } }),
    (await now("reply", again)).hiddenAt,
  ]).toEqual([[], 0, null]);
});

for (const kind of KINDS)
  it(`keeps only our copy of a ${kind} that its writer deleted, and says so before the Owner answers`, async () => {
    const wrote = words(),
      id = await post(kind, await person(), wrote),
      row = await locked(id);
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

for (const kind of KINDS)
  it(`hides a ${kind} again when the Owner reports it after all, whatever it says by then`, async () => {
    const by = await person(),
      wrote = words(),
      id = await post(kind, by, wrote),
      row = await locked(id);
    expect(await said(row.id, notHarm)).toEqual([200, { result: "up" }]);
    await mark(kind, id, { changedAt: new Date() }, "Something else");
    expect(await reads(kind, id, by, "Something else")).toEqual([false, true]);
    expect(await said(row.id, report)).toEqual([204, null]);
    // The writer reads the same lines as before, and nothing of the case is ever cleared.
    expect([await reads(kind, id, by, "Something else"), await told(by)]).toEqual([
      ["checking", false],
      [HID, BACK, HID],
    ]);
    expect(await caseOf(row.id)).toEqual({
      ...row,
      reportNumber: report.number,
      reportedAt: expect.any(Date),
      reportedById: "ava",
      settledAt: expect.any(Date),
    });
    await clearCases(files);
    expect([await copyOf(row), await said(row.id, notHarm)]).toEqual([wrote, [409, null]]);
    // What it says by now has a copy too, in a case of its own. That one can end, and the post stays down for the first.
    const [, newer, ...more] = await casesOf(id);
    expect([more, newer, await copyOf(newer!)]).toMatchObject([
      [],
      { lockedById: "ava", wasUp: true, aiCallId: null, facts: { post: await placeOf(kind, id) } },
      "Something else",
    ]);
    expect(await open(newer!.id)).toMatchObject({ byAi: false, lockedBy: "Name of ava", post: { back: "down" } });
    await openWords(newer!.id);
    expect(await said(newer!.id, notHarm)).toEqual([200, { result: "down" }]);
    expect([await reads(kind, id, by, "Something else"), await told(by)]).toEqual([
      ["checking", false],
      [HID, BACK, HID],
    ]);
  });

it("makes no second copy when a post still says what was reported after all, or is gone", async () => {
  for (const gone of [false, true]) {
    const id = await post("talk", await person(), words()),
      row = await locked(id);
    expect(await said(row.id, notHarm)).toEqual([200, { result: "up" }]);
    if (gone) await remove("talk", id);
    expect([await said(row.id, report), (await casesOf(id)).length]).toEqual([[204, null], 1]);
  }
  expect(files.keys()).toHaveLength(2);
});

it("keeps a report whose newer words can't be copied yet, and copies them in the next hour", async () => {
  const id = await post("review", await person(), words()),
    row = await locked(id),
    put = files.put.bind(files);
  expect(await said(row.id, notHarm)).toEqual([200, { result: "up" }]);
  await mark("review", id, { changedAt: new Date() }, "Something else");
  files.put = () => Promise.reject(new Error("The store is down"));
  expect([await said(row.id, report), (await caseOf(row.id)).reportNumber, (await casesOf(id)).length]).toEqual([
    [204, null],
    report.number,
    1,
  ]);
  files.put = put;
  // Its writer deletes the post meanwhile. The words stay.
  await remove("review", id);
  await db.aiLook.updateMany({ data: { leaseUntil: new Date() } });
  await sweep();
  const [, newer] = await casesOf(id);
  expect([await copyOf(newer!), newer!.lockedById, newer!.wasUp]).toEqual(["Something else", "ava", false]);
});

it("never brings back a post that was reported in another case, whatever the Owner says of this one", async () => {
  const by = await person(),
    id = await post("reply", by, words()),
    first = await locked(id),
    wrote = words();
  expect(await said(first.id, notHarm)).toEqual([200, { result: "up" }]);
  await mark("reply", id, { changedAt: new Date() }, wrote);
  await wanted("reply", id, by);
  const second = await locked(id);
  expect(await said(first.id, report)).toEqual([204, null]);
  expect(await open(second.id)).toMatchObject({ post: { back: "down" } });
  expect(await said(second.id, notHarm)).toEqual([200, { result: "down" }]);
  expect([
    await reads("reply", id, by, wrote),
    await db.staffRecord.findFirst({ where: { action: "child_safety.not_harm", subjectId: second.id } }),
  ]).toMatchObject([["checking", false], { detail: { back: false } }]);
  expect(await said(second.id, report)).toEqual([204, null]);
  expect([await reads("reply", id, by, wrote), await told(by), (await casesOf(id)).length]).toEqual([
    ["checking", false],
    [HID, BACK, HID],
    2,
  ]);
});

for (const kind of KINDS)
  it(`takes one of two answers about a ${kind} that the Owner gives at the same moment`, async () => {
    const both = async (first: object, second: object) => {
      const by = await person(),
        wrote = words(),
        id = await post(kind, by, wrote),
        row = await locked(id);
      const answers = (await Promise.all([said(row.id, first), said(row.id, second)]))
        .map(([status]) => status as number)
        .sort();
      return {
        answers,
        found: await caseOf(row.id),
        seen: await reads(kind, id, by, wrote),
        heard: await told(by),
        lines: await db.staffRecord.count({
          where: { subjectId: row.id, action: { in: ["child_safety.not_harm", "child_safety.report"] } },
        }),
      };
    };
    expect(await both(notHarm, notHarm)).toMatchObject({
      answers: [200, 409],
      found: { notHarmAt: expect.any(Date), reportedAt: null },
      seen: [false, true],
      heard: [HID, BACK],
      lines: 1,
    });
    expect(await both(report, report)).toMatchObject({
      answers: [204, 409],
      found: { notHarmAt: null, reportedAt: expect.any(Date) },
      seen: ["checking", false],
      heard: [HID],
      lines: 1,
    });
    // A report wins over the other answer, whichever of them came first.
    const { answers, found, seen, heard, lines } = await both(notHarm, report),
      first = answers[0] === 200;
    expect([answers, lines, heard]).toEqual(first ? [[200, 204], 2, [HID, BACK, HID]] : [[204, 409], 1, [HID]]);
    expect([found, seen]).toMatchObject([{ notHarmAt: null, reportNumber: report.number }, ["checking", false]]);
  });

it("the Owner's answer about older words changes nothing about what our AI finds in the new ones at that moment", async () => {
  const by = await person(),
    id = await post("review", by, words()),
    newer = words(),
    presses: unknown[] = [];
  let looked = 0;
  await sweep(async () => {
    // The first look meets an edit, and the second one, at the new words, meets the Owner's answer about the old.
    if (++looked === 1) await mark("review", id, { changedAt: new Date() }, newer);
    else {
      const { id: old } = (await casesOf(id))[0]!;
      await openWords(old);
      presses.push(await said(old, notHarm));
    }
  });
  const [old, now, ...more] = await casesOf(id);
  expect([looked, presses, more]).toEqual([2, [[200, { result: "edited" }]], []]);
  expect([old, now]).toMatchObject([
    { wasUp: false, notHarmAt: expect.any(Date) },
    { wasUp: true, notHarmAt: null },
  ]);
  expect([await copyOf(now!), await reads("review", id, by, newer), await told(by)]).toEqual([
    newer,
    ["checking", false],
    [HID],
  ]);
  await openWords(now!.id);
  expect(await said(now!.id, notHarm)).toEqual([200, { result: "up" }]);
});

it("a late report that meets a look at the newer words keeps one copy of them", async () => {
  const by = await person(),
    id = await post("talk", by, words()),
    first = await locked(id),
    newer = words(),
    presses: unknown[] = [];
  expect(await said(first.id, notHarm)).toEqual([200, { result: "up" }]);
  await mark("talk", id, { changedAt: new Date() }, newer);
  await wanted("talk", id, by);
  await sweep(
    once(async () => {
      presses.push(await said(first.id, report));
    }),
  );
  const [, second, ...more] = await casesOf(id);
  expect([presses, more, second!.wasUp, await copyOf(second!), files.keys().length]).toEqual([
    [[204, null]],
    [],
    true,
    newer,
    2,
  ]);
  expect([
    await reads("talk", id, by, newer),
    await told(by),
    await db.aiLook.findFirst({ where: { thingId: id } }),
  ]).toMatchObject([["checking", false], [HID, BACK, HID], { state: "done" }]);
});

for (const kind of KINDS)
  it(`leaves a ${kind} down that somebody on staff took down, also once they have deleted their account`, async () => {
    const sam = await person(false),
      by = await person(),
      wrote = words(),
      id = await post(kind, by, wrote);
    await atWork(db, sam, "checker");
    const row = await locked(
      id,
      once(() => mark(kind, id, { hiddenAt: new Date(Date.now() - 1000), hiddenById: sam, hiddenReason: "scam" })),
    );
    await db.staffMember.updateMany({ where: { userId: sam }, data: { endedAt: new Date() } });
    await db.staffAssignment.deleteMany({ where: { userId: sam } });
    expect(await beginDeletion(db, sam, null, Date.now() - 1000, new Date(Date.now() - 1))).toHaveProperty(
      "purgeAfter",
    );
    const request = await db.deletionRequest.findFirstOrThrow({ where: { userId: sam } });
    expect(
      await finishDeletion(db, request.id, sam, new Date(), "test", [], leavers(false, systemClock, db).closeMoney),
    ).toBe(true);
    expect(await open(row.id)).toMatchObject({ post: { kind, back: "down" } });
    expect([await said(row.id, notHarm), await reads(kind, id, by, wrote), await told(by)]).toEqual([
      [200, { result: "down" }],
      ["down", true],
      [],
    ]);
  });

it("never takes the word of an Owner who didn't open these words that they aren't harm", async () => {
  const by = await person(),
    wrote = words(),
    id = await post("reply", by, wrote),
    before = await whole("reply", id);
  // The same look locks both, and the Owner opens the other one.
  await locked(await post("talk", by, words()));
  const [row] = await casesOf(id),
    unseen = [409, { result: "unseen" }];
  expect(await said(row!.id, notHarm)).toEqual(unseen);
  // Somebody else who opened it doesn't count: the Owner before this one, say.
  await db.$transaction(tx =>
    appendRecord(tx, {
      actor: "person",
      actorId: "rae",
      job: "owner",
      at: new Date(),
      action: "child_safety.show",
      room: "child_safety",
      subjectKind: "child_safety",
      subjectId: row!.id,
    }),
  );
  expect(await said(row!.id, notHarm)).toEqual(unseen);
  expect([
    await caseOf(row!.id),
    await reads("reply", id, by, wrote),
    await db.staffRecord.count({ where: { action: "child_safety.not_harm" } }),
  ]).toEqual([row!, ["checking", false], 0]);
  await openWords(row!.id);
  expect([await said(row!.id, notHarm), await whole("reply", id)]).toEqual([[200, { result: "up" }], before]);
});

it('never counts words as read that didn\'t open, so a "not harm" right after that changes nothing', async () => {
  const by = await person(),
    wrote = words(),
    id = await post("talk", by, wrote);
  await sweep();
  const [row] = await casesOf(id),
    get = files.get.bind(files),
    shown = () => db.staffRecord.count({ where: { action: "child_safety.show" } });
  files.get = async () => null;
  expect((await press(ava, row!.id, show)).status).toBe(422);
  files.get = () => Promise.reject(new Error("The store is down"));
  await expect(press(ava, row!.id, show)).rejects.toThrow();
  expect([await shown(), await said(row!.id, notHarm), await reads("talk", id, by, wrote), await told(by)]).toEqual([
    0,
    [409, { result: "unseen" }],
    ["checking", false],
    [HID],
  ]);
  files.get = get;
  await openWords(row!.id);
  expect([await shown(), await said(row!.id, notHarm), await reads("talk", id, by, wrote)]).toEqual([
    1,
    [200, { result: "up" }],
    [false, true],
  ]);
});

it("takes no answer from someone taken off staff after they pressed", async () => {
  const by = await person(),
    wrote = words(),
    row = await locked(await post("review", by, wrote)),
    gone = { ...pressBy("ava"), still: async () => false };
  expect([
    await returnWords(row.id, false, gone, { looks }),
    await reportWords(row.id, report.number, gone, { files, looks }),
  ]).toEqual(["off", "off"]);
  expect([await caseOf(row.id), await reads("review", row.subjectId, by, wrote)]).toEqual([row, ["checking", false]]);
});

it("lets a maker answer a review again, or change their answer, once the Owner says it isn't harm", async () => {
  for (const kind of ["review", "answer"] as const) {
    const id = await post(kind, await person(), words()),
      row = await locked(id),
      { makerUserId } = await db.game.findUniqueOrThrow({ where: { id: gameId } });
    const reply = () =>
      answerReview(reviewRepository(), viewer(makerUserId), key(), slug, id, { words: "Thanks for playing" });
    expect(await reply()).toBe(404);
    expect(await said(row.id, notHarm)).toEqual([200, { result: "up" }]);
    expect(await reply()).toEqual({ result: { id } });
  }
});

it("puts what our AI locked first in the Owner's rooms, and in nobody else's", async () => {
  const shell = (staff: Staff) =>
    shellOf(["/staff/desk", "/staff/child-safety", "/staff/held"])({ ...locals(staff), open: () => true } as never);
  const row = await locked(await post("talk", await person(), words()));
  expect(await shell(ava)).toMatchObject({
    unreported: { count: 1, since: row.lockedAt.toISOString() },
    rooms: [{ id: "child_safety" }, { id: "desk" }, { id: "held" }],
  });
  for (const staff of [lena, rae]) {
    const { unreported, rooms } = await shell(staff);
    expect([unreported, rooms.map(({ id }) => id)]).toEqual([null, ["desk", "held"]]);
  }
  expect(await said(row.id, notHarm)).toEqual([200, { result: "up" }]);
  expect((await shell(ava)).unreported).toBeNull();
});

it("clears nothing about someone without a page while another lock of theirs isn't over", async () => {
  const by = await person(false),
    wrote = words(),
    row = await locked(await post("reply", by, wrote)),
    seen = { over: false };
  expect(await said(row.id, notHarm)).toEqual([200, { result: "up" }]);
  await passes(7 * DAY, row.id);
  const { clearing } = await db.$transaction(
    async tx => {
      // As a look does it: the writer's account first, and the case last.
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${by} FOR KEY SHARE`;
      await lockWords(
        tx,
        {
          kind: "talk",
          id: "another",
          lockedKey: "locked/words/talk/another/1.txt",
          sentAt: new Date(),
          writerId: by,
          aiCallId: null,
        },
        new Date(),
      );
      const clearing = clearCases(files).then(() => {
        seen.over = true;
      });
      for (let i = 0; ; i++) {
        const [found] = await db.$queryRaw<
          { n: number }[]
        >`SELECT count(*)::int AS n FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'`;
        if (found!.n) break;
        if (i > 200) throw new Error("Nothing waits");
        await Bun.sleep(10);
      }
      expect(seen.over).toBe(false);
      return { clearing };
    },
    { timeout: 30_000 },
  );
  await clearing;
  expect([seen.over, (await caseOf(row.id)).facts, await copyOf(row)]).toEqual([true, row.facts, wrote]);
});

for (const kind of ["name", "line"] as const)
  it(`hides a ${kind} that could harm a child, brings it back after a wrong call, and hides it each time it is picked again after a report`, async () => {
    const by = await person(),
      wrote = words(),
      editor = editorRepository(by, db);
    const save = (said: string) =>
      editor.update(kind === "name" ? { name: said } : { oneLine: said }, undefined, { name: "fake" });
    const reads = async () => {
      const { name, oneLine, hid } = await editor.read();
      return [kind === "name" ? name : oneLine, hid[kind]];
    };
    const away = [kind === "name" ? (expect.stringMatching(/^Player \d{4}$/) as string) : "", "waits"];
    await save(wrote);
    const row = await locked(by);
    expect([
      await reads(),
      await told(by),
      await copyOf(row),
      await db.aiFlag.count({ where: { decidedAt: null } }),
    ]).toEqual([away, [HID], wrote, 0]);
    expect(await open(row.id)).toMatchObject({
      kind: "words",
      uploaderId: by,
      wasUp: true,
      post: { kind, back: "up" },
      facts: { post: { game: "", address: "/@" + by, answers: null } },
    });
    expect(await said(row.id, notHarm)).toEqual([200, { result: "up" }]);
    expect([await reads(), await told(by)]).toEqual([
      [wrote, null],
      [HID, BACK],
    ]);
    // It still says the words, so a report after all hides it again. A new one shows at once, and the old one doesn't come back that way.
    expect(await said(row.id, report)).toEqual([204, null]);
    expect(await reads()).toEqual(away);
    await save("Moss");
    expect(await reads()).toEqual(["Moss", null]);
    await save(wrote);
    await sweep();
    expect([await reads(), (await casesOf(by)).length]).toEqual([away, 2]);
  });

it("leaves a name to the Owner alone when our AI finds harm in it after staff took it down, and staff's call stands after a wrong one", async () => {
  const by = await person(),
    wrote = words(),
    about = { kind: "name", thingId: by },
    owners = () => db.aiFlag.count({ where: { ...about, decision: "locked" } });
  await editorRepository(by, db).update({ name: wrote }, undefined, { name: "fake" });
  const card = await db.aiFlag.create({
    data: { ...about, personId: by, reason: "scam", wouldHide: false, at: new Date() },
  });
  const row = await locked(
    by,
    once(async () => {
      expect((await send(decide, rae, { id: card.id }, { do: "take-down", reason: "scam" })).status).toBe(204);
    }),
  );
  expect([await owners(), await copyOf(row), await told(by)]).toEqual([1, wrote, [["message_taken_down", "scam"]]]);
  expect(await said(row.id, notHarm)).toEqual([200, { result: "down" }]);
  expect([
    await owners(),
    (await editorRepository(by, db).read()).hid.name,
    (await db.aiFlag.findUniqueOrThrow({ where: { id: card.id } })).kept,
  ]).toEqual([0, "down", wrote]);
});

/** A page's own editor, with every checker that saving goes through. */
const editorOf = (by: string) =>
  pageEditor(by, files, { pictures: createFakePictureChecker(), links: createFakeLinkChecker(), looker: fake });
const linkOf = async (by: string) => (await db.pageLink.findFirstOrThrow({ where: { page: { userId: by } } })).id;

it("hides a link that could harm a child for the Owner alone, brings it back after a wrong call, and after a report hides it under any title", async () => {
  const by = await person(),
    wrote = words(),
    url = "https://example.com/meet";
  const save = async (title: string, at = url, id?: string) =>
    expect(await editorOf(by).link({ kind: "link", title, url: at }, id)).toBeNull();
  await save(wrote);
  const id = await linkOf(by),
    row = await locked(id);
  /** Whether it is up, and whether Held has it among what our checks stopped. */
  const reads = async () => [
    (await db.mediaCheck.findUniqueOrThrow({ where: { kind_key: { kind: "link", key: id } } })).state,
    (await heldRows().waiting(["link"], null)).rows.some(one => one.key === id),
  ];
  expect([
    await reads(),
    await told(by),
    await copyOf(row),
    await db.aiFlag.count({ where: { decidedAt: null } }),
  ]).toEqual([["held", false], [HID], `${wrote}\n${url}`, 0]);
  expect(await open(row.id)).toMatchObject({
    kind: "words",
    uploaderId: by,
    wasUp: true,
    post: { kind: "link", back: "up" },
    facts: { post: { game: "", address: "/@" + by, answers: null } },
  });
  // It gets another title while it is hidden. Nothing looked at that one, so it waits for a look once it is up.
  await save("Oak", url, id);
  expect(await said(row.id, notHarm)).toEqual([200, { result: "up" }]);
  expect([await reads(), await told(by)]).toEqual([
    ["shown", false],
    [HID, BACK],
  ]);
  expect(await db.aiLook.findUniqueOrThrow({ where: { kind_thingId: { kind: "link", thingId: id } } })).toMatchObject({
    state: "waiting",
    scores: null,
  });
  // The harm can be in the address, so another title doesn't keep it up. What it says now gets a case of its own.
  await save("Moss", url, id);
  expect(await said(row.id, report)).toEqual([204, null]);
  expect([await reads(), (await casesOf(id)).length]).toEqual([["held", false], 2]);
  // A new address ends that. The old one with those words is locked again when it comes back.
  await save("Moss", "https://example.com/moss", id);
  expect(await reads()).toEqual(["shown", false]);
  await save(wrote, url, id);
  await sweep();
  expect(await reads()).toEqual(["held", false]);
});

for (const kind of ["name", "link"] as const)
  it(`locks a ${kind} only as it was read, with the looks off by then too`, async () => {
    const by = await person(),
      url = "https://example.com/moss",
      own = kind === "name" ? by : undefined;
    const save = async (said: string, id?: string) =>
      expect(
        await (kind === "name" ? editorOf(by).name(said) : editorOf(by).link({ kind, title: said, url }, id)),
      ).toBeNull();
    await save("Moss");
    const id = own ?? (await linkOf(by)),
      version = async () =>
        (await db.aiLook.findUniqueOrThrow({ where: { kind_thingId: { kind, thingId: id } } })).at.toISOString();
    const lockAt = async (seen: string) =>
        (await send(lockIt, rae, {}, { room: "held", kind, id, version: seen })).status,
      read = await version();
    // Nobody can lock one until the Privacy page says what that keeps, as with a post.
    const day = looks.postLockSince;
    looks.postLockSince = null;
    try {
      expect(await lockAt(read)).toBe(404);
    } finally {
      looks.postLockSince = day;
    }
    await db.staffSwitch.deleteMany();
    await Bun.sleep(5);
    await save("Fern", id);
    expect([await lockAt(read), await lockAt(await version())]).toEqual([409, 204]);
    const [row] = await casesOf(id);
    expect([await copyOf(row!), await told(by)]).toEqual([kind === "name" ? "Fern" : `Fern\n${url}`, [HID]]);
  });

/** Waits until this many of our own queries wait for a lock. */
async function queued(count: number) {
  for (let i = 0; ; i++) {
    const [found] = await db.$queryRaw<
      { n: number }[]
    >`SELECT count(*)::int AS n FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'`;
    if (found!.n >= count) return;
    if (i > 500) throw new Error("Nothing waits");
    await Bun.sleep(10);
  }
}
for (const kind of KINDS)
  it(`never puts back a ${kind} that somebody locks at that moment while our store is down`, async () => {
    const quiet = spyOn(sentry, "captureException").mockImplementation(() => ""),
      put = files.put.bind(files);
    const by = await person(),
      id = await post(kind, by, `Meet me ${++made}`),
      hiddenAt = new Date(Date.now() - 1000);
    const card = await db.heldPost.create({ data: { kind, postId: id, aiCallId: "none", hiddenAt } }),
      table = kind === "review" || kind === "answer" ? "PlayerReview" : kind === "talk" ? "Talk" : "TalkReply";
    await mark(kind, id, { hiddenAt, hiddenById: null, hiddenReason: "scam" });
    const before = await whole(kind, id);
    try {
      files.put = () => Promise.reject(new Error("The store is down"));
      const { locking, back } = await db.$transaction(
        async tx => {
          await tx.$queryRawUnsafe(`SELECT id FROM "${table}" WHERE id = $1 FOR UPDATE`, id);
          // The lock is first in line for the post. The other press has found no lock by then, and waits behind it.
          const locking = lock(rae, kind, id);
          await queued(1);
          const back = send(decide, lena, { id: card.id }, { do: "put-back" });
          await queued(2);
          return { locking, back };
        },
        { timeout: 30_000 },
      );
      expect([await locking, (await back).status]).toEqual([202, 409]);
      expect([
        await whole(kind, id),
        await told(by),
        (await db.heldPost.findUniqueOrThrow({ where: { id: card.id } })).decision,
      ]).toEqual([before, [], null]);
      expect(await db.staffRecord.count({ where: { action: "held.put_back", subjectId: id } })).toBe(0);
    } finally {
      files.put = put;
      quiet.mockRestore();
      await db.heldPost.delete({ where: { id: card.id } });
    }
  });

/** What the record says of locks, the first of them first. */
const locks = () => db.staffRecord.findMany({ where: { action: "child_safety.lock" }, orderBy: { at: "asc" } });

for (const kind of KINDS)
  it(`hides a ${kind} that somebody on staff locks, and gives the Owner its words, with every check off`, async () => {
    await db.staffSwitch.deleteMany();
    const by = await person(),
      wrote = `Meet me ${++made}`,
      id = await post(kind, by, wrote),
      before = await whole(kind, id);
    expect(await lock(rae, kind, id)).toBe(204);
    const [row, ...more] = await casesOf(id);
    // Its writer reads what they do of any post our AI hides, and nothing says who locked it or why.
    expect([more, await copyOf(row!), await reads(kind, id, by, wrote), await told(by)]).toEqual([
      [],
      wrote,
      ["checking", false],
      [HID],
    ]);
    expect(await locks()).toMatchObject([
      {
        actor: "person",
        actorId: "rae",
        job: "checker",
        room: "held",
        subjectKind: kind,
        subjectId: id,
        detail: { case: row!.id },
      },
    ]);
    expect(await open(row!.id)).toMatchObject({
      kind: "words",
      uploaderId: by,
      wasUp: true,
      moving: false,
      byAi: false,
      lockedBy: "Name of rae",
      post: { kind, back: "up" },
      facts: { post: await placeOf(kind, id) },
    });
    // It is the Owner's alone from here, and pressing again changes nothing. Whoever locked it reads the same again, as after a lost answer.
    for (const [staff, status] of [
      [rae, 204],
      [lena, 409],
      [ava, 409],
    ] as const)
      expect(await lock(staff, kind, id), staff.userId).toBe(status);
    expect([(await locks()).length, (await casesOf(id)).length]).toEqual([1, 1]);

    // A wrong call brings it back with its reports still open, so staff decide on it as usual.
    await openWords(row!.id);
    expect(await said(row!.id, notHarm)).toEqual([200, { result: "up" }]);
    expect([await whole(kind, id), await reads(kind, id, by, wrote), await told(by)]).toEqual([
      before,
      [false, true],
      [HID, BACK],
    ]);
  });

it("locks no post while the Privacy page doesn't say what that keeps, and changes nothing about it", async () => {
  const day = looks.postLockSince,
    all = async () =>
      JSON.stringify([
        await db.childSafetyCase.findMany(),
        await db.aiLook.findMany(),
        await db.staffRecord.findMany(),
        await db.moderationNotice.findMany(),
        await files.list("locked/"),
      ]);
  try {
    for (const kind of KINDS) {
      const id = await post(kind, await person(), words()),
        before = await all(),
        was = JSON.stringify(await whole(kind, id));
      looks.postLockSince = null;
      for (const staff of [rae, lena, ava])
        for (const room of ["held", "reports"]) expect(await lock(staff, kind, id, { room }), kind).toBe(404);
      expect(await all(), kind).toBe(before);
      expect(JSON.stringify(await whole(kind, id)), kind).toBe(was);
      // The same press works from the day it does.
      looks.postLockSince = day;
      expect(await lock(rae, kind, id), kind).toBe(204);
    }
  } finally {
    looks.postLockSince = day;
  }
});
it("locks a post that is hidden already, tells its writer nothing new, and leaves it hidden after a wrong call", async () => {
  // A person took it down, or our AI hid it for something else.
  for (const hiddenById of ["lena", null]) {
    const by = await person(),
      wrote = `Meet me ${++made}`,
      id = await post("reply", by, wrote);
    await mark("reply", id, { hiddenAt: new Date(Date.now() - 1000), hiddenById, hiddenReason: "scam" });
    const before = await whole("reply", id);
    expect(await lock(rae, "reply", id)).toBe(204);
    const [row] = await casesOf(id);
    expect([await copyOf(row!), await whole("reply", id), await told(by)]).toEqual([wrote, before, []]);
    expect(await open(row!.id)).toMatchObject({ byAi: false, post: { back: "down" } });
    await openWords(row!.id);
    expect(await said(row!.id, notHarm)).toEqual([200, { result: "down" }]);
    expect(await whole("reply", id)).toEqual(before);
  }
});

for (const kind of KINDS)
  it(`opens a ${kind} that staff took down for whoever may decide, who can lock it there, and after that says only that it is locked`, async () => {
    const by = await person(),
      wrote = `Meet me ${++made}`,
      id = await post(kind, by, wrote);
    await mark(kind, id, { hiddenAt: new Date(Date.now() - 1000), hiddenById: "lena", hiddenReason: "scam" });
    const before = await whole(kind, id),
      version = (await now(kind, id)).changedAt.toISOString(),
      down = {
        kind,
        id,
        down: true,
        locks: true,
        own: null,
        reports: [],
        version,
        [kind === "talk" ? "title" : "words"]: wrote,
      };
    for (const staff of [rae, lena, ava])
      expect(await pageOf(staff, kind, id), staff.userId).toMatchObject({ ...down, owner: staff === ava });
    expect(await lock(rae, kind, id, { room: "reports" })).toBe(204);
    const [row, ...more] = await casesOf(id);
    // It was hidden already, so nothing about it changes, and its writer hears nothing.
    expect([more, await copyOf(row!), await whole(kind, id), await told(by)]).toEqual([[], wrote, before, []]);
    expect(await locks()).toMatchObject([
      {
        actor: "person",
        actorId: "rae",
        job: "checker",
        room: "reports",
        subjectKind: kind,
        subjectId: id,
        detail: { case: row!.id },
      },
    ]);
    const pages = () => Promise.all([rae, lena, ava].map(staff => pageOf(staff, kind, id))),
      says = [rae, lena, ava].map(staff => ({ kind, id, owner: staff === ava, gone: "locked" as const }));
    expect(await pages()).toEqual(says);
    // A wrong call leaves it down, as staff had taken it down, and it can be locked again.
    await openWords(row!.id);
    expect(await said(row!.id, notHarm)).toEqual([200, { result: "down" }]);
    expect(await pageOf(lena, kind, id)).toMatchObject(down);
    expect(await lock(lena, kind, id, { room: "reports" })).toBe(204);
    await remove(kind, id);
    expect(await pages()).toEqual(says);
  });

it("opens a post that staff took down for nobody whose own case it is, and tells nobody on staff that theirs was locked", async () => {
  const [mine, reported] = [
      await post("talk", "rae", `Meet me ${++made}`),
      await post("talk", await person(), `Meet me ${++made}`),
    ],
    at = new Date();
  await db.talkReport.create({ data: { talkId: reported, userId: "rae", reason: "other", madeAt: at, changedAt: at } });
  for (const id of [mine, reported])
    await mark("talk", id, { hiddenAt: new Date(Date.now() - 1000), hiddenById: "lena", hiddenReason: "scam" });
  expect([await pageOf(rae, "talk", mine), await lock(rae, "talk", mine, { room: "reports" })]).toEqual([404, 404]);
  expect(await pageOf(rae, "talk", reported)).toMatchObject({ down: true, own: "reported" });
  expect(await lock(rae, "talk", reported, { room: "reports" })).toBe(404);
  expect(await lock(lena, "talk", mine, { room: "reports" })).toBe(204);
  expect([await pageOf(rae, "talk", mine), await pageOf(lena, "talk", mine)]).toEqual([
    404,
    { kind: "talk", id: mine, owner: false, gone: "locked" },
  ]);
  // While the Privacy page doesn't cover it, all is as it was: the Owner alone reads it.
  const day = looks.postLockSince;
  looks.postLockSince = null;
  try {
    expect([await pageOf(lena, "talk", reported), await pageOf(ava, "talk", reported)]).toMatchObject([
      404,
      { down: true, locks: false, own: null, owner: true },
    ]);
  } finally {
    looks.postLockSince = day;
  }
});

it("has a line in the record for everyone who opens a post that staff took down, before they read it, and none for a page that shows nothing of it", async () => {
  const by = await person(),
    at = new Date(Date.now() - 1000),
    id = await post("talk", by, `Meet me ${++made}`),
    mine = await post("reply", "rae", `Meet me ${++made}`);
  const lines = (actorId?: string) => db.staffRecord.findMany({ where: { action: "report.post.open", actorId } }),
    openers = async () => (await lines()).map(({ actorId }) => actorId).sort();
  await pageOf(rae, "talk", id);
  // Until it is down it is a report like any other.
  expect(await lines()).toEqual([]);
  for (const [kind, one] of [
    ["talk", id],
    ["reply", mine],
  ] as const)
    await mark(kind, one, { hiddenAt: at, hiddenById: "lena", hiddenReason: "scam" });
  await db.$executeRaw`ALTER TABLE "StaffRecord" ADD CONSTRAINT nothing_new CHECK (action <> 'report.post.open') NOT VALID`;
  try {
    expect(await pageOf(rae, "talk", id)).toBeUndefined();
  } finally {
    await db.$executeRaw`ALTER TABLE "StaffRecord" DROP CONSTRAINT nothing_new`;
  }
  for (const staff of [rae, lena, ava]) {
    expect(await pageOf(staff, "talk", id)).toMatchObject({ down: true });
    expect(await lines(staff.userId)).toMatchObject([
      {
        actor: "person",
        job: staff.job,
        room: "reports",
        subjectKind: "talk",
        subjectId: id,
        why: null,
        detail: null,
        doneAlone: false,
      },
    ]);
  }
  // Theirs isn't there for them.
  expect([await pageOf(rae, "reply", mine), await openers()]).toEqual([404, ["ava", "lena", "rae"]]);
  // One that is locked is the Owner's alone, in Child safety, and what its page says is no look at it.
  expect(await lock(lena, "talk", id, { room: "reports" })).toBe(204);
  for (const staff of [rae, lena, ava])
    expect(await pageOf(staff, "talk", id)).toEqual({ kind: "talk", id, owner: staff === ava, gone: "locked" });
  expect(await openers()).toHaveLength(3);
  // The Owner has a line also while nobody can lock one yet.
  const day = looks.postLockSince;
  looks.postLockSince = null;
  try {
    expect([await pageOf(lena, "reply", mine), await pageOf(ava, "reply", mine), await openers()]).toMatchObject([
      404,
      { down: true, locks: false },
      ["ava", "ava", "lena", "rae"],
    ]);
  } finally {
    looks.postLockSince = day;
  }
});

it("locks only the words that were read, and changes nothing about a post that is gone, says nothing or is their own", async () => {
  const by = await person(),
    id = await post("talk", by, `Meet me ${++made}`),
    seen = (await now("talk", id)).changedAt.toISOString();
  await mark("talk", id, { changedAt: new Date(Date.now() + 1000) }, "Something else");
  expect(await lock(rae, "talk", id, { version: seen })).toBe(409);
  for (const wrong of [{ version: 5 }, { room: "find" }, { id: "../talk" }, { kind: "handle" }, { solo: true }])
    expect(await lock(rae, "talk", id, wrong), JSON.stringify(wrong)).toBe(400);
  const own = await post("reply", "rae", `Meet me ${++made}`),
    stars = await post("review", await person(), "Too hard for me"),
    gone = await post("reply", await person(), `Meet me ${++made}`);
  await db.playerReview.update({ where: { id: stars }, data: { words: null } });
  const version = (await now("reply", gone)).changedAt.toISOString();
  await remove("reply", gone);
  expect([await lock(rae, "reply", own), await lock(rae, "review", stars)]).toEqual([404, 409]);
  expect((await send(lockIt, rae, {}, { room: "reports", kind: "reply", id: gone, version })).status).toBe(409);
  expect([
    (await now("talk", id)).hiddenAt,
    (await now("reply", own)).hiddenAt,
    (await now("review", stars)).hiddenAt,
  ]).toEqual([null, null, null]);
  expect([await locks(), await db.childSafetyCase.count(), await db.moderationNotice.count(), files.keys()]).toEqual([
    [],
    0,
    0,
    [],
  ]);
});

it("hides a post at once when our store is down, keeps it from everyone's presses, and gives it its one case in the next hour", async () => {
  const quiet = spyOn(sentry, "captureException").mockImplementation(() => ""),
    put = files.put.bind(files);
  const by = await person(),
    wrote = `Meet me ${++made}`,
    id = await post("talk", by, wrote),
    old = `Meet me ${++made}`,
    hidden = await post("reply", by, old);
  // Our AI hid the other one before for something else, so it has a card in Held.
  const hiddenAt = new Date(Date.now() - 1000),
    card = await db.heldPost.create({ data: { kind: "reply", postId: hidden, aiCallId: "none", hiddenAt } });
  await mark("reply", hidden, { hiddenAt, hiddenById: null, hiddenReason: "scam" });
  try {
    files.put = () => Promise.reject(new Error("The store is down"));
    // Pressed again, by them or by anyone else, it is still one press.
    for (const staff of [rae, rae, lena]) expect(await lock(staff, "talk", id)).toBe(202);
    expect(await lock(rae, "reply", hidden)).toBe(202);
    expect([
      await db.childSafetyCase.count(),
      await reads("talk", id, by, wrote),
      await told(by),
      (await locks()).map(({ actorId }) => actorId),
    ]).toEqual([0, ["checking", false], [HID], ["rae", "rae"]]);
    expect(quiet.mock.calls.map(([problem]) => String(problem))).toEqual(
      Array(4).fill("Error: A post that a person locked has no case yet"),
    );
    for (const go of ["put-back", "keep-hidden"])
      expect((await send(decide, lena, { id: card.id }, { do: go })).status).toBe(409);
    expect(await now("reply", hidden)).toMatchObject({ hiddenAt, hiddenById: null });
    // Its page says that it is locked, and nothing of what it says, though the Owner has no case yet.
    for (const [kind, one] of [
      ["talk", id],
      ["reply", hidden],
    ] as const)
      expect(await pageOf(lena, kind, one)).toEqual({ kind, id: one, owner: false, gone: "locked" });
    // Nor does the week's check of our AI's calls show what they say.
    expect(
      (
        await judgedThings(
          [
            ["talk", id],
            ["reply", hidden],
          ].map(([subjectKind, subjectId]) => ({ purpose: "post", subjectKind: subjectKind!, subjectId: subjectId! })),
        )
      ).size,
    ).toBe(0);

    files.put = put;
    await db.staffSwitch.deleteMany();
    const later = { ...systemClock, epochMs: () => Date.now() + 3600_000 };
    await sweepLooks({ looker: fake, files, looks } as never, later, () => Promise.resolve());
    const [[row, ...more], [other]] = [await casesOf(id), await casesOf(hidden)],
      lines = await locks();
    expect([more, row, other]).toMatchObject([
      [],
      { lockedById: "rae", lockedAt: (await now("talk", id)).hiddenAt },
      { lockedById: "rae" },
    ]);
    expect([await copyOf(row!), await copyOf(other!), lines.map(({ detail }) => detail)]).toEqual([
      wrote,
      old,
      [{ case: row!.id }, { case: other!.id }],
    ]);
    expect([await open(row!.id), await open(other!.id)]).toMatchObject([
      { post: { back: "up" } },
      { post: { back: "down" } },
    ]);
  } finally {
    quiet.mockRestore();
    await db.heldPost.delete({ where: { id: card.id } });
  }
});

it("locks a post again that the Owner said is fine, in a case with a copy of its own", async () => {
  const by = await person(),
    wrote = `Meet me ${++made}`,
    id = await post("review", by, wrote);
  expect(await lock(rae, "review", id)).toBe(204);
  const [first] = await casesOf(id);
  await openWords(first!.id);
  expect(await said(first!.id, notHarm)).toEqual([200, { result: "up" }]);
  expect(await lock(lena, "review", id, { room: "reports" })).toBe(204);
  const [, second, ...more] = await casesOf(id);
  expect([more, await copyOf(first!), await copyOf(second!), new Set(files.keys())]).toEqual([
    [],
    wrote,
    wrote,
    new Set([first!.lockedKey, second!.lockedKey]),
  ]);
  expect([await open(second!.id), await reads("review", id, by, wrote)]).toMatchObject([
    { lockedBy: "Name of lena", post: { back: "up" } },
    ["checking", false],
  ]);
  expect((await locks()).map(({ actorId, room, detail }) => [actorId, room, detail])).toEqual([
    ["rae", "held", { case: first!.id }],
    ["lena", "reports", { case: second!.id }],
  ]);
});

it("says the same again to whoever locked a post only while their case is open", async () => {
  const wrote = `Meet me ${++made}`,
    id = await post("talk", await person(), wrote);
  expect([await lock(rae, "talk", id), await lock(rae, "talk", id), await lock(lena, "talk", id)]).toEqual([
    204, 204, 409,
  ]);
  const [row, ...more] = await casesOf(id);
  expect([more, (await locks()).length]).toEqual([[], 1]);
  expect((await press(ava, row!.id, report)).status).toBe(204);
  expect(await lock(rae, "talk", id)).toBe(409);
});

it("makes one case of two people's locks at the same moment", async () => {
  const id = await post("answer", await person(), `Meet me ${++made}`),
    pressed = await Promise.all([rae, lena].map(staff => lock(staff, "answer", id)));
  expect(pressed).toContain(204);
  // Whoever comes second finds that it is locked, or finishes the first one's lock.
  for (const status of pressed) expect([204, 409]).toContain(status);
  expect([(await casesOf(id)).length, (await locks()).length, files.keys().length]).toEqual([1, 1, 1]);
});
