import { PrismaPg } from "@prisma/adapter-pg";
import { afterAll, beforeAll, beforeEach, expect, it, setDefaultTimeout } from "bun:test";
import { GAMES, MAKERS, MEMBERS, REVIEWS, seed } from "../../../scripts/seed-preview.ts";
import { lockWords } from "../../../src/features/childsafety/childsafety.ts";
import { rolesOf } from "../../../src/features/staff/jobs.ts";
import type { OurAiView } from "../../../src/features/staff/rooms/ai.browser.ts";
import { createFakeDecisions, createOffDecisions } from "../../../src/lib/server/ai-decisions.ts";
import { createFakeWriter, createOffWriter } from "../../../src/lib/server/ai-writer.ts";
import { databasePerRequest, poolOptions } from "../../../src/lib/server/db.ts";
import { createOffPictureChecker } from "../../../src/lib/server/picture-check.ts";
import { PrismaClient } from "../../support/generated/prisma/client.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { atWork } from "../../support/press.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

// Our AI (staff spec, section 6.5): five of last week's calls that people check, and the monthly limit only the Owner sets.
setDefaultTimeout(60_000);
const origin = "https://example.test",
  { id: review } = REVIEWS[0],
  { id: gameId, name: game, slug } = GAMES[0],
  { id: pageUserId, handle } = MAKERS[0];
const jobs = ["owner", "lead", "checker"] as const;
type Job = (typeof jobs)[number];
const WEEK = 7 * 86_400_000;
let database: TestDatabase, db: TestDatabase["prisma"];
const fake = () => ({ decisions: createFakeDecisions(), writer: createFakeWriter() });

/** Each visit has one connection, fewer than a request on the Worker has, so a read outside its open transaction would wait for itself. */
async function visit(
  job: Job,
  address: string,
  {
    ai = fake(),
    translator = "off",
    params = {},
    body,
    method = "PUT",
  }: { ai?: object; translator?: string; params?: object; body?: object; method?: "PUT" | "POST" } = {},
) {
  const userId = "job-" + job,
    url = new URL(origin),
    root = {
      auth: { production: false },
      ai,
      files: new MemoryFileStore(),
      pictures: createOffPictureChecker(),
      translator: { name: translator },
      looker: { name: "fake" },
      play: {},
    };
  const request = new Request(
    url,
    body && { method, body: JSON.stringify(body), headers: { origin, "content-type": "application/json" } },
  );
  const event = {
    request,
    url,
    params,
    locals: {
      root,
      viewer: { userId },
      staff: { userId, sessionId: userId + "-staff", job, ticks: [], firstWeek: false, solo: false },
    },
  };
  const route = await import(`../../../src/routes${address}/+${body ? "server" : "page.server"}.ts`);
  const one = new PrismaClient({ adapter: new PrismaPg({ ...poolOptions(database.url), max: 1 }) });
  try {
    return await databasePerRequest(
      () => one as never,
      () => {},
    )({
      event: {} as never,
      resolve: async () => (body ? route[method](event) : Response.json((await route.load(event)).view)),
    });
  } finally {
    await one.$disconnect();
  }
}
const room = async (job: Job = "lead", ai?: object) =>
  (await (await visit(job, "/staff/ai", { ai })).json()) as OurAiView;
const check = (id: string, body: object, job: Job = "checker") =>
  visit(job, "/api/staff/ai/spot/[id=id]", { params: { id }, body });
const limit = (body: object, job: Job = "owner") => visit(job, "/api/staff/ai/limit", { body });
const askMore = (body: object, job: Job = "lead") => visit(job, "/api/staff/ai/limit", { body, method: "POST" });
const again = (body: object, job: Job = "owner") => visit(job, "/api/staff/ai/again", { body, method: "POST" });
const answer = (id: string, body: object, job: Job = "owner") =>
  visit(job, "/api/staff/asks/[id=id]", { params: { id }, body });
/** One quick call, a week ago unless it says otherwise. */
const call = async (more: object = {}) =>
  (
    await db.aiCall.create({
      data: {
        at: new Date(Date.now() - WEEK),
        port: "decisions",
        adapter: "fake",
        purpose: "post",
        subjectKind: "review",
        subjectId: review,
        verdict: "no",
        sure: 97,
        answer: "scam",
        ...more,
      },
    })
  ).id;
const lines = () => db.staffRecord.findMany({ orderBy: { at: "asc" } });

beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  await seed(db as unknown as PrismaClient);
  await db.staffMember.updateMany({ where: { job: "owner" }, data: { endedAt: new Date() } });
  for (const job of jobs) {
    await db.user.create({
      data: {
        id: "job-" + job,
        name: job,
        email: job + "@example.test",
        staffAssignments: { create: rolesOf(job).map(role => ({ role })) },
      },
    });
    await atWork(db, "job-" + job, job);
  }
});
afterAll(async () => {
  await database?.stop();
});
/** Nobody can take a line or a call away, so the tables are emptied with their triggers off. */
async function empty() {
  for (const table of ["StaffRecord", "AiCall"])
    await db.$executeRawUnsafe(`ALTER TABLE "${table}" DISABLE TRIGGER USER`);
  await db.$executeRaw`TRUNCATE "StaffRecord", "AiCall", "AiBudget", "AiHold", "StaffAsk", "RateLimit" CASCADE`;
  await db.staffSwitch.deleteMany({ where: { name: { startsWith: "ai_" } } });
  for (const table of ["StaffRecord", "AiCall"])
    await db.$executeRawUnsafe(`ALTER TABLE "${table}" ENABLE TRIGGER USER`);
}
beforeEach(empty);

it("offers five of last week's calls, the same ones all week, and fewer when there were fewer", async () => {
  expect((await room()).spots).toEqual([]);
  const first = await call();
  expect((await room()).spots.map(({ id }) => id)).toEqual([first]);
  const all = [first];
  for (let n = 0; n < 8; n++) all.push(await call());
  const five = (await room()).spots.map(({ id }) => id);
  expect(five).toHaveLength(5);
  expect(five.every(id => all.includes(id))).toBe(true);
  // A new call is this week's, and one from two weeks ago is over.
  await call({ at: new Date() });
  await call({ at: new Date(Date.now() - 2 * WEEK) });
  await call({ port: "pictures", purpose: "picture" });
  for (const job of jobs) expect((await room(job)).spots.map(({ id }) => id)).toEqual(five);
});

it("shows what each call was about as it is now, what the AI said, and where to open it", async () => {
  const old = new Date(Date.now() - 2 * WEEK);
  await db.playerReview.update({ where: { id: review }, data: { words: "Free coins", changedAt: old } });
  await db.gameReview.updateMany({ where: { gameId }, data: { decidedAt: old } });
  await db.game.update({ where: { id: gameId }, data: { oneLine: "Jump far.", about: "Win coins.", changedAt: old } });
  const { id: pageId } = await db.makerPage.update({
    where: { userId: pageUserId },
    data: { oneLine: "I make games.", updatedAt: old },
  });
  await db.pageLink.deleteMany({ where: { pageId } });
  await db.pageLink.create({
    data: { pageId, kind: "link", title: "My site", url: "https://example.com/", position: 1, updatedAt: old },
  });
  await db.gameReport.deleteMany({ where: { gameId } });
  await db.gameReport.create({ data: { gameId, userId: MEMBERS[1].id, reason: "other", madeAt: old, changedAt: old } });
  const about = {
    post: await call(),
    page: await call({
      purpose: "report",
      subjectKind: "page",
      subjectId: pageUserId,
      verdict: "fine",
      sure: 70,
      answer: null,
    }),
    sent: await call({
      purpose: "game",
      subjectKind: "game",
      subjectId: gameId,
      verdict: "unsure",
      sure: 40,
      answer: null,
    }),
    reported: await call({ purpose: "report", subjectKind: "game", subjectId: gameId, answer: "copied" }),
    gone: await call({ subjectId: "deleted" }),
  };
  const spot = async (id: string) => (await room()).spots.find(one => one.id === id)!;
  expect(await spot(about.post)).toEqual({
    id: about.post,
    at: expect.any(String),
    agreed: null,
    own: null,
    would: "does",
    said: { state: "sure", verdict: "no", saw: "scam" },
    thing: { kind: "review", name: game, words: "Free coins", changed: false, href: null },
  });
  expect(await spot(about.page)).toMatchObject({
    would: "does",
    said: { state: "fairly", verdict: "fine" },
    thing: {
      kind: "page",
      words: "I make games.\nMy site https://example.com/",
      changed: false,
      href: "/staff/reports/page/" + handle,
    },
  });
  expect(await spot(about.sent)).toMatchObject({
    would: "game",
    said: { state: "unsure" },
    thing: { kind: "game", name: game, words: "Jump far.\nWin coins.", changed: false, href: "/staff/games/" + slug },
  });
  expect(await spot(about.reported)).toMatchObject({
    would: "does",
    thing: { words: "Jump far.\nWin coins.", href: "/staff/reports/" + slug },
  });
  expect((await spot(about.gone)).thing).toBeNull();
  await db.playerReview.update({ where: { id: review }, data: { words: "It is fun", changedAt: new Date() } });
  expect((await spot(about.post)).thing).toMatchObject({ words: "It is fun", changed: true });

  // Once its reports are decided a game has no page in Reports. One that is out opens on its own page, and one taken down nowhere.
  const opens = async () => [(await spot(about.reported)).thing!.href, (await spot(about.sent)).thing!.href];
  await db.gameReport.deleteMany({ where: { gameId } });
  expect(await opens()).toEqual(["/g/" + slug, "/staff/games/" + slug]);
  await db.game.update({ where: { id: gameId }, data: { state: "taken_off" } });
  expect(await opens()).toEqual(["/staff/games/" + slug, "/staff/games/" + slug]);
  await db.game.update({ where: { id: gameId }, data: { state: "taken_down" } });
  expect(await opens()).toEqual([null, null]);
  await db.game.update({
    where: { id: gameId },
    data: { state: "live", oneLine: "Win a prize.", changedAt: new Date() },
  });
  expect((await spot(about.sent)).thing).toMatchObject({ words: "Win a prize.\nWin coins.", changed: true });
  await db.makerPage.update({ where: { userId: pageUserId }, data: { oneLine: "Hello." } });
  expect((await spot(about.page)).thing).toMatchObject({ changed: true });
});

