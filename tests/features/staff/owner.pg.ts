import { afterAll, beforeAll, beforeEach, expect, it, setDefaultTimeout } from "bun:test";
import { rolesOf, type StaffJob } from "../../../src/features/staff/jobs.ts";
import type { DeskView } from "../../../src/features/staff/rooms/desk.browser.ts";
import type { InvitesView } from "../../../src/features/staff/rooms/invites.browser.ts";
import type { OwnerView } from "../../../src/features/staff/rooms/owner.browser.ts";
import { createOffDecisions } from "../../../src/lib/server/ai-decisions.ts";
import { createOffWriter } from "../../../src/lib/server/ai-writer.ts";
import { chicagoStartOf } from "../../../src/lib/chicago-day.ts";
import { chicagoDayOf } from "../../../src/lib/clock.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { createSinkMailer } from "../../../src/lib/server/mail.ts";
import { createFakeTexter } from "../../../src/lib/server/text.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { atWork } from "../../support/press.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

// The Owner room and what the Desk tells the Owner (staff spec, section 7.3 and decisions 5 and 19), and away mode.
setDefaultTimeout(60_000);
const origin = "https://example.test",
  jobs = ["owner", "lead", "checker", "help"] as const,
  HOUR = 3_600_000;
type Job = (typeof jobs)[number];
let inviteOnly = false;
const texter = createFakeTexter(),
  mailer = createSinkMailer();
let database: TestDatabase, db: TestDatabase["prisma"];
const uses = { twilio: true, resend: false, github: true, sentry: true, posthog: false, didit: false, coinflow: false };

async function visit(job: Job, address: string, body?: object) {
  const userId = "job-" + job,
    url = new URL(origin),
    root = {
      inviteOnly,
      texter,
      mailer,
      auth: { baseURL: origin, production: false },
      uses,
      keys: "never shown",
      ai: {
        decisions: createOffDecisions(),
        writer: { ...createOffWriter(), name: "vendor", most: () => 0, key: "never shown" },
      },
      pictures: { name: "off" },
      links: { name: "local" },
      looker: { name: "vendor", key: "never shown" },
      translator: { name: "vendor", key: "never shown" },
      files: new MemoryFileStore(),
      play: {},
    };
  const request = new Request(
    url,
    body && {
      method: "PUT",
      body: JSON.stringify(body),
      headers: { origin, "content-type": "application/json", "idempotency-key": crypto.randomUUID() },
    },
  );
  const event = {
    request,
    url,
    params: {},
    locals: {
      root,
      viewer: { userId },
      staff: { userId, sessionId: userId + "-staff", job, ticks: [], firstWeek: false, solo: false },
    },
  };
  const route = await import(`../../../src/routes${address}/+${body ? "server" : "page.server"}.ts`);
  return databasePerRequest(
    () => db,
    () => {},
  )({ event: {} as never, resolve: async () => (body ? route.PUT(event) : Response.json(await route.load(event))) });
}
const room = async () => ((await (await visit("owner", "/staff/owner")).json()) as { view: OwnerView }).view;
const desk = async (job: Job = "owner") =>
  ((await (await visit(job, "/staff/desk")).json()) as { desk: DeskView }).desk;
const away = (body: object, job: Job = "owner") => visit(job, "/api/staff/owner/away", body);
const day = (ahead: number) => chicagoDayOf(Date.now() + ahead * 24 * HOUR);
const line = (actor: Job, action: string, at: number) => ({
  at: new Date(at),
  actor: "person" as const,
  actorId: "job-" + actor,
  job: actor as StaffJob,
  action,
  room: "find",
});
const lines = () => db.staffRecord.findMany({ where: { action: "owner.away" }, orderBy: { at: "asc" } });

beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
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
beforeEach(async () => {
  await db.$executeRaw`ALTER TABLE "StaffRecord" DISABLE TRIGGER USER`;
  await db.$executeRaw`TRUNCATE "StaffRecord", "StaffAsk", "StaffAway", "StaffCodeApp", "RateLimit", "Invite" CASCADE`;
  await db.$executeRaw`ALTER TABLE "StaffRecord" ENABLE TRIGGER USER`;
  for (const job of jobs) await atWork(db, "job-" + job, job);
});

it("shows the Owner what waits for them alone, and counts the same on the Desk", async () => {
  expect(await room()).toMatchObject({ asks: [], lost: [], looks: [], away: null });
  expect((await desk()).rows.map(({ id }) => id)).not.toContain("owner");
  const lost = (userId: string) => ({
    userId,
    sealed: new Uint8Array(36),
    iv: new Uint8Array(12),
    madeAt: new Date(),
    confirmedAt: new Date(),
    lostAskedAt: new Date(),
  });
  await db.staffCodeApp.createMany({ data: [lost("job-lead"), lost("job-help")] });
  await db.staffAsk.create({
    data: {
      kind: "ai_limit",
      why: "It ran out.",
      payload: { cents: 900, was: 0 },
      askedById: "job-lead",
      askedAt: new Date(),
    },
  });
  const view = await room(),
    count = async (id: string) => (await desk()).rows.find(row => row.id === id)?.n ?? 0;
  expect(view.asks).toMatchObject([{ kind: "ai_limit", by: "lead", cents: 900, seat: "second", mine: false }]);
  // A Lead can reset the code app of Help, so only the Lead's own is the Owner's.
  expect(view.lost).toEqual([{ id: "job-lead", name: "lead" }]);
  expect([await count("owner"), await count("lostPhones")]).toEqual([2, 1]);
  expect((await desk("lead")).rows.map(({ id }) => id)).not.toContain("owner");
  // With no Lead at work, everyone's is.
  await db.staffMember.update({ where: { userId: "job-lead" }, data: { pausedAt: new Date() } });
  expect((await room()).lost.map(({ name }) => name)).toEqual(["help", "lead"]);
  expect([await count("owner"), await count("lostPhones")]).toEqual([3, 0]);
});

it("shows the Owner an ask nobody else can answer, and leaves one a Lead could answer to Safety", async () => {
  const ask = (askedById: string, first?: string[]) =>
    db.staffAsk.create({
      data: {
        kind: "ban",
        subjectKind: "account",
        subjectId: "member",
        why: "Scams.",
        payload: { reason: "scam", ...(first && { first }) },
        askedById,
        askedAt: new Date(),
      },
    });
  await db.user.upsert({
    where: { id: "member" },
    create: { id: "member", name: "Mossy", email: "member@example.test" },
    update: {},
  });
  // The Lead can say yes to the Checker's ask, so it isn't the Owner's alone.
  await ask("job-checker");
  expect((await room()).asks).toEqual([]);
  expect((await desk()).rows).toMatchObject([{ id: "asks", n: 1 }]);
  await db.staffAsk.deleteMany();
  await ask("job-lead");
  expect((await room()).asks).toMatchObject([
    { kind: "ban", by: "lead", about: { id: "member", name: "Mossy" }, seat: "second" },
  ]);
  // The Lead made the first call here, so once more nobody else can.
  await db.staffAsk.deleteMany();
  await ask("job-checker", ["job-lead"]);
  expect((await room()).asks).toMatchObject([{ kind: "ban", by: "checker" }]);
});

it("lists who works here, and each service as set up or not, with no key", async () => {
  const view = await room(),
    use = Object.fromEntries(view.services.map(({ name, use }) => [name, use]));
  expect(view.people.map(({ name, job }) => [name, job])).toEqual([
    ["checker", "checker"],
    ["help", "help"],
    ["lead", "lead"],
  ]);
  expect(use).toMatchObject({
    cloudflare: "own",
    neon: "own",
    twilio: "own",
    resend: "notUsed",
    github: "free",
    sentry: "free",
    posthog: "notUsed",
    didit: "notUsed",
    decisions: "notUsed",
    writer: "own",
    openai: "own",
    anthropic: "counted",
    links: "notUsed",
  });
  expect(JSON.stringify(view)).not.toContain("never shown");
});

