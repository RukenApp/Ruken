import { afterAll, beforeAll, beforeEach, expect, it } from "bun:test";
import { standing } from "../../../src/features/accounts/accounts.ts";
import { repository as accountRows } from "../../../src/features/accounts/repository.ts";
import { told, type RecordView } from "../../../src/features/staff/record-lines.ts";
import { pickStaffWords } from "../../../src/lib/words/staff/index.ts";
import type { Tick } from "../../../src/features/staff/jobs.ts";
import type { AccountView, Decided, Refused } from "../../../src/features/staff/staff.browser.ts";
import { stillOnStaff } from "../../../src/features/staff/repository.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { TestClock } from "../../support/test-clock.ts";
import { atWork, pressBy } from "../../support/press.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

// Strikes, suspensions and lifts, through their own route, on the real database.
const origin = "https://example.test",
  DAY = 864e5,
  staffer = "s".repeat(24);
type Job = "owner" | "lead" | "checker" | "help" | "money" | "read_only";
let database: TestDatabase,
  db: TestDatabase["prisma"],
  made = 0;

beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  await db.user.create({
    data: {
      id: staffer,
      name: "Kai",
      email: "kai@example.test",
      staffMember: { create: { job: "lead", addedAt: new Date(), addedById: "owner" } },
    },
  });
}, 60_000);
beforeEach(async () => {
  await db.rateLimit.deleteMany();
});
afterAll(async () => {
  await database?.stop();
});

const person = async (more: object = {}) => {
  const id = "member" + String(++made).padStart(18, "0");
  await db.user.create({
    data: {
      id,
      name: "Dana",
      email: id + "@example.test",
      phoneNumber: "+1312555" + String(made).padStart(4, "0"),
      ...more,
    },
  });
  return id;
};
const strike = (over: object = {}) => ({ do: "strike", reason: "scam", note: "", step: "warning", ...over });
const hold = (over: object = {}) => ({ do: "hold", reason: "scam", note: "", days: 7, ...over });
const lift = (holds: string | string[], over: object = {}) => ({
  do: "lift",
  holds: [holds].flat(),
  why: "It was a mix-up.",
  ...over,
});

const event = (id: string, job: Job, ticks: string[], request?: Request) =>
  ({
    request,
    url: new URL(origin),
    params: { id },
    locals: {
      root: { auth: { baseURL: origin, secret: "test", production: false } },
      viewer: { userId: staffer, name: "Kai" },
      staff: { userId: staffer, sessionId: staffer + "-staff", job, ticks, firstWeek: false, solo: false },
    },
  }) as never;
/** Puts the presser at work, once for each job and its ticks, so presses made at the same moment share one session. */
let place = "",
  placed: ReturnType<typeof atWork>;
function working(job: Job, ticks: string[] = []) {
  if (place !== job + ticks) [place, placed] = [job + ticks, atWork(db, staffer, job, ticks as Tick[])];
  return placed;
}
async function press(
  id: string,
  body: object,
  { job = "lead" as Job, ticks = [] as string[], key = crypto.randomUUID() as string, from = origin } = {},
) {
  const { POST } = await import("../../../src/routes/api/staff/accounts/[id=id]/standing/+server.ts");
  const request = new Request(origin, {
    method: "POST",
    body: JSON.stringify(body),
    headers: { origin: from, "content-type": "application/json", "Idempotency-Key": key },
  });
  await working(job, ticks);
  const response = await databasePerRequest(
    () => db,
    () => {},
  )({ event: {} as never, resolve: async () => POST(event(id, job, ticks, request)) });
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  const raw = await response.text();
  return { status: response.status, raw, said: (raw ? JSON.parse(raw) : null) as Decided & Partial<Refused> };
}
async function open(id: string, job: Job = "lead") {
  const { load } = await import("../../../src/routes/staff/accounts/[id=id]/+page.server.ts");
  const response = await databasePerRequest(
    () => db,
    () => {},
  )({ event: {} as never, resolve: async () => Response.json(await load(event(id, job, []))) });
  return ((await response.json()) as { view: AccountView }).view;
}
/** Every row a press can write about this person. */
const kept = async (userId: string) => ({
  strikes: await db.accountStrike.findMany({ where: { userId }, orderBy: { givenAt: "asc" } }),
  holds: await db.accountHold.findMany({ where: { userId }, orderBy: { fromAt: "asc" } }),
  told: (await db.moderationNotice.findMany({ where: { userId }, orderBy: { at: "asc" } })).map(
    ({ kind, reason, studio }) => ({ kind, reason, studio }),
  ),
  lines: await db.staffRecord.findMany({
    where: { subjectId: userId, action: { not: "account.open" } },
    orderBy: { at: "asc" },
  }),
});
const nothing = { strikes: [], holds: [], told: [], lines: [] };
const days = ({ fromAt, until }: { fromAt: Date; until: Date | null }) => (until!.getTime() - fromAt.getTime()) / DAY;