it("shows nothing of a post that the Owner has a case about, until they say it isn't harm", async () => {
  const id = await call(),
    thing = async () => (await room()).spots.find(spot => spot.id === id)!.thing;
  const { userId: writerId, changedAt: sentAt } = await db.playerReview.findUniqueOrThrow({ where: { id: review } });
  expect(await thing()).toMatchObject({ kind: "review" });
  await db.$transaction(tx =>
    lockWords(
      tx,
      {
        kind: "review",
        id: review,
        lockedKey: `locked/words/review/${review}/1.txt`,
        sentAt,
        writerId,
        aiCallId: null,
      },
      new Date(),
    ),
  );
  expect(await thing()).toBeNull();
  await db.childSafetyCase.updateMany({
    where: { subjectId: review },
    data: { notHarmAt: new Date(), notHarmById: "job-owner" },
  });
  expect(await thing()).toMatchObject({ kind: "review" });
});

it("keeps one answer for each call, with its line, and counts how often people disagreed", async () => {
  const [one, two, three] = [await call(), await call(), await call({ at: new Date() })] as const;
  expect((await room()).rest).toMatchObject({ checked: 0, disagreed: 0 });
  const agreed = await check(one, { agreed: true });
  expect(agreed.status).toBe(200);
  expect(((await agreed.json()) as OurAiView).spots.find(({ id }) => id === one)!.agreed).toBe(true);
  // What somebody would have said can hold a number, and the record never keeps one.
  expect((await check(two, { agreed: false, why: "  It was a joke. Call 312 555 0101. " }, "lead")).status).toBe(200);
  expect(await lines()).toMatchObject([
    {
      actor: "person",
      actorId: "job-checker",
      job: "checker",
      action: "ai.spot_check",
      room: "ai",
      aiCallId: one,
      why: null,
      detail: { agreed: true },
    },
    {
      actor: "person",
      actorId: "job-lead",
      job: "lead",
      action: "ai.spot_check",
      room: "ai",
      aiCallId: two,
      detail: { agreed: false },
    },
  ]);
  expect((await lines())[1]!.why).toStartWith("It was a joke.");
  expect((await lines())[1]!.why).not.toContain("555");
  expect((await room()).rest).toMatchObject({ checked: 2, disagreed: 1 });

  // Someone else has said, so the second person gets the room as it is.
  const late = await check(one, { agreed: false, why: "No." }, "owner");
  expect(late.status).toBe(409);
  const { says, now } = (await late.json()) as { says: string; now: OurAiView };
  expect([says, now.spots.find(({ id }) => id === one)!.agreed]).toEqual([
    "Someone changed this while you had it open. This is how it is now.",
    true,
  ]);
  // One that isn't among the week's calls is no address at all.
  for (const id of [three, "a".repeat(24)]) expect((await check(id, { agreed: true })).status).toBe(404);
  expect([await db.aiSpotCheck.count(), (await lines()).length]).toEqual([2, 2]);
});