it("counts looks at personal details in the last hour, and tells the Desk at 30", async () => {
  const now = Date.now(),
    looks = (job: Job, n: number, ago: number) =>
      Array.from({ length: n }, (_, i) => line(job, "account.details", now - ago - i));
  await db.staffRecord.createMany({
    data: [
      ...looks("help", 29, 60_000),
      ...looks("help", 40, HOUR + 60_000),
      ...looks("checker", 1, 60_000),
      line("help", "account.open", now - 1000),
    ],
  });
  expect((await room()).looks).toEqual([
    { id: "job-help", name: "help", n: 29 },
    { id: "job-checker", name: "checker", n: 1 },
  ]);
  expect((await desk()).watch!.looks).toEqual([]);
  await db.staffRecord.create({ data: line("help", "account.details", now - 1000) });
  expect((await desk()).watch!.looks).toEqual([{ id: "job-help", name: "help", n: 30 }]);
});

it("tells only the Owner about the last day's sign-ins and lock-outs", async () => {
  const now = Date.now(),
    at = (ago: number) => new Date(now - ago).toISOString();
  await db.staffRecord.createMany({
    data: [
      line("lead", "sign_in", now - HOUR),
      line("lead", "sign_in", now - 5 * HOUR),
      line("help", "sign_in", now - 25 * HOUR),
      line("checker", "sign_in.wrong_code", now - HOUR),
      line("checker", "sign_in.locked", now - 2 * HOUR),
    ],
  });
  expect((await desk()).watch).toEqual({
    shut: null,
    stopped: [],
    signIns: [{ name: "lead", at: [at(HOUR), at(5 * HOUR)] }],
    locked: [{ name: "checker", at: at(2 * HOUR) }],
    looks: [],
  });
  for (const job of ["lead", "checker", "help"] as const) expect((await desk(job)).watch, job).toBeNull();
});

it("tells only the Owner that an account waits over a day to be deleted, for what could be harm to a child", async () => {
  const id = "leaves-late",
    late = 14 * 24 * HOUR,
    at = (ago: number) => new Date(Date.now() - ago),
    stopped = async () => (await desk()).watch!.stopped;
  await db.user.create({ data: { id, name: "Somebody", email: id + "@example.test", status: "pending_deletion" } });
  const asked = await db.deletionRequest.create({
    data: { userId: id, requestedAt: at(late + 23 * HOUR), purgeAfter: at(23 * HOUR) },
  });
  const change = (data: { requestedAt?: Date; purgeAfter?: Date; cancelledAt?: Date; purgedAt?: Date | null }) =>
    db.deletionRequest.update({ where: { id: asked.id }, data });
  const look = { kind: "talk", thingId: "a-late-talk", personId: id, state: "waiting", dueAt: at(0), at: at(0) };
  await db.aiLook.create({ data: { ...look, scores: { harm: [{ words: "print" }] } } });
  expect(await stopped()).toEqual([]);
  await change({ requestedAt: at(late + 25 * HOUR), purgeAfter: at(25 * HOUR) });
  expect([await stopped(), (await desk("lead")).watch]).toEqual([["purge"], null]);
  // Not once it is gone, or its writer stays, nor for a look that found nothing of the kind.
  await change({ purgedAt: at(0) });
  expect(await stopped()).toEqual([]);
  await change({ purgedAt: null, cancelledAt: at(0) });
  expect(await stopped()).toEqual([]);
  await db.deletionRequest.create({
    data: { userId: id, requestedAt: at(late + 25 * HOUR), purgeAfter: at(25 * HOUR) },
  });
  expect(await stopped()).toEqual(["purge"]);
  await db.aiLook.update({
    where: { kind_thingId: { kind: look.kind, thingId: look.thingId } },
    data: { scores: { got: "answers", answers: {} } },
  });
  expect(await stopped()).toEqual([]);
});