it("goes from a warning to 7 days and 30 days, then says a 4th strike needs more than one person", async () => {
  const id = await person();
  const first = await press(id, strike({ note: " Asked for a password. " }), { job: "checker" });
  expect([first.status, first.said.until, first.said.standing.next, first.said.standing.hold]).toEqual([
    200,
    null,
    "seven",
    null,
  ]);
  const second = await press(id, strike({ step: "seven", reason: "hateful" }));
  expect(second.said.standing).toMatchObject({
    next: "thirty",
    hold: { reason: "hateful", state: "now", until: second.said.until },
  });
  const third = await press(id, strike({ step: "thirty" }));
  expect(third.said.standing).toMatchObject({ next: "forGood", hold: { reason: "scam", until: third.said.until } });
  const { strikes, holds, told, lines } = await kept(id);
  expect(strikes.map(({ reason, note, givenById }) => [reason, note, givenById])).toEqual([
    ["scam", "Asked for a password.", staffer],
    ["hateful", null, staffer],
    ["scam", null, staffer],
  ]);
  expect(holds.map(one => [days(one), one.kind, one.strikeId, one.madeById])).toEqual([
    [7, "days", strikes[1]!.id, staffer],
    [30, "days", strikes[2]!.id, staffer],
  ]);
  expect(told).toEqual([
    { kind: "strike", reason: "scam", studio: false },
    { kind: "hold", reason: "hateful", studio: false },
    { kind: "hold", reason: "scam", studio: false },
  ]);
  expect(
    lines.map(({ action, actorId, job, room, subjectKind, why, detail, doneAlone }) => ({
      action,
      actorId,
      job,
      room,
      subjectKind,
      why,
      detail,
      doneAlone,
    })),
  ).toEqual(
    [
      { why: "Asked for a password.", job: "checker" as const, detail: { reason: "scam", step: "warning", days: 0 } },
      { why: null, job: "lead" as const, detail: { reason: "hateful", step: "seven", days: 7 } },
      { why: null, job: "lead" as const, detail: { reason: "scam", step: "thirty", days: 30 } },
    ].map(line => ({
      action: "account.strike",
      actorId: staffer,
      room: "safety",
      subjectKind: "account",
      doneAlone: false,
      ...line,
    })),
  );

  const fourth = await press(id, strike({ step: "forGood" }));
  expect([fourth.status, fourth.said.says]).toEqual([409, "They have 3 strikes, so the next step is gone for good."]);
  expect(await kept(id)).toEqual({ strikes, holds, told, lines });
});