it("leaves a call about someone's own post, page or game to somebody else", async () => {
  const me = "job-checker",
    dates = { madeAt: new Date(), changedAt: new Date() };
  const { userId: writer } = await db.playerReview.findUniqueOrThrow({ where: { id: review } }),
    { makerUserId } = await db.game.findUniqueOrThrow({ where: { id: gameId } });
  const talk = await db.talk.create({ data: { gameId, userId: me, title: "Tips", body: "Any?", ...dates } });
  await db.makerPage.create({ data: { userId: me, handle: "jobchecker", name: "Checker" } });
  const about = {
    review: { subjectId: review },
    talk: { subjectKind: "talk", subjectId: talk.id },
    page: { purpose: "report", subjectKind: "page", subjectId: me },
    sent: { purpose: "game", subjectKind: "game", subjectId: gameId },
    reported: { purpose: "report", subjectKind: "game", subjectId: gameId },
  };
  const others = {
    userId: {
      in: (await db.staffMember.findMany({ where: { userId: { not: me }, endedAt: null, pausedAt: null } })).map(
        ({ userId }) => userId,
      ),
    },
  };
  /** What the Checker's room says of one call, and whether they and then a Lead may answer it. */
  const own = async (more: object) => {
    await empty();
    const id = await call(more),
      theirs = (await room("checker")).spots[0]!.own;
    expect((await room("lead")).spots[0]!.own).toBeNull();
    const mine = (await check(id, { agreed: true })).status,
      kept = (await lines()).length;
    return [theirs, mine, kept, (await check(id, { agreed: true }, "lead")).status];
  };
  try {
    expect(await own(about.review)).toEqual([null, 200, 1, 409]);
    for (const thing of ["talk", "page"] as const)
      expect(await own(about[thing]), thing).toEqual(["yours", 404, 0, 200]);
    await db.playerReview.update({ where: { id: review }, data: { userId: me } });
    expect(await own(about.review)).toEqual(["yours", 404, 0, 200]);
    await db.playerReview.update({ where: { id: review }, data: { userId: writer } });
    await db.game.update({ where: { id: gameId }, data: { makerUserId: me } });
    for (const thing of ["sent", "reported"] as const)
      expect(await own(about[thing]), thing).toEqual(["yours", 404, 0, 200]);
    expect(await own(about.review)).toEqual(["on_your_game", 404, 0, 200]);
    await db.game.update({ where: { id: gameId }, data: { makerUserId } });
    // Who reported a game has no say on its reports, but may still check the call about sending it in.
    await db.gameReport.create({ data: { gameId, userId: me, reason: "other", ...dates } });
    expect(await own(about.reported)).toEqual(["reported", 404, 0, 200]);
    expect(await own(about.sent)).toEqual([null, 200, 1, 409]);

    // With nobody else on staff who could, they may, and the line says so.
    await db.staffMember.updateMany({ where: others, data: { pausedAt: new Date() } });
    await empty();
    const id = await call(about.talk);
    expect((await room("checker")).spots[0]!.own).toBeNull();
    expect((await check(id, { agreed: true })).status).toBe(200);
    expect(await db.staffRecord.findFirstOrThrow({ where: { aiCallId: id } })).toMatchObject({
      actorId: me,
      doneAlone: true,
    });
  } finally {
    await db.staffMember.updateMany({ where: others, data: { pausedAt: null } });
    await db.playerReview.update({ where: { id: review }, data: { userId: writer } });
    await db.game.update({ where: { id: gameId }, data: { makerUserId } });
    await db.gameReport.deleteMany({ where: { gameId, userId: me } });
    await db.talk.delete({ where: { id: talk.id } });
    await db.makerPage.delete({ where: { userId: me } });
  }
});

it("lets one of two people who answer at once through", async () => {
  const id = await call();
  const both = await Promise.all([check(id, { agreed: true }), check(id, { agreed: false, why: "No." }, "lead")]);
  expect(both.map(({ status }) => status).sort()).toEqual([200, 409]);
  expect([await db.aiSpotCheck.count(), (await lines()).length]).toEqual([1, 1]);
});

it("refuses an answer it can't read, and a no with no reason", async () => {
  const id = await call();
  for (const body of [
    {},
    { agreed: "yes" },
    { agreed: false },
    { agreed: false, why: " " },
    { agreed: false, why: "a".repeat(301) },
    { agreed: false, why: "a\0" },
    { agreed: true, why: "Because." },
    { agreed: true, by: "me" },
  ])
    expect((await check(id, body)).status, JSON.stringify(body)).toBe(400);
  expect([await db.aiSpotCheck.count(), await lines()]).toEqual([0, []]);
});

it("gives a Checker the calls, and nothing about money or who answers", async () => {
  await call();
  await limit({ cents: 500, was: 0 });
  const seen = await room("checker");
  expect([seen.spots.length, seen.rest]).toEqual([1, null]);
  expect((await room("lead")).rest).toMatchObject({ owner: false, limit: 500 });
  expect((await room("owner")).rest).toMatchObject({ owner: true, limit: 500 });
});