it("says who covers while the Owner is away, and takes it back", async () => {
  const body = { do: "away", from: day(0), until: day(7), cover: "job-lead" };
  for (const wrong of [
    {},
    { do: "away" },
    { ...body, until: day(0) },
    { ...body, from: "2026-02-30" },
    { ...body, from: day(-9), until: day(-2) },
    { ...body, cover: 1 },
    { ...body, more: 1 },
    { do: "back", until: day(7) },
  ])
    expect((await away(wrong)).status, JSON.stringify(wrong)).toBe(400);
  expect((await away(body, "lead")).status).toBe(404);
  const no = await away({ ...body, cover: "job-checker" });
  expect([no.status, await no.json()]).toEqual([
    409,
    { says: "They aren't a Lead at work any more. Pick someone else." },
  ]);
  expect([await db.staffAway.count(), await lines()]).toEqual([0, []]);

  // Sent twice at once, it is one press.
  expect((await Promise.all([away(body), away(body)])).map(({ status }) => status)).toEqual([200, 200]);
  const until = chicagoStartOf(day(7))!.toISOString(),
    seen = { owner: "owner", until, cover: "lead" };
  expect((await room()).away).toEqual({
    from: chicagoStartOf(day(0))!.toISOString(),
    until,
    cover: { id: "job-lead", name: "lead" },
  });
  expect([(await desk()).away, (await desk("lead")).away, (await desk("help")).away]).toEqual([
    { who: "own", ...seen },
    { who: "cover", ...seen },
    { who: "other", ...seen },
  ]);
  // Someone who can't cover any more is no answer to who does.
  await db.staffMember.update({ where: { userId: "job-lead" }, data: { endedAt: new Date() } });
  expect([(await desk()).away, (await desk("help")).away]).toEqual([{ who: "own", ...seen, cover: null }, null]);

  expect([(await away({ do: "back" })).status, (await away({ do: "back" })).status]).toEqual([200, 200]);
  expect([(await room()).away, (await desk("help")).away]).toEqual([null, null]);
  expect(await lines()).toMatchObject([
    { actorId: "job-owner", room: "owner", detail: { on: true } },
    { actorId: "job-owner", room: "owner", detail: { on: false } },
  ]);
});

it("shows a time away that is still to come only in the Owner's room, and one that is over nowhere", async () => {
  const set = await away({ do: "away", from: day(3), until: day(5), cover: "job-lead" }),
    seen = await room();
  // Saved, and not on yet: the room is told both days, so it can say when it starts.
  expect([set.status, await set.json()]).toEqual([200, { on: false }]);
  expect(seen.away).toMatchObject({
    from: chicagoStartOf(day(3))!.toISOString(),
    until: chicagoStartOf(day(5))!.toISOString(),
  });
  expect([Date.parse(seen.away!.from) > seen.now, (await desk()).away, (await desk("lead")).away]).toEqual([
    true,
    null,
    null,
  ]);
  await away({ do: "back" });
  expect((await room()).away).toBeNull();
  expect(await (await away({ do: "away", from: day(0), until: day(5), cover: "job-lead" })).json()).toEqual({
    on: true,
  });
  await db.staffAway.updateMany({
    data: { fromAt: new Date(Date.now() - 9 * HOUR), until: new Date(Date.now() - HOUR) },
  });
  expect([(await room()).away, (await desk()).away]).toEqual([null, null]);
});

const invite = (body: object, job: Job = "owner") => visit(job, "/api/staff/owner/invites", body);
type Answer = InvitesView & { told: boolean };