it("counts only strikes that have not faded or been lifted, by the clock it is given", async () => {
  const id = await person(),
    clock = new TestClock("2026-01-10T12:00:00Z"),
    rows = standing(db, clock);
  const by = { ...pressBy(staffer), job: "lead" } as const;
  const give = (step: "warning" | "seven") =>
    rows.strike(id, by, { id: crypto.randomUUID(), reason: "other", note: null, step });
  expect(await give("warning")).toEqual({ until: null });
  clock.advance({ days: 364 });
  expect((await rows.of(id)).next).toBe("seven");
  expect(await give("warning")).toBe("changed");
  clock.advance({ days: 1 });
  // The first one is a year old, so the next is a warning again.
  expect(await rows.of(id)).toMatchObject({ next: "warning", strikes: [{ state: "faded" }] });
  expect(await give("seven")).toBe("changed");
  expect(await give("warning")).toEqual({ until: null });
  await db.accountStrike.updateMany({
    where: { userId: id, fadesAt: { gt: new Date(clock.epochMs()) } },
    data: { liftedAt: new Date(clock.epochMs()), liftedById: staffer },
  });
  expect((await rows.of(id)).next).toBe("warning");
});

it("suspends for the days that were picked, and only once at a time", async () => {
  const id = await person();
  for (const reason of ["child_safety", "fraud", "threats"] as const)
    expect((await press(await person(), hold({ reason, days: 1 }))).status).toBe(200);
  const first = await press(id, hold({ days: 30, note: "Three people wrote in." }), { job: "checker" });
  expect(first.said.standing).toMatchObject({
    next: "warning",
    strikes: [],
    hold: { reason: "scam", until: first.said.until },
  });
  const { strikes, holds, told, lines } = await kept(id);
  expect([strikes, holds.map(one => [days(one), one.strikeId]), told]).toEqual([
    [],
    [[30, null]],
    [{ kind: "hold", reason: "scam", studio: false }],
  ]);
  expect(lines).toMatchObject([
    { action: "account.hold", job: "checker", why: "Three people wrote in.", detail: { reason: "scam", days: 30 } },
  ]);
  expect([await press(id, hold({ days: 1 }))].map(({ status, said }) => [status, said.says])).toEqual([
    [409, "They're already suspended."],
  ]);
  // A strike can still be given, and a suspension that ends later is the one they are told about.
  const struck = await press(id, strike());
  expect([struck.said.until, struck.said.standing.hold?.until]).toEqual([null, first.said.until]);
  expect((await press(id, strike({ step: "seven" }))).said.until).toBe(first.said.until);
});

it("lifts every suspension that runs, leaves the strike, and says why in the record", async () => {
  const id = await person();
  await press(id, strike());
  await press(id, strike({ step: "seven" }));
  const { said } = await press(id, strike({ step: "thirty" })),
    running = said.standing.holds.map(({ id }) => id);
  expect([running.length, running[0]]).toEqual([2, said.standing.hold!.id]);
  for (const some of [running[0]!, running[1]!, [...running, "another"], [running[0]!, running[0]!]]) {
    const { status, said: refused } = await press(id, lift(some));
    expect([status, refused.says, refused.standing]).toEqual([
      409,
      "Someone changed this while you had it open. This is how it is now.",
      said.standing,
    ]);
  }
  const { status, said: lifted } = await press(id, lift(running), { job: "owner" });
  expect([
    status,
    lifted.until,
    lifted.standing.hold,
    lifted.standing.holds.map(({ state }) => state),
    lifted.standing.next,
  ]).toEqual([200, null, null, ["lifted", "lifted"], "forGood"]);
  const after = await kept(id);
  expect(after.holds.every(({ liftedById }) => liftedById === staffer)).toBe(true);
  expect(after.told.at(-1)).toEqual({ kind: "hold_lifted", reason: null, studio: false });
  expect(after.lines.at(-1)).toMatchObject({
    action: "account.lift",
    job: "owner",
    why: "It was a mix-up.",
    detail: null,
  });
  // The same press again finds its own work done. Someone else's finds nothing to lift.
  expect((await press(id, lift(running))).status).toBe(200);
  expect(await kept(id)).toEqual(after);
  await db.accountHold.updateMany({ where: { userId: id }, data: { liftedById: "another" } });
  expect((await press(id, lift(running))).status).toBe(409);
});