it("lets only the Owner set the limit, from the one they saw", async () => {
  expect((await room("owner")).rest).toMatchObject({ limit: 0, spent: 0, state: "none" });
  for (const job of ["lead", "checker"] as const)
    expect((await limit({ cents: 100, was: 0 }, job)).status, job).toBe(404);
  for (const body of [
    {},
    { cents: 100 },
    { cents: 0, was: 0 },
    { cents: -1, was: 0 },
    { cents: 0.5, was: 0 },
    { cents: "100", was: 0 },
    { cents: 100_000_001, was: 0 },
    { cents: 100, was: 0, month: "2030-01-01" },
  ])
    expect((await limit(body)).status, JSON.stringify(body)).toBe(400);
  expect(await lines()).toEqual([]);
  const set = await limit({ cents: 40_000, was: 0 });
  expect([set.status, ((await set.json()) as OurAiView).rest!.limit]).toEqual([200, 40_000]);
  expect(await db.aiBudget.findMany()).toMatchObject([
    { limitMicros: 400_000_000n, spentMicros: 0n, changedById: "job-owner" },
  ]);
  expect(await lines()).toMatchObject([
    { actorId: "job-owner", action: "ai.limit", room: "ai", why: null, detail: { cents: 40_000, was: 0 } },
  ]);
  const old = await limit({ cents: 50_000, was: 0 });
  expect([old.status, ((await old.json()) as { now: OurAiView }).now.rest!.limit]).toEqual([409, 40_000]);
  // Two changes at once, from the same limit: one is kept.
  const both = await Promise.all([limit({ cents: 100, was: 40_000 }), limit({ cents: 200, was: 40_000 })]);
  expect(both.map(({ status }) => status).sort()).toEqual([200, 409]);
  expect(await lines()).toHaveLength(2);
});

it("lets a Lead ask for a higher limit, which changes when the Owner says yes", async () => {
  await limit({ cents: 500, was: 0 });
  for (const body of [
    {},
    { cents: 900, was: 500 },
    { cents: 900, was: 500, why: " " },
    { cents: 500, was: 500, why: "More." },
    { cents: 100, was: 500, why: "Less." },
  ])
    expect((await askMore(body)).status, JSON.stringify(body)).toBe(400);
  expect((await askMore({ cents: 900, was: 500, why: "More." }, "checker")).status).toBe(404);
  expect((await askMore({ cents: 900, was: 400, why: "More." })).status).toBe(409);
  expect(await db.staffAsk.count()).toBe(0);

  const both = await Promise.all([
    askMore({ cents: 900, was: 500, why: "It ran out. Call 312 555 0101." }),
    askMore({ cents: 900, was: 500, why: "It ran out. Call 312 555 0101." }),
  ]);
  expect(both.map(({ status }) => status).sort()).toEqual([200, 409]);
  const row = await db.staffAsk.findFirstOrThrow(),
    [asked] = (await room()).rest!.asks;
  expect(row).toMatchObject({
    kind: "ai_limit",
    subjectKind: null,
    subjectId: null,
    payload: { cents: 900, was: 500 },
    askedById: "job-lead",
    answer: null,
  });
  expect(row.why).not.toContain("555");
  expect(asked).toMatchObject({ id: row.id, by: "lead", mine: true, seat: "own", cents: 900 });
  // The Owner has it in their own room, and a Checker isn't told.
  expect([(await room("owner")).rest!.asks, (await room("checker")).rest]).toEqual([[], null]);
  expect((await room()).rest!.limit).toBe(500);

  expect([
    (await answer(row.id, { do: "yes" }, "lead")).status,
    (await answer(row.id, { do: "yes" }, "checker")).status,
  ]).toEqual([404, 404]);
  const yes = await answer(row.id, { do: "yes" });
  expect([yes.status, await yes.json()]).toEqual([200, { standing: null }]);
  expect((await room()).rest).toMatchObject({ limit: 900, asks: [] });
  expect((await db.aiBudget.findFirstOrThrow()).changedById).toBe("job-owner");
  expect((await lines()).slice(1)).toMatchObject([
    { actorId: "job-lead", action: "ask.make", room: "ai", subjectKind: null, detail: { cents: 900, was: 500 } },
    {
      actorId: "job-owner",
      action: "ai.limit",
      room: "ai",
      subjectKind: null,
      doneAlone: false,
      detail: { cents: 900, was: 500 },
    },
  ]);
  expect((await answer(row.id, { do: "yes" })).status).toBe(409);
});