it("makes invite links, shows how many joined with each, and turns one off for good", async () => {
  const {
    links: [link],
    told,
  } = (await (await invite({ do: "make", places: 5 })).json()) as Answer;
  expect(link).toMatchObject({ places: 5, used: 0, off: false });
  expect(link!.link).toBe(`${origin}/i/${link!.token}`);
  expect(told).toBe(true);
  await db.invite.updateMany({ data: { used: 2 } });
  expect((await room()).invites).toMatchObject({ only: false, n: 0, links: [{ token: link!.token, used: 2 }] });
  expect(await (await invite({ do: "end", token: link!.token })).json()).toMatchObject({ links: [{ off: true }] });
  // Off is off: a second press changes nothing and says so.
  expect((await invite({ do: "end", token: link!.token })).status).toBe(409);
  const kept = await db.staffRecord.findMany({ where: { action: "owner.invite" }, orderBy: { at: "asc" } });
  expect(kept.map(({ detail }) => detail)).toEqual([
    { on: true, places: 5 },
    { on: false, places: 5 },
  ]);
  // Whoever has the link can join, so the record never says it.
  expect(JSON.stringify(kept)).not.toContain(link!.token);
});

it.each([
  {},
  { do: "make" },
  { do: "make", places: 7 },
  { do: "make", places: 5, token: "x" },
  { do: "end", token: "short" },
  { do: "let_in" },
  { do: "let_in", id: 4 },
  { do: "ban", id: "a" },
])("refuses %j", async body => {
  expect((await invite(body)).status).toBe(400);
  expect([await db.invite.count(), await db.staffRecord.count({ where: { room: "owner" } })]).toEqual([0, 0]);
});

it("shows who waits, first come first, lets one in and tells them, and only the Owner may", async () => {
  const at = (hours: number) => new Date(Date.now() - hours * HOUR);
  await db.user.create({
    data: {
      id: "wait-1",
      name: "Fern",
      email: "fern@example.test",
      emailVerified: true,
      waitingSince: at(5),
      makerPage: { create: { handle: "fern", name: "Fern", listed: false } },
    },
  });
  await db.user.create({
    data: {
      id: "wait-2",
      name: "",
      email: "wait-2@phone.invalid",
      phoneNumber: "+13125550142",
      phoneNumberVerified: true,
      waitingSince: at(9),
    },
  });
  // Someone who is leaving waits for nothing.
  await db.user.create({
    data: { id: "wait-3", name: "Gone", email: "gone@example.test", status: "pending_deletion", waitingSince: at(12) },
  });
  try {
    inviteOnly = true;
    expect((await room()).invites).toMatchObject({
      only: true,
      n: 2,
      waiting: [{ id: "wait-2" }, { id: "wait-1", name: "Fern", handle: "fern" }],
    });
    const count = async () => (await desk()).rows.find(({ id }) => id === "owner")?.n ?? 0;
    expect(await count()).toBe(2);
    expect((await invite({ do: "let_in", id: "wait-1" }, "lead")).status).toBe(404);
    expect(await (await invite({ do: "let_in", id: "wait-1" })).json()).toMatchObject({
      told: true,
      n: 1,
      waiting: [{ id: "wait-2" }],
    });
    // Their page opens for others from then on.
    expect(await db.makerPage.findUniqueOrThrow({ where: { userId: "wait-1" } })).toMatchObject({ listed: true });
    expect((await db.user.findUniqueOrThrow({ where: { id: "wait-1" } })).waitingSince).toBeNull();
    expect(await db.staffRecord.findMany({ where: { action: "owner.let_in" } })).toMatchObject([
      { subjectKind: "account", subjectId: "wait-1", actorId: "job-owner" },
    ]);
    expect(await count()).toBe(1);
    // Once in, a second press finds nobody, and neither does one for someone who is leaving.
    expect((await invite({ do: "let_in", id: "wait-1" })).status).toBe(409);
    expect((await invite({ do: "let_in", id: "wait-3" })).status).toBe(409);
    // With the switch off nobody has to wait, so the Desk doesn't ask for it.
    inviteOnly = false;
    expect(await count()).toBe(0);
  } finally {
    inviteOnly = false;
    await db.makerPage.deleteMany({ where: { userId: "wait-1" } });
    await db.user.deleteMany({ where: { id: { startsWith: "wait-" } } });
  }
});