it("says each decision once in the Record, with its reason and what staff wrote", async () => {
  const id = await person({ name: "Pebble" });
  await press(id, strike({ note: "Asked for a password." }));
  const { said } = await press(id, hold({ reason: "harassment", days: 1 }));
  await press(id, lift(said.standing.hold!.id));
  const { load } = await import("../../../src/routes/staff/record/+page.server.ts");
  const response = await databasePerRequest(
    () => db,
    () => {},
  )({ event: {} as never, resolve: async () => Response.json(await load(event(id, "lead", []))) });
  const { view } = (await response.json()) as { view: RecordView },
    w = pickStaffWords("en");
  const lines = view.lines.filter(({ about }) => about?.name === "Pebble").map(line => told(line, w));
  expect(
    lines.map(({ said, why, room, alone }) => [said.replace(/^.*? (?=lifted|suspended|gave)/, ""), why, room, alone]),
  ).toEqual([
    ["lifted the suspension of Pebble", "It was a mix-up", w.rooms.safety, ""],
    ["suspended Pebble", "Going after someone", w.rooms.safety, ""],
    ["gave Pebble a strike", "Asked for a password, A scam or stealing info", w.rooms.safety, ""],
  ]);
});

it("never lifts a suspension the person who pressed had not seen", async () => {
  const id = await person();
  await press(id, strike());
  await press(id, hold({ days: 30 }));
  // A Lead opens it with one suspension. A Checker's second strike then adds a shorter one, so the longest is still the Lead's.
  const seen = (await open(id)).standing,
    struck = await press(id, strike({ step: "seven", reason: "hateful" }), { job: "checker" }),
    before = await kept(id);
  expect([seen.holds.length, struck.said.standing.hold]).toEqual([1, seen.hold]);
  const stale = await press(id, lift(seen.holds.map(({ id }) => id)));
  expect([stale.status, stale.said.standing.holds.map(({ reason, state }) => [reason, state])]).toEqual([
    409,
    [
      ["hateful", "now"],
      ["scam", "now"],
    ],
  ]);
  expect(await kept(id)).toEqual(before);
  // The answer names both, so the next press is about both.
  expect((await press(id, lift(stale.said.standing.holds.map(({ id }) => id)))).said.standing.hold).toBeNull();
  // One that was given after a lift is not covered by the same press sent again.
  await press(id, hold({ days: 1 }));
  expect((await press(id, lift(stale.said.standing.holds.map(({ id }) => id)))).status).toBe(409);
});

it("keeps what was said about a suspension with the staff notes, where a Checker reads it", async () => {
  const id = await person(),
    key = crypto.randomUUID(),
    body = hold({ note: "Rang from (312) 555-0142 about it." });
  for (let twice = 0; twice < 2; twice++) expect((await press(id, body, { key })).status).toBe(200);
  expect((await open(id, "checker")).notes.map(({ words, by }) => [words, by])).toEqual([
    ["Suspended. A scam or stealing info: Rang from ••• about it.", "Kai"],
  ]);
  const quiet = await person();
  await press(quiet, hold());
  expect((await open(quiet, "checker")).notes).toEqual([]);
});

it("answers a strike from an old screen with the step it would be now", async () => {
  const id = await person();
  await press(id, strike());
  const { status, said } = await press(id, strike());
  expect([status, said.standing.next, said.standing.strikes.length]).toEqual([409, "seven", 1]);
});

it("answers 404 to a lift by anyone but a Lead or the Owner, and to every press without the power, with no line", async () => {
  const id = await person(),
    { said } = await press(id, hold()),
    before = await kept(id);
  for (const job of ["checker", "help", "money", "read_only"] as const)
    expect((await press(id, lift(said.standing.hold!.id), { job })).status).toBe(404);
  expect((await press(id, lift(said.standing.hold!.id), { job: "help", ticks: ["safety"] })).status).toBe(404);
  for (const job of ["help", "money", "read_only"] as const)
    for (const body of [strike(), hold()])
      expect(await press(id, body, { job })).toMatchObject({ status: 404, raw: "" });
  expect(await kept(id)).toEqual(before);
  expect((await press(id, strike(), { job: "read_only", ticks: ["safety"] })).status).toBe(200);
});