it("keeps an ask waiting when the limit moved, and takes a no or a take-back", async () => {
  await limit({ cents: 500, was: 0 });
  await askMore({ cents: 900, was: 500, why: "It ran out." });
  await limit({ cents: 700, was: 500 });
  const { id } = await db.staffAsk.findFirstOrThrow(),
    late = await answer(id, { do: "yes" });
  expect([late.status, await late.json()]).toEqual([
    409,
    { standing: null, says: "The limit changed after they asked. Say no, or set it yourself in Our AI." },
  ]);
  expect([(await room()).rest!.limit, (await db.staffAsk.findUniqueOrThrow({ where: { id } })).answer]).toEqual([
    700,
    null,
  ]);
  expect((await answer(id, { do: "no", why: "Next month." })).status).toBe(200);
  await askMore({ cents: 900, was: 700, why: "It ran out." });
  const again = await db.staffAsk.findFirstOrThrow({ where: { answer: null } });
  expect([
    (await answer(again.id, { do: "take-back" })).status,
    (await answer(again.id, { do: "take-back" }, "lead")).status,
  ]).toEqual([404, 200]);
  expect((await lines()).slice(-3)).toMatchObject([
    { action: "ask.refuse", detail: { cents: 900 } },
    { action: "ask.make" },
    { action: "ask.take_back", detail: { cents: 900, was: 700 } },
  ]);
  expect((await room()).rest).toMatchObject({ limit: 700, asks: [] });
});

it("says how near the limit is, and that the AI rests at it or with no service", async () => {
  const spend = (spentMicros: bigint) => db.aiBudget.updateMany({ data: { spentMicros } });
  await limit({ cents: 40_000, was: 0 });
  const working = { decisions: "practice", writer: "practice" },
    resting = { decisions: "resting", writer: "resting" };
  for (const [spent, state, answers] of [
    [319_990_000n, "fine", working],
    [320_000_000n, "close", working],
    [400_000_000n, "reached", resting],
  ] as const) {
    await spend(spent);
    expect((await room()).rest, state).toMatchObject({ state, spent: Number(spent) / 10_000, answers });
  }
  await spend(0n);
  expect((await room("lead", { decisions: createOffDecisions(), writer: createOffWriter() })).rest).toMatchObject({
    state: "fine",
    answers: resting,
  });
  expect(
    (
      await room("lead", {
        decisions: { ...createFakeDecisions(), name: "vendor", most: () => 1 },
        writer: createOffWriter(),
      })
    ).rest!.answers,
  ).toEqual({ decisions: "working", writer: "resting" });
});

it("says when only the full check of new posts has used up its share, or stopped itself, while the staff AI goes on", async () => {
  await limit({ cents: 40_000, was: 0 });
  await db.staffSwitch.create({ data: { name: "ai_looks", off: false, why: "", byId: "job-owner", at: new Date() } });
  const spend = (spentMicros: bigint) => db.aiBudget.updateMany({ data: { spentMicros } }),
    answers = { decisions: "practice", writer: "practice" };
  for (const [spent, state, out] of [
    [319_990_000n, "fine", false],
    [320_000_000n, "close", true],
    [400_000_000n, "reached", false],
  ] as const) {
    await spend(spent);
    expect((await room()).rest, state).toMatchObject({
      state,
      looks: { on: true, shut: null, out },
      ...(state !== "reached" && { answers }),
    });
  }
  await spend(320_000_000n);
  // With the free checker turned away too, nothing looks at them, though there is money left for the rest.
  await call({ at: new Date(), purpose: "look_free", answer: "money", verdict: null, sure: null });
  expect((await room()).rest).toMatchObject({ state: "close", answers, looks: { on: true, shut: "money", out: true } });
  await spend(0n);
  expect((await room()).rest!.looks).toMatchObject({ shut: null, out: false });
  await db.staffSwitch.create({
    data: { name: "ai_over_words", off: true, why: "It cost more", byId: "system", at: new Date() },
  });
  expect((await room()).rest).toMatchObject({
    state: "fine",
    stopped: ["words"],
    answers,
    looks: { on: true, shut: "money", out: false },
  });
});

it("counts what is set aside, and says when today's share is used up", async () => {
  await limit({ cents: 40_000, was: 0 });
  const { month } = await db.aiBudget.findFirstOrThrow();
  await db.aiBudget.updateMany({ data: { spentMicros: 310_000_000n } });
  const hold = (micros: bigint, at: Date) => db.aiHold.create({ data: { month, micros, lane: "words", at } });
  // Set aside three days ago, so it isn't today's.
  await hold(9_995_000n, new Date(Date.now() - 3 * 86_400_000));
  expect((await room()).rest).toMatchObject({ state: "fine", spent: 31_000, held: 1_000 });
  await hold(5_000n, new Date());
  expect((await room()).rest).toMatchObject({
    state: "close",
    spent: 31_000,
    held: 1_000,
    answers: { decisions: "practice" },
  });
  await db.aiBudget.updateMany({ data: { spentMicros: 0n } });
  await hold(40_000_000n, new Date());
  expect((await room()).rest).toMatchObject({
    state: "today",
    spent: 0,
    held: 5_000,
    answers: { decisions: "resting", writer: "resting" },
  });
});

it("shows what stopped itself, and lets the Owner alone start each again", async () => {
  await limit({ cents: 40_000, was: 0 });
  const stop = (name: string, why: string) =>
    db.staffSwitch.create({ data: { name, off: true, why, byId: "system", at: new Date() } });
  await stop("ai_over_staff", "It cost more");
  await stop("ai_looks_rest", "key");
  const stopped = async (job: Job = "owner") => (await room(job)).rest?.stopped;
  expect([await stopped(), await stopped("lead"), await stopped("checker")]).toEqual([
    ["staff", "rest_key"],
    ["staff", "rest_key"],
    undefined,
  ]);
  expect((await room()).rest).toMatchObject({ state: "fine", answers: { decisions: "stopped", writer: "stopped" } });
  for (const job of ["lead", "checker"] as const) expect((await again({ what: "staff" }, job)).status, job).toBe(404);
  for (const body of [{}, { what: "ai_looks" }, { what: ["staff"] }, { what: "staff", why: "Now." }])
    expect((await again(body)).status, JSON.stringify(body)).toBe(400);
  // It rests for the key, so somebody who read that the credit was used up reads it again.
  const other = await again({ what: "rest_money" });
  expect([other.status, ((await other.json()) as { now: OurAiView }).now.rest!.stopped]).toEqual([
    409,
    ["staff", "rest_key"],
  ]);
  expect([await stopped(), (await lines()).length]).toEqual([["staff", "rest_key"], 1]);
  // Two presses at once start it once.
  const both = await Promise.all([again({ what: "staff" }), again({ what: "staff" })]);
  expect(both.map(({ status }) => status).sort()).toEqual([200, 409]);
  expect((await room()).rest).toMatchObject({
    stopped: ["rest_key"],
    answers: { decisions: "practice", writer: "practice" },
  });
  expect((await again({ what: "rest_key" })).status).toBe(200);
  expect(await stopped()).toEqual([]);
  expect((await lines()).slice(1)).toMatchObject(
    ["staff", "rest_key"].map(what => ({ actorId: "job-owner", action: "ai.again", room: "ai", detail: { what } })),
  );
});

it("counts today's looks at new posts, what nothing looked at, and how often staff agreed", async () => {
  const none = {
      on: false,
      shut: null,
      out: false,
      paid: 0,
      free: 0,
      missed: 0,
      agreed: 0,
      of: 0,
      hides: "off" as const,
      hid: 0,
      back: 0,
    },
    now = new Date(),
    personId = MEMBERS[1].id;
  expect((await room()).rest!.looks).toEqual(none);
  const look = (purpose: "look" | "look_free", said: string, at = now) =>
    call({ at, purpose, answer: said, verdict: null, sure: null });
  for (const said of ["fine", "scam"]) await look("look", said);
  await look("look_free", "fine");
  // Two that came to nothing, one that got no answer, and yesterday's.
  const [refused, unread] = [
    await look("look", "refused"),
    await look("look_free", "unread", new Date(now.getTime() + 1)),
  ];
  await look("look", "later");
  await look("look_free", "key");
  await look("look", "fine", new Date(now.getTime() - 2 * 86_400_000));
  const row = { kind: "talk", personId, dueAt: now, at: now },
    card = { kind: "talk", personId, reason: "scam", at: now, decidedAt: now };
  try {
    await db.aiLook.createMany({
      data: [
        { ...row, thingId: "missed", state: "gave_up", doneAt: now },
        { ...row, thingId: "done", state: "done", doneAt: now },
        { ...row, thingId: "left", state: "skipped", doneAt: now },
        { ...row, thingId: "refused", state: "done", doneAt: now, aiCallId: refused },
        { ...row, thingId: "unread", state: "done", doneAt: now, aiCallId: unread },
        { ...row, thingId: "before", state: "gave_up", doneAt: new Date(now.getTime() - 2 * 86_400_000) },
      ],
    });
    await db.aiFlag.createMany({
      data: [
        { ...card, thingId: "a", wouldHide: true, decision: "taken_down" },
        { ...card, thingId: "b", wouldHide: true, decision: "left_up" },
        { ...card, thingId: "c", wouldHide: false, decision: "left_up" },
      ],
    });
    await db.staffSwitch.create({ data: { name: "ai_looks", off: false, why: "", byId: "job-owner", at: now } });
    expect((await room()).rest!.looks).toEqual({
      on: true,
      shut: null,
      out: false,
      paid: 2,
      free: 1,
      missed: 4,
      agreed: 1,
      of: 2,
      hides: "off",
      hid: 0,
      back: 0,
    });
    // The free checker is turned away now, and nothing has looked since. There is no limit, so the full check can't.
    await look("look_free", "key", new Date(now.getTime() + 2));
    expect((await room()).rest!.looks).toMatchObject({ on: true, shut: "key", paid: 2, free: 1 });
    expect((await room("checker")).rest).toBeNull();
    // They say no more than their own word, so none is ever one of the week's five.
    await look("look", "fine", new Date(now.getTime() - WEEK));
    expect((await room()).spots).toEqual([]);
  } finally {
    await db.aiLook.deleteMany({ where: { personId } });
    await db.aiFlag.deleteMany({ where: { personId } });
  }
});