it("lets nobody decide about their own account, whatever their job", async () => {
  await db.accountHold.create({
    data: {
      id: "own-hold",
      userId: staffer,
      kind: "days",
      reason: "other",
      fromAt: new Date(),
      until: new Date(Date.now() + DAY),
      madeById: "other",
    },
  });
  const before = await kept(staffer);
  for (const job of ["owner", "lead", "checker"] as const)
    for (const body of [strike(), hold(), lift("own-hold")])
      expect(await press(staffer, body, { job })).toMatchObject({ status: 404, raw: "" });
  expect(await kept(staffer)).toEqual(before);
  await db.accountHold.delete({ where: { id: "own-hold" } });
});

it("lets nobody decide about a studio whose team they are on, whatever their job", async () => {
  const fern = await person({ studio: { create: { startedAt: new Date() } } });
  await db.studioMember.create({ data: { studioId: fern, userId: staffer, role: "numbers", joinedAt: new Date() } });
  await db.accountHold.create({
    data: {
      id: "team-hold",
      userId: fern,
      kind: "days",
      reason: "other",
      fromAt: new Date(),
      until: new Date(Date.now() + DAY),
      madeById: "other",
    },
  });
  const before = await kept(fern);
  for (const job of ["owner", "lead", "checker"] as const)
    for (const body of [strike(), hold(), lift("team-hold")])
      expect(await press(fern, body, { job })).toMatchObject({ status: 404, raw: "" });
  expect((await open(fern)).own).toBe(true);
  expect(await kept(fern)).toEqual(before);
  await db.studioMember.deleteMany({ where: { studioId: fern } });
  expect((await press(fern, lift("team-hold"))).status).toBe(200);
});

it("refuses an account on staff, paused or not set up yet included, until it is taken off", async () => {
  const at = new Date(),
    job = { job: "help" as const, addedAt: at, addedById: "owner" };
  const people = [
    await person({ staffMember: { create: job } }),
    await person({ staffMember: { create: { ...job, pausedAt: at } } }),
    await person({ staffAssignments: { create: { role: "curator" } } }),
    await person({
      staffMember: { create: { ...job, endedAt: at } },
      staffAssignments: { create: { role: "support" } },
    }),
  ];
  for (const id of people)
    for (const body of [strike(), hold()]) {
      expect([await press(id, body)].map(({ status, said }) => [status, said.says])).toEqual([
        [409, "Take them off staff first"],
      ]);
      expect(await kept(id)).toEqual(nothing);
      expect((await open(id)).standing.onStaff).toBe(true);
    }
  const left = await person({ staffMember: { create: { ...job, endedAt: at } } });
  expect([(await open(left)).standing.onStaff, (await press(left, hold())).status]).toEqual([false, 200]);
});

it("refuses an account that is gone, one being deleted and one gone for good", async () => {
  const gone = await person({ status: "deleted" }),
    leaving = await person({ status: "pending_deletion" }),
    closed = await person();
  const closing = await db.accountHold.create({
    data: { userId: closed, kind: "for_good", reason: "fraud", fromAt: new Date(), madeById: "owner" },
  });
  const before = await kept(closed);
  for (const body of [strike(), hold(), lift(closing.id)]) {
    expect([(await press(gone, body)).status, (await press("z".repeat(24), body)).status]).toEqual([404, 404]);
    expect((await press(leaving, body)).said.says).toBe(
      "They asked to delete their account, so there's nothing to do here.",
    );
    expect((await press(closed, body)).said.says).toBe("This account is gone for good.");
  }
  expect([await kept(gone), await kept(leaving), await kept(closed)]).toEqual([nothing, nothing, before]);
});