it("says whether our AI hides new posts, that it stopped that itself, and what it hid in the last 30 days", async () => {
  const personId = MEMBERS[1].id,
    DAY = 86_400_000,
    card = (thingId: string, days: number, more: object = {}) => ({
      kind: "talk",
      thingId,
      personId,
      reason: "scam",
      wouldHide: true,
      hid: true,
      at: new Date(Date.now() - days * DAY),
      ...more,
    });
  const said = async () => {
    const { hides, hid, back } = (await room()).rest!.looks;
    return [hides, hid, back];
  };
  const turn = (name: string, off: boolean, byId = "job-owner") => {
    const row = { off, why: "", byId, at: new Date() };
    return db.staffSwitch.upsert({ where: { name }, create: { name, ...row }, update: row });
  };
  try {
    const decided = (decision: string) => ({ decision, decidedAt: new Date() });
    await db.aiFlag.createMany({
      data: [
        card("waits", 1),
        card("kept", 29, decided("kept_hidden")),
        card("back", 2, decided("put_back")),
        card("old", 31, decided("put_back")),
        card("listed", 1, { hid: false, ...decided("put_back") }),
      ],
    });
    expect(await said()).toEqual(["off", 3, 1]);
    await turn("ai_look_hide", false);
    expect(await said(), "the first switch is off").toEqual(["off", 3, 1]);
    await turn("ai_looks", false);
    expect(await said()).toEqual(["on", 3, 1]);
    await turn("ai_look_hide", true, "system");
    expect(await said()).toEqual(["stopped", 3, 1]);
    await turn("ai_look_hide", true);
    expect(await said()).toEqual(["off", 3, 1]);
  } finally {
    await db.aiFlag.deleteMany({ where: { personId } });
  }
});

it("never says who wrote or reported what a call was about", async () => {
  await db.reviewReport.createMany({
    skipDuplicates: true,
    data: {
      userId: MEMBERS[1].id,
      reviewId: review,
      onAnswer: false,
      reason: "other",
      madeAt: new Date(),
      changedAt: new Date(),
    },
  });
  await call();
  const { userId } = await db.playerReview.findUniqueOrThrow({ where: { id: review } }),
    text = JSON.stringify(await room());
  for (const id of [MEMBERS[1].id, userId]) expect(text).not.toContain(id);
});

it("says whether games' pages are put in other languages now, and what that cost this month", async () => {
  const pages = async (translator: string) =>
    ((await (await visit("owner", "/staff/ai", { translator })).json()) as OurAiView).rest!.pages;
  // A key with no limit pays for nothing. The made-up translator needs no money.
  expect(await pages("fake")).toEqual({ answers: "practice", cents: 0 });
  expect(await pages("vendor")).toEqual({ answers: "resting", cents: 0 });
  expect((await limit({ cents: 500, was: 0 })).status).toBe(200);
  expect(await pages("vendor")).toEqual({ answers: "working", cents: 0 });
  expect(await pages("fake")).toEqual({ answers: "practice", cents: 0 });
  expect(await pages("off")).toEqual({ answers: "resting", cents: 0 });

  const page = { port: "writer", adapter: "vendor", purpose: "languages", subjectKind: "game", subjectId: gameId };
  const none = { verdict: null, sure: null, answer: null };
  await call({ ...page, ...none, at: new Date(), costMicros: 400 });
  await call({ ...page, ...none, at: new Date(), costMicros: 350 });
  // Another purpose, and another month.
  await call({ at: new Date(), costMicros: 90_000 });
  await call({ ...page, ...none, at: new Date(Date.now() - 40 * 86_400_000), costMicros: 90_000 });
  expect(await pages("vendor")).toEqual({ answers: "working", cents: 0.075 });

  // It rests by its own share, and says when it stopped itself.
  await db.staffSwitch.create({
    data: { name: "ai_over_languages", off: true, why: "over", byId: "system", at: new Date() },
  });
  expect((await pages("vendor")).answers).toBe("stopped");
});