it("lets a suspended person delete their account and keep it, and the suspension is there throughout", async () => {
  const { actions, load } = await import("../../../src/routes/held/+page.server.ts");
  const { actions: settings } = await import("../../../src/routes/settings/+page.server.ts");
  const id = await person(),
    other = await person(),
    rows = accountRows(db, new TestClock(new Date().toISOString()));
  await press(id, hold());
  const before = await kept(id),
    expiresAt = new Date(Date.now() + DAY);
  for (const [sessionId, userId] of [
    [id + "-here", id],
    [id + "-there", id],
    [other + "-here", other],
  ] as const)
    await db.session.create({ data: { id: sessionId, userId, token: sessionId, expiresAt } });
  const root = {
    clock: { epochMs: () => Date.now() },
    auth: { baseURL: origin, secret: "test", production: false },
    placeOf: () => ({ country: null }),
    runInBackground: () => {},
  };
  /** What Kit throws: a redirect's address, or an error's status. */
  const run = async (action: (event: never) => unknown, locals: object, from = origin) => {
    const request = new Request(origin + "/held", { method: "POST", headers: from ? { origin: from } : {} });
    let thrown: { location?: string; status: number } | undefined;
    await databasePerRequest(
      () => db,
      () => {},
    )({
      event: {} as never,
      resolve: async () => {
        try {
          await action({
            request,
            url: new URL(request.url),
            locals: { root, viewer: null, held: null, pendingDeletion: null, ...locals },
            setHeaders() {},
          } as never);
        } catch (error) {
          thrown = error as typeof thrown;
        }
        return new Response();
      },
    });
    return thrown?.location ?? thrown?.status;
  };
  const held = await rows.identity(id + "-here", id),
    status = async (who: string) => (await db.user.findUniqueOrThrow({ where: { id: who } })).status;
  expect(held).toMatchObject({ held: { reason: "scam" } });
  // From anywhere else, or by someone who isn't suspended, it does nothing.
  for (const from of ["https://elsewhere.test", "null", ""])
    expect(await run(actions.delete!, { held }, from)).toBe(403);
  expect(await run(actions.delete!, { viewer: { userId: other, sessionId: other + "-here" } })).toBe("/feed");
  expect([await status(id), await status(other), await db.deletionRequest.count()]).toEqual(["active", "active", 0]);
  expect(await run(load as never, { held })).toBeUndefined();

  expect(await run(actions.delete!, { held })).toBe("/settings");
  expect([await status(id), await db.session.findMany({ where: { userId: id }, select: { id: true } })]).toEqual([
    "pending_deletion",
    [{ id: id + "-here" }],
  ]);
  const pendingDeletion = await rows.identity(id + "-here", id);
  expect(pendingDeletion).toMatchObject({ userId: id, purgeAfter: expect.any(Date) });
  // Staff see that it is going, and what the server would refuse isn't offered.
  expect(await open(id)).toMatchObject({ state: "leaving", standing: { hold: { reason: "scam" } } });
  expect((await press(id, lift(before.holds[0]!.id))).status).toBe(409);

  expect(await run(settings.keep!, { pendingDeletion })).toBe("/settings?kept");
  expect(await status(id)).toBe("active");
  expect(await rows.identity(id + "-here", id)).toEqual(held);
  expect(await kept(id)).toEqual(before);
});

it("takes only what the three cards send", async () => {
  const id = await person();
  for (const body of [
    {},
    { do: "ban" },
    strike({ reason: "fraud" }),
    strike({ reason: "nope" }),
    strike({ step: "eight" }),
    strike({ note: 1 }),
    strike({ note: "a\0b" }),
    strike({ note: "x".repeat(301) }),
    strike({ more: 1 }),
    strike({ days: 7 }),
    hold({ days: 2 }),
    hold({ days: "7" }),
    hold({ reason: "toString" }),
    hold({ step: "seven" }),
    lift("any", { why: " " }),
    lift("any", { why: "x".repeat(501) }),
    lift("not an id"),
    lift([]),
    lift(["any", "not an id"]),
    lift("any", { holds: "any" }),
    lift("any", { holds: [1] }),
    lift(Array(21).fill("any")),
    lift("any", { reason: "scam" }),
  ])
    expect((await press(id, body)).status, JSON.stringify(body)).toBe(400);
  expect((await press(id, strike(), { key: "again" })).status).toBe(400);
  expect((await press(id, strike(), { from: "https://elsewhere.test" })).status).toBe(403);
  expect(await kept(id)).toEqual(nothing);
});

it("is one strike or one suspension however often the same press is sent, and never another one", async () => {
  for (const body of [strike({ note: "Once." }), hold()]) {
    const id = await person(),
      key = crypto.randomUUID();
    const answers = await Promise.all([press(id, body, { key }), press(id, body, { key }), press(id, body, { key })]);
    expect(answers.map(({ status }) => status)).toEqual([200, 200, 200]);
    expect(new Set(answers.map(({ said }) => said.until)).size).toBe(1);
    const once = await kept(id);
    expect([once.strikes.length + once.holds.length, once.told.length, once.lines.length]).toEqual([1, 1, 1]);
    expect((await press(id, { ...body, reason: "other" }, { key })).status).toBe(409);
    expect((await press(await person(), body, { key })).status).toBe(409);
    expect(await kept(id)).toEqual(once);
  }
});

it("lets one of two people pressing at once in, and tells the other it changed", async () => {
  const id = await person();
  const both = await Promise.all([press(id, strike()), press(id, strike({ reason: "other" }))]);
  expect(both.map(({ status }) => status).sort()).toEqual([200, 409]);
  const other = await person(),
    holds = await Promise.all([press(other, hold()), press(other, hold({ days: 30 }))]);
  expect(holds.map(({ status }) => status).sort()).toEqual([200, 409]);
  expect([(await kept(id)).lines.length, (await kept(other)).holds.length, (await kept(other)).lines.length]).toEqual([
    1, 1, 1,
  ]);
});

it("never leaves an account both on staff and suspended when both are pressed at once", async () => {
  for (let round = 0; round < 6; round++) {
    const id = await person();
    // What adding someone to staff does: the same lock first, then its own check.
    const add = db.$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${id} FOR UPDATE`;
      if (await tx.accountHold.count({ where: { userId: id, liftedAt: null } })) return false;
      await tx.staffMember.create({ data: { userId: id, job: "help", addedAt: new Date(), addedById: "owner" } });
      return true;
    });
    const [added, held] = await Promise.all([add, press(id, hold())]);
    expect(held.status).toBe(added ? 409 : 200);
  }
  // Held open on purpose: the press waits for the one that has the lock, then sees what it did.
  const id = await person(),
    { promise: free, resolve } = Promise.withResolvers<void>(),
    { promise: locked, resolve: has } = Promise.withResolvers<void>();
  const add = db.$transaction(
    async tx => {
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${id} FOR UPDATE`;
      has();
      await free;
      await tx.staffMember.create({ data: { userId: id, job: "help", addedAt: new Date(), addedById: "owner" } });
    },
    { timeout: 20_000 },
  );
  await locked;
  const pressed = press(id, hold());
  expect(await Promise.race([pressed.then(() => "answered"), Bun.sleep(300).then(() => "waiting")])).toBe("waiting");
  resolve();
  await add;
  expect([(await pressed).status, await kept(id)]).toEqual([409, nothing]);
}, 30_000);

/** Waits until something in this database waits for a lock. */
async function someoneWaits() {
  for (const end = Date.now() + 5000; ;) {
    const [row] = await db.$queryRaw<
      { n: number }[]
    >`SELECT count(*)::int AS n FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'`;
    if (row!.n) return;
    if (Date.now() > end) throw new Error("nothing waits");
    await Bun.sleep(10);
  }
}

it("takes turns with a press of the person's own, whose receipt already holds their account", async () => {
  const id = await person(),
    go = Promise.withResolvers<void>(),
    ready = Promise.withResolvers<void>();
  // What a player's press does: its receipt first, which holds their row a little, and then the row itself.
  const own = db.$transaction(
    async tx => {
      await tx.$executeRaw`INSERT INTO "CommandReceipt" ("userId", id, kind, fingerprint, "madeAt") VALUES (${id}, ${crypto.randomUUID()}, 'review', ${"a".repeat(64)}, now())`;
      ready.resolve();
      await go.promise;
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${id} FOR NO KEY UPDATE`;
    },
    { timeout: 20_000 },
  );
  await ready.promise;
  const by = await working("lead"),
    press = {
      ...pressBy(staffer),
      still: async (tx: Parameters<typeof stillOnStaff>[0]) => {
        const still = await stillOnStaff(tx, by, id);
        // The person's own press now waits for this one, which must not wait for it.
        go.resolve();
        await someoneWaits();
        return still;
      },
    };
  expect(
    await standing(db).hold(id, press, { id: crypto.randomUUID(), reason: "scam", days: 7, note: null }),
  ).toMatchObject({ until: expect.any(Date) });
  await own;
}, 30_000);

it("lets two people on staff press on each other at once, and refuses both", async () => {
  const other = await person(),
    one = await working("lead"),
    two = await atWork(db, other, "checker");
  for (let round = 0; round < 6; round++) {
    let arrived = 0;
    const on = (by: typeof one, about: string) =>
      standing(db).hold(
        about,
        {
          ...pressBy(by.userId),
          still: async tx => {
            arrived++;
            while (arrived < 2) await Bun.sleep(5);
            return stillOnStaff(tx, by, about);
          },
        },
        { id: crypto.randomUUID(), reason: "scam", days: 7, note: null },
      );
    expect(await Promise.all([on(one, other), on(two, staffer)])).toEqual(["staff", "staff"]);
  }
  expect([await kept(other), (await kept(staffer)).holds]).toEqual([nothing, []]);
}, 30_000);

it("changes nothing when its line cannot be written", async () => {
  const id = await person(),
    held = await person(),
    { said } = await press(held, hold()),
    before = await kept(held);
  await db.$executeRaw`ALTER TABLE "StaffRecord" ADD CONSTRAINT no_more CHECK (false) NOT VALID`;
  try {
    for (const body of [strike(), hold()]) await expect(press(id, body)).rejects.toThrow();
    await expect(press(held, lift(said.standing.hold!.id))).rejects.toThrow();
  } finally {
    await db.$executeRaw`ALTER TABLE "StaffRecord" DROP CONSTRAINT no_more`;
  }
  expect([await kept(id), await kept(held)]).toEqual([nothing, before]);
});

it("stops at 60 in an hour, before it changes anything", async () => {
  const id = await person();
  await db.rateLimit.create({
    data: { id: "limit", key: "api:staff:standing:" + staffer, count: 60, lastRequest: BigInt(Date.now()) },
  });
  expect((await press(id, strike())).status).toBe(429);
  expect(await kept(id)).toEqual(nothing);
});

it("blots a phone number, an email address and a birthday out of the note, the line and the answer", async () => {
  const id = await person(),
    note = "Rang from (312) 555-0142, wrote from dana@example.test, born 3 February 2001.";
  const { raw } = await press(id, strike({ note })),
    { strikes, lines } = await kept(id);
  expect(strikes[0]!.note).toBe("Rang from •••, wrote from •••, born •••.");
  const seen = raw + JSON.stringify(lines) + JSON.stringify(await open(id));
  for (const hidden of ["555-0142", "dana@", "2001", "+1312555"]) expect(seen, hidden).not.toContain(hidden);
});

it("shows strikes and suspensions on the account page, and who may do what about them", async () => {
  const id = await person();
  expect(await open(id)).toMatchObject({
    standing: { next: "warning", onStaff: false, strikes: [], holds: [], hold: null },
    strikes: true,
    lifts: true,
  });
  await press(id, strike({ note: "Asked for a password." }));
  const { said } = await press(id, strike({ step: "seven" })),
    view = await open(id, "help");
  expect(view).toMatchObject({
    state: "paused",
    strikes: false,
    lifts: false,
    standing: { ...said.standing, bans: null },
  });
  expect(view.standing.strikes.map(({ reason, note, state }) => [reason, note, state])).toEqual([
    ["scam", null, "counts"],
    ["scam", "Asked for a password.", "counts"],
  ]);
  expect(await open(id, "checker")).toMatchObject({ strikes: true, lifts: false });
});
