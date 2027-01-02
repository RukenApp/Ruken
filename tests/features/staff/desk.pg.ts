import { afterAll, beforeAll, expect, it, setDefaultTimeout } from "bun:test";
import { GAMES, HELP_MESSAGES, MAKERS, REVIEWS, TALKS, seed } from "../../../scripts/seed-preview.ts";
import { shutOut } from "../../../src/features/looks/looks.ts";
import { appendRecord, chicagoDay, restLooks } from "../../../src/features/record/record.ts";
import { ACHIEVEMENT_DRAFT, EXTRA_DRAFTS } from "../../../scripts/seed-store.ts";
import { rolesOf, type StaffJob, type Tick } from "../../../src/features/staff/jobs.ts";
import { waitingCounts } from "../../../src/features/staff/repository.ts";
import type { LooksWaiting } from "../../../src/features/staff/rooms/appeals.browser.ts";
import type { DeskView } from "../../../src/features/staff/rooms/desk.browser.ts";
import type { RoomCounts } from "../../../src/features/staff/rooms/waiting.browser.ts";
import { lookAtCases } from "../../../src/features/staff/staff.ts";
import { createFakeDecisions, type Decisions } from "../../../src/lib/server/ai-decisions.ts";
import { createOffWriter, SEEDED_QUESTIONS, type Writer, type Written } from "../../../src/lib/server/ai-writer.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import type { Looker } from "../../../src/lib/server/looker.ts";
import { betweenReads } from "../../support/between-reads.ts";
import type { PrismaClient } from "../../support/generated/prisma/client.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { atWork } from "../../support/press.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

// The Desk (staff spec, sections 6.4 and 7.1): what waits in the rooms somebody may open, and one question to the staff AI.
setDefaultTimeout(60_000);
const origin = "https://example.test",
  jobs = ["owner", "lead", "checker", "help", "money", "read_only"] as const;
const DAY = 86_400_000,
  ago = (days: number) => new Date(Date.now() - days * DAY);
let database: TestDatabase, db: TestDatabase["prisma"];

type Asked = Parameters<Writer["write"]>[0];
/** A writer that keeps what it was asked. */
function writer(answer: Written = { words: "A few are open.", looked: ["reports"], costMicros: 1200 }) {
  const asked: Asked[] = [];
  return {
    asked,
    port: {
      name: "vendor",
      most: () => 2_000,
      write: async ask => {
        asked.push(ask);
        return answer;
      },
    } satisfies Writer as Writer,
  };
}
async function visit(
  job: StaffJob,
  address: string,
  {
    port = createOffWriter(),
    ticks = [],
    body,
    method = "POST",
    userId = "job-" + job,
    firstWeek = false,
    client = db,
    looker = { name: "off" },
    params = {},
  }: {
    params?: object;
    client?: typeof db;
    looker?: { name: string };
    port?: Writer;
    ticks?: Tick[];
    body?: object;
    method?: "POST" | "PUT";
    userId?: string;
    firstWeek?: boolean;
  } = {},
) {
  const url = new URL(origin),
    root = {
      auth: { production: false },
      ai: { decisions: createFakeDecisions(), writer: port },
      pictures: { name: "off" },
      looker,
      translator: { name: "off" },
      looks: { postLockSince: null },
      files: new MemoryFileStore(),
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
      staff: { userId, sessionId: userId + "-staff", job, ticks, firstWeek, solo: false },
    },
  };
  const route = await import(`../../../src/routes${address}/+${body ? "server" : "page.server"}.ts`);
  return databasePerRequest(
    () => client,
    () => {},
  )({
    event: {} as never,
    resolve: async () => (body ? route[method](event) : Response.json(await route.load(event))),
  });
}
const desk = async (job: StaffJob, more = {}) =>
  ((await (await visit(job, "/staff/desk", more)).json()) as { desk: DeskView }).desk;
/** What the list of rooms has beside each room, as a press reads it again. */
const waiting = async (job: StaffJob, { client = db }: { client?: typeof db } = {}) => {
  const root = {
      auth: { production: false },
      ai: { decisions: createFakeDecisions(), writer: createOffWriter() },
      pictures: { name: "off" },
      looker: { name: "off" },
      translator: { name: "off" },
      looks: { postLockSince: null },
      files: new MemoryFileStore(),
      play: {},
    },
    userId = "job-" + job;
  const event = {
    request: new Request(origin),
    url: new URL(origin),
    params: {},
    locals: {
      root,
      viewer: { userId },
      staff: { userId, sessionId: userId + "-staff", job, ticks: [], firstWeek: false, solo: false },
    },
  };
  const { GET } = await import("../../../src/routes/api/staff/rooms/+server.ts");
  const answer = await databasePerRequest(
    () => client,
    () => {},
  )({ event: {} as never, resolve: async () => GET(event as never) });
  expect([answer.status, answer.headers.get("cache-control")]).toEqual([200, expect.stringContaining("no-store")]);
  return (await answer.json()) as RoomCounts;
};
const row = async (id: DeskView["rows"][number]["id"], job: StaffJob = "owner") =>
  (await desk(job)).rows.find(one => one.id === id);
const ask = (job: StaffJob, question: unknown, more = {}) =>
  visit(job, "/api/staff/ai/ask", { body: { question }, ...more });
const kept = () =>
  db.aiCall.findMany({ where: { port: "writer", askedById: { startsWith: "job-" } }, orderBy: { at: "desc" } });
const lines = () =>
  db.staffRecord.findMany({ where: { action: "ai.ask", actorId: { startsWith: "job-" } }, orderBy: { at: "desc" } });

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

it("opens when somebody on staff loses their account while it loads", async () => {
  const id = "gone-staff",
    before = await desk("lead");
  await db.user.create({ data: { id, name: "Gone", email: id + "@example.test" } });
  await atWork(db, id, "checker");
  const goes = () =>
    db.$transaction([
      db.staffSession.deleteMany({ where: { userId: id } }),
      db.staffTick.deleteMany({ where: { userId: id } }),
      db.staffMember.deleteMany({ where: { userId: id } }),
      db.user.delete({ where: { id } }),
    ]);
  // Waiting now asks who is at work, to know which asks this person can answer. This reads the accounts of those it found.
  const team = /SELECT "public"\."User"\."id" FROM "public"\."User" WHERE "public"\."User"\."id" IN \(\$/;
  const after = await betweenReads(database.url, team, goes, client => desk("lead", { client }));
  expect(await db.user.count({ where: { id } })).toBe(0);
  expect(after.rows).toEqual(before.rows);
});

it("counts each thing once, as its own room lists it, from the longest wait", async () => {
  const report = (userId: string, days: number) => ({
    userId,
    reason: "other" as const,
    madeAt: ago(days),
    changedAt: ago(days),
  });
  const [first, second] = ["job-help", "job-money"] as const,
    message = HELP_MESSAGES.find(({ fromMaker }) => fromMaker)!.id;
  await db.gameReport.createMany({
    data: [first, second].map(userId => ({ ...report(userId, 40), gameId: GAMES[0].id })),
  });
  await db.pageReport.create({ data: { ...report(first, 30), pageUserId: MAKERS[1].id } });
  // Stars alone, a post that is hidden already, and one whose only reporter is leaving.
  await db.reviewReport.createMany({
    data: [
      { ...report(first, 20), reviewId: REVIEWS[1].id },
      { ...report(first, 50), reviewId: REVIEWS[4].id },
    ],
  });
  await db.user.create({ data: { id: "gone", name: "Gone", email: "gone@example.test", status: "pending_deletion" } });
  await db.talkReport.createMany({
    data: [
      { ...report(first, 10), talkId: TALKS[2].id },
      { ...report("gone", 60), talkId: TALKS[3].id },
    ],
  });
  await db.helpReport.create({ data: { ...report(second, 5), messageId: message } });
  await db.mediaCheck.create({
    data: {
      id: "deskpicture0000000000000",
      ownerId: "seed-member-one",
      kind: "photo",
      key: "photos/0123456789abcdef.jpg",
      state: "held",
      at: ago(9),
    },
  });

  for (const [id, address] of [
    ["games", "/staff/games"],
    ["reports", "/staff/reports"],
    ["held", "/staff/held"],
  ] as const) {
    const view = (
      (await (await visit("owner", address)).json()) as {
        view: Record<"waiting" | "listings" | "rows" | "posts", { since: string }[] | undefined>;
      }
    ).view;
    const listed = [...(view.waiting ?? []), ...(view.listings ?? []), ...(view.rows ?? []), ...(view.posts ?? [])];
    expect(listed.length, id).toBeGreaterThan(0);
    expect(await row(id), id).toEqual({
      id,
      href: address,
      n: listed.length,
      since: listed.map(({ since }) => since).sort()[0]!,
    });
  }
  // One more about the same thing is no more to do.
  const before = (await row("reports"))!.n;
  await db.pageReport.create({ data: { ...report(second, 1), pageUserId: MAKERS[1].id } });
  expect((await row("reports"))!.n).toBe(before);
});

it("puts someone who may need help before all else, for whoever may open Held", async () => {
  /** What the staff AI is told waits in Held. */
  const told = async () =>
    (
      (await (
        await databasePerRequest(
          () => db,
          () => {},
        )({ event: {} as never, resolve: async () => Response.json(await waitingCounts()) })
      ).json()) as { held: number }
    ).held;
  const before = await row("held"),
    n = await told();
  await db.aiFlag.create({
    data: {
      id: "deskcare",
      kind: "care",
      thingId: "review/" + REVIEWS[0].id,
      personId: "seed-member-one",
      reason: "self_harm",
      wouldHide: false,
      at: ago(2),
    },
  });
  try {
    for (const job of ["owner", "lead", "checker"] as const)
      expect((await desk(job)).rows[0], job).toMatchObject({ id: "care", href: "/staff/held", n: 1 });
    for (const job of ["help", "money", "read_only"] as const)
      expect(
        (await desk(job)).rows.map(({ id }) => id),
        job,
      ).not.toContain("care");
    // Held's own row counts the rest of the room, and the staff AI hears of it all.
    expect([await row("held"), await told()]).toEqual([before, n + 1]);
  } finally {
    await db.aiFlag.delete({ where: { id: "deskcare" } });
  }
});

it("counts no game whose newest files didn't copy, on the Desk, in To check or for the staff AI", async () => {
  const list = async () =>
    (
      (await (await visit("owner", "/staff/games")).json()) as { view: { waiting: { game: string }[] } }
    ).view.waiting.map(({ game }) => game);
  const facts = async () =>
    (
      await databasePerRequest(
        () => db,
        () => {},
      )({ event: {} as never, resolve: async () => Response.json(await waitingCounts()) })
    ).json();
  const counts = async () => ({
    desk: (await row("games"))?.n ?? 0,
    listed: (await list()).length,
    ai: (await facts()).games as number,
  });
  const before = await counts(),
    slug = (await list())[0]!;
  await db.game.update({ where: { slug }, data: { pullProblem: "Your files need an index.html." } });
  try {
    expect(await counts()).toEqual({ desk: before.desk - 1, listed: before.listed - 1, ai: before.ai - 1 });
    expect(await list()).not.toContain(slug);
  } finally {
    await db.game.update({ where: { slug }, data: { pullProblem: null } });
  }
});

it("counts no game that is decided and waits for its day, on the Desk, in To check or for the staff AI", async () => {
  const facts = async () =>
    (
      await databasePerRequest(
        () => db,
        () => {},
      )({ event: {} as never, resolve: async () => Response.json(await waitingCounts()) })
    ).json();
  const queue = async () =>
    ((await (await visit("owner", "/staff/games")).json()) as { view: { waiting: unknown[]; listings: unknown[] } })
      .view;
  const counts = async () => {
    const { waiting, listings } = await queue();
    return [(await row("games"))!.n, waiting.length + listings.length, (await facts()).games];
  };
  const [n] = await counts(),
    slug = "desk-decided",
    sent = ago(2);
  const { id: gameId } = await db.game.create({
    data: {
      name: "Waves",
      oneLine: "Catch a wave.",
      publicId: "deskdecide",
      slug,
      makerUserId: MAKERS[0].id,
      playsOn: "computer_only",
      repoFullName: "example/waves",
      ageRating: "age_7",
    },
  });
  await db.gamePull.create({
    data: {
      id: slug,
      gameId,
      commitSha: "a".repeat(40),
      fileCount: 1,
      totalBytes: 3,
      connectHosts: [],
      pulledAt: sent,
    },
  });
  const where = { id: gameId };
  await db.game.update({ where, data: { state: "waiting", pendingPullId: slug, pendingSince: sent, changedAt: sent } });
  try {
    expect(await counts()).toEqual([n! + 1, n! + 1, n! + 1]);
    await db.gameReview.create({
      data: {
        gameId,
        pullId: slug,
        staffUserId: "job-checker",
        decision: "accepted",
        decidedAt: ago(1),
        goesOutOn: new Date("2099-01-02T00:00:00Z"),
      },
    });
    expect(await counts()).toEqual([n, n, n]);
    // Its maker changed it after the call, so it waits for a new one.
    await db.game.update({ where, data: { changedAt: new Date() } });
    expect(await counts()).toEqual([n! + 1, n! + 1, n! + 1]);
  } finally {
    await db.game.update({ where, data: { state: "thrown_away", pendingPullId: null, pendingSince: null } });
  }
});

it("counts an extra and an achievement until they are answered, on the Desk, in To check and for the staff AI", async () => {
  const facts = async () =>
    (
      await databasePerRequest(
        () => db,
        () => {},
      )({ event: {} as never, resolve: async () => Response.json(await waitingCounts()) })
    ).json();
  const queue = async () =>
    (
      (await (await visit("owner", "/staff/games")).json()) as {
        view: { waiting: unknown[]; listings: { id: string }[] };
      }
    ).view;
  const counts = async () => {
    const { waiting, listings } = await queue();
    return [(await row("games"))!.n, waiting.length + listings.length, (await facts()).games];
  };
  const { waiting, listings } = await queue(),
    all = waiting.length + listings.length;
  expect(listings.map(({ id }) => id)).toEqual(expect.arrayContaining([EXTRA_DRAFTS[0].id, ACHIEVEMENT_DRAFT.id]));
  expect(await counts()).toEqual([all, all, all]);
  await db.extraDraft.update({ where: { id: EXTRA_DRAFTS[0].id }, data: { state: "sent_back" } });
  expect(await counts()).toEqual([all - 1, all - 1, all - 1]);
  await db.achievementDraft.update({ where: { id: ACHIEVEMENT_DRAFT.id }, data: { state: "sent_back" } });
  expect(await counts()).toEqual([all - 2, all - 2, all - 2]);
  // Nobody checks one of a game that left.
  const where = { id: EXTRA_DRAFTS[0].gameId };
  await db.game.update({ where, data: { state: "taken_down" } });
  try {
    expect((await queue()).listings).toEqual([]);
    expect(await counts()).toEqual([waiting.length, waiting.length, waiting.length]);
  } finally {
    await db.game.update({ where, data: { state: "live" } });
    await db.extraDraft.update({ where: { id: EXTRA_DRAFTS[0].id }, data: { state: "waiting" } });
    await db.achievementDraft.update({ where: { id: ACHIEVEMENT_DRAFT.id }, data: { state: "waiting" } });
  }
});

it("answers as a missing page does, and never with an error, for someone taken off staff while they open it", async () => {
  const userId = "job-checker",
    { id } = EXTRA_DRAFTS[0],
    gone = { status: 404 };
  await db.staffAssignment.deleteMany({ where: { userId } });
  try {
    for (const address of ["/staff/desk", "/staff/games"])
      await expect(visit("checker", address)).rejects.toMatchObject(gone);
    await expect(visit("checker", "/staff/store/[listing=id]", { params: { listing: id } })).rejects.toMatchObject(
      gone,
    );
  } finally {
    await db.staffAssignment.createMany({ data: rolesOf("checker").map(role => ({ userId, role })) });
  }
  expect((await visit("checker", "/staff/store/[listing=id]", { params: { listing: id } })).status).toBe(200);
});

it("shows each job only what waits in rooms it may open", async () => {
  await db.staffAsk.create({
    data: {
      kind: "ban",
      subjectKind: "account",
      subjectId: "seed-member-two",
      why: "Because.",
      payload: { reason: "scam", first: null },
      askedById: "job-checker",
      askedAt: ago(1),
    },
  });
  await db.staffCodeApp.create({
    data: {
      userId: "job-help",
      sealed: new Uint8Array(36),
      iv: new Uint8Array(12),
      madeAt: ago(9),
      confirmedAt: ago(9),
      lostAskedAt: ago(1),
    },
  });
  await db.aiCall.create({
    data: {
      at: ago(7),
      port: "decisions",
      adapter: "fake",
      purpose: "post",
      subjectKind: "review",
      subjectId: REVIEWS[0].id,
      verdict: "no",
      sure: 97,
      answer: "scam",
    },
  });
  const ids = async (job: StaffJob, ticks: Tick[] = []) => (await desk(job, { ticks })).rows.map(({ id }) => id);
  expect(await ids("owner")).toEqual(expect.arrayContaining(["asks", "games", "reports", "held", "lostPhones", "ai"]));
  expect(await ids("lead")).toEqual(expect.arrayContaining(["asks", "games", "reports", "held", "lostPhones", "ai"]));
  const checker = await ids("checker");
  expect(checker).toEqual(expect.arrayContaining(["games", "reports", "held", "ai"]));
  for (const id of ["asks", "lookOver", "lostPhones"]) expect(checker).not.toContain(id);
  for (const job of ["help", "money", "read_only"] as const) expect(await ids(job)).toEqual([]);
});

it("puts beside each room in the list what the Desk counts in it, for whoever may open it", async () => {
  const roomOf: Partial<Record<DeskView["rows"][number]["id"], string>> = {
    care: "held",
    owner: "owner",
    asks: "safety",
    games: "games",
    reports: "reports",
    held: "held",
    appeals: "reports",
    chats: "help",
    lookOver: "people",
    lostPhones: "people",
    ai: "ai",
  };
  const inRooms = async (job: StaffJob) => {
    const sums: Record<string, number> = {};
    for (const { id, n } of (await desk(job)).rows) sums[roomOf[id]!] = (sums[roomOf[id]!] ?? 0) + n;
    return sums;
  };
  // What Money, Set up and Child safety have is no row of these on the Desk, so it is left out here.
  for (const job of jobs) {
    const counted = Object.entries(await waiting(job)).filter(
      ([room]) => !["money", "money_held", "set_up", "child_safety"].includes(room),
    );
    expect(Object.fromEntries(counted), job).toEqual(await inRooms(job));
  }
  const checker = await waiting("checker");
  for (const room of ["games", "reports", "held"] as const) expect(checker[room], room).toBeGreaterThan(0);
  for (const job of ["help", "read_only"] as const) expect(await waiting(job), job).toEqual({});
  // Child safety is the Owner's alone, and says so when nothing waits.
  expect([(await waiting("owner")).child_safety, (await waiting("lead")).child_safety]).toEqual([0, undefined]);
});

it("counts an ask beside Money and Set up for those who can answer it, and not for whoever asked", async () => {
  const jobsHere = ["owner", "lead", "checker", "help", "money", "read_only"] as const;
  const of = async (room: "money" | "set_up") =>
    Object.fromEntries(await Promise.all(jobsHere.map(async job => [job, (await waiting(job))[room] ?? 0] as const)));
  const [money, setUp] = [await of("money"), await of("set_up")];
  const ask = { why: "They asked.", askedById: "job-lead", askedAt: ago(1) };
  await db.staffAsk.createMany({
    data: [
      {
        ...ask,
        id: "listrefund",
        kind: "refund",
        subjectKind: "account",
        subjectId: "seed-member-two",
        payload: { reason: "other", cents: 599 },
      },
      { ...ask, id: "listswitch", kind: "sign_ups" },
    ],
  });
  try {
    expect(await of("money")).toEqual({ ...money, owner: money.owner! + 1, money: money.money! + 1 });
    expect(await of("set_up")).toEqual({ ...setUp, owner: setUp.owner! + 1 });
  } finally {
    await db.staffAsk.deleteMany({ where: { id: { in: ["listrefund", "listswitch"] } } });
  }
});

it("leaves out only the room that can't be counted, and answers nobody who isn't on staff", async () => {
  const broken = new Proxy(db, {
    get: (from, key) =>
      key === "helpReport" || key === "talkReport"
        ? new Proxy({}, { get: () => () => Promise.reject(new Error("no answer")) })
        : (Reflect.get(from, key) as unknown),
  });
  const { reports, ...rest } = await waiting("checker");
  expect(reports).toBeGreaterThan(0);
  // Asks to look again are in Reports too. They alone would say that less waits there than does.
  expect(await waiting("checker", { client: broken })).toEqual(rest);
  const { GET } = await import("../../../src/routes/api/staff/rooms/+server.ts");
  const nobody = {
    request: new Request(origin),
    url: new URL(origin),
    params: {},
    locals: { root: { auth: { production: false } }, viewer: { userId: "job-checker" }, staff: null },
  };
  const asked = async () =>
    databasePerRequest(
      () => db,
      () => {},
    )({ event: {} as never, resolve: async () => GET(nobody as never) });
  await expect(asked()).rejects.toMatchObject({ status: 404 });
});

it("counts an ask to look again for those who can answer it, and one about harm to a child for the Owner alone", async () => {
  const of = async (job: StaffJob) => (await row("appeals", job))?.n ?? 0,
    counts = async () => ({ owner: await of("owner"), lead: await of("lead"), checker: await of("checker") });
  const askAbout = async (reason: "scam" | "child_safety", givenById = "seed-staff-one") => {
    const { id } = await db.accountStrike.create({
      data: { userId: "seed-member-two", reason, givenById, givenAt: ago(2), fadesAt: ago(-100) },
    });
    await db.appeal.create({
      data: {
        userId: "seed-member-two",
        subjectKind: "strike",
        subjectId: id,
        words: "That was not me.",
        firstCallById: givenById,
        askedAt: ago(1),
      },
    });
  };
  const before = await counts();
  await askAbout("scam");
  const { owner, lead, checker } = await counts();
  expect([owner - before.owner, lead - before.lead, checker - before.checker]).toEqual([1, 1, 0]);
  const seen = (await desk("lead")).rows;
  await askAbout("child_safety");
  // Nothing on a Lead's Desk moves.
  expect([await counts(), (await desk("lead")).rows]).toEqual([{ owner: owner + 1, lead, checker }, seen]);
  const waits = async (job: StaffJob) =>
      ((await (await visit(job, "/staff/reports")).json()) as { again: LooksWaiting }).again,
    first = await waits("lead");
  // The Lead made this call, so it waits for the Owner alone, and the rooms that count it say so.
  await askAbout("scam", "job-lead");
  expect(await waits("lead")).toEqual({ n: first.n + 1, others: first.others + 1 });
  expect(await counts()).toEqual({ owner: owner + 2, lead, checker });
  // A page of the list is 50, and what they can answer counts behind any number of their own.
  const own = Array.from({ length: 50 }, (_, i) => ({
    id: "own-call-" + i,
    userId: "seed-member-two",
    givenAt: ago(9),
  }));
  await db.accountStrike.createMany({
    data: own.map(one => ({ ...one, reason: "scam" as const, givenById: "job-lead", fadesAt: ago(-100) })),
  });
  await db.appeal.createMany({
    data: own.map(({ id, userId }) => ({
      userId,
      subjectKind: "strike",
      subjectId: id,
      words: "Not me.",
      firstCallById: "job-lead",
      askedAt: ago(8),
    })),
  });
  expect(await counts()).toEqual({ owner: owner + 52, lead, checker });
});

it("counts the calls of a first week that nobody looked over", async () => {
  const before = (await row("lookOver"))?.n ?? 0;
  await db.staffRecord.create({
    data: {
      at: new Date(),
      actor: "person",
      actorId: "job-checker",
      job: "checker",
      action: "game.look",
      room: "games",
    },
  });
  await db.staffRecord.create({
    data: {
      at: new Date(),
      actor: "person",
      actorId: "job-checker",
      job: "checker",
      action: "report.post.leave_up",
      room: "reports",
      subjectKind: "review",
      subjectId: REVIEWS[0].id,
    },
  });
  // Opening a game is no call.
  expect(await row("lookOver")).toMatchObject({ n: before + 1, since: expect.any(String) });
  // The oldest that still waits, and not one that was looked over or that somebody made who works alone.
  const line = (actorId: string, day: number) =>
    db.staffRecord.create({
      data: {
        at: new Date(Date.UTC(2026, 0, day)),
        actor: "person",
        actorId,
        job: "checker",
        action: "held.show",
        room: "held",
      },
    });
  const [old, older] = [await line("job-checker", 3), await line("job-checker", 2), await line("job-owner", 1)];
  await db.staffLookOver.create({ data: { recordId: older!.id, byId: "job-lead", agreed: true, at: new Date() } });
  expect(await row("lookOver")).toMatchObject({ n: before + 2, since: old!.at.toISOString() });
  await db.staffMember.update({ where: { userId: "job-checker" }, data: { aloneAt: new Date() } });
  expect((await row("lookOver"))?.n ?? 0).toBe(before);
});

it("answers with what it read, and keeps the question with its line", async () => {
  const { asked, port } = writer(),
    response = await ask("checker", "  How many reports are open?  ", { port });
  expect([response.status, response.headers.get("cache-control")]).toEqual([200, "private, no-store"]);
  expect(await response.json()).toEqual({ state: "answered", words: "A few are open.", looked: ["reports"] });
  expect(asked).toEqual([
    {
      purpose: "ask",
      question: "How many reports are open?",
      facts: { waiting: { games: expect.any(Number), reports: expect.any(Number), held: expect.any(Number) } },
    },
  ]);
  const [call] = await kept(),
    [line] = await lines();
  expect(call).toMatchObject({
    adapter: "vendor",
    purpose: "ask",
    askedById: "job-checker",
    question: "How many reports are open?",
    answer: "A few are open.",
    costMicros: 1200n,
  });
  expect(line).toMatchObject({ actorId: "job-checker", room: "desk", aiCallId: call!.id, detail: null, why: null });
});

it("says whose room a question is about before anything is sent", async () => {
  const { asked, port } = writer();
  for (const [job, question, room] of [
    ["help", "How many reports are open?", "reports"],
    ["lead", "What did we spend this month?", "owner"],
  ] as const) {
    const before = (await kept()).length;
    expect(await (await ask(job, question, { port })).json()).toEqual({ state: "no-role", room });
    expect((await kept())[0]).toMatchObject({ adapter: "none", question, answer: null, costMicros: 0n });
    expect(await kept()).toHaveLength(before + 1);
  }
  expect(asked).toEqual([]);
  // A question whose words give nothing away is sent with nothing about the rooms this person can't open.
  await ask("help", "How is everything?", { port });
  await atWork(db, "job-help", "help", ["to_check"]);
  await ask("help", "How is everything?", { port, ticks: ["to_check"] });
  await atWork(db, "job-help", "help");
  expect(asked.map(({ facts }) => Object.keys(facts.waiting as object))).toEqual([[], ["games"]]);
});

it("sends no phone number, email or birth date, and keeps none", async () => {
  const { asked, port } = writer();
  await ask("checker", "Who is dana@example.com at +1 312 555 0100, born 2001-02-03?", { port });
  for (const text of [JSON.stringify(asked), JSON.stringify((await kept())[0]!.question)])
    for (const personal of ["dana@example.com", "555 0100", "2001-02-03"]) expect(text).not.toContain(personal);
});

it("says so when it is unsure, resting or at its limit, and asks nothing while it rests", async () => {
  const state = async (port: Writer) =>
    ((await (await ask("checker", SEEDED_QUESTIONS.ask, { port })).json()) as { state: string }).state;
  expect(await state(writer({ cannot: "unsure" }).port)).toBe("none");
  expect(
    await state({
      name: "fake",
      write: async () => {
        throw new Error("down");
      },
    }),
  ).toBe("none");
  expect([await state(createOffWriter()), (await desk("checker")).rest]).toEqual(["off", "off"]);
  const { asked, port } = writer(),
    budget = await db.aiBudget.findFirstOrThrow({ orderBy: { month: "desc" } });
  expect((await desk("checker", { port })).rest).toBeNull();
  await db.aiBudget.updateMany({ data: { limitMicros: 0n } });
  expect([await state(port), (await desk("checker", { port })).rest, asked]).toEqual(["limit", "limit", []]);
  await db.aiBudget.updateMany({ data: { limitMicros: budget.limitMicros } });
});

it("counts what a question cost, all that was set aside when no answer comes, and nothing when there is no room for it", async () => {
  const spent = async () => (await db.aiBudget.findFirstOrThrow({ orderBy: { month: "desc" } })).spentMicros;
  const state = async (port: Writer) =>
    ((await (await ask("lead", SEEDED_QUESTIONS.ask, { port })).json()) as { state: string }).state;
  const paid = (most: number, write: Writer["write"]): Writer => ({ name: "vendor", most: () => most, write });
  const { asked, port } = writer(),
    before = await spent();
  expect([await state(paid(2_000, port.write)), (await spent()) - before]).toEqual(["answered", 1_200n]);
  expect([
    await state(
      paid(2_000, async () => {
        throw new Error("down");
      }),
    ),
    (await spent()) - before,
  ]).toEqual(["none", 3_200n]);
  expect([await state(paid(1e9, port.write)), (await spent()) - before]).toEqual(["limit", 3_200n]);
  expect([asked.length, await db.aiHold.count(), (await kept())[0]!.adapter]).toEqual([1, 0, "none"]);
});

it("takes one question of up to 500 letters, and 30 in an hour", async () => {
  const { asked, port } = writer(),
    before = (await kept()).length;
  for (const body of [
    {},
    { question: " " },
    { question: 7 },
    { question: "a".repeat(501) },
    { question: "a\0b" },
    { question: "Any news?", purpose: "brief" },
  ])
    expect((await visit("money", "/api/staff/ai/ask", { port, body })).status).toBe(400);
  for (let n = 0; n < 30; n++) expect((await ask("money", "Any news?", { port })).status).toBe(200);
  const refused = await ask("money", "Any news?", { port });
  expect([refused.status, Number(refused.headers.get("retry-after")) > 0]).toEqual([429, true]);
  expect([asked.length, (await kept()).length - before]).toEqual([30, 30]);
  // It is told nothing of the money rooms, which are the ones someone on Money has.
  expect(asked[0]!.facts).toEqual({ waiting: {} });
  expect((await ask("read_only", "Any news?", { port })).status).toBe(200);
});

it("keeps only what it cost for somebody taken off staff while the AI was reading", async () => {
  const spent = async () => (await db.aiBudget.findFirstOrThrow({ orderBy: { month: "desc" } })).spentMicros;
  const before = [(await kept()).length, (await lines()).length] as const,
    cost = await spent();
  const port: Writer = {
    name: "vendor",
    most: () => 1_300,
    write: async () => {
      await db.staffMember.update({ where: { userId: "job-read_only" }, data: { endedAt: new Date() } });
      return { words: "Too late.", looked: [], costMicros: 1300 };
    },
  };
  const response = await ask("read_only", "Any news?", { port });
  expect([response.status, await response.text()]).toEqual([404, ""]);
  // No words are kept and no line is written, but the money is spent, so the month still counts it.
  expect([(await kept()).length, (await lines()).length]).toEqual([before[0] + 1, before[1]]);
  expect((await kept())[0]).toMatchObject({
    askedById: "job-read_only",
    question: null,
    answer: null,
    costMicros: 1300n,
  });
  expect((await spent()) - cost).toBe(1300n);
});

it("never passes the $25 of a month, however many questions and looks at cases start at once", async () => {
  const limit = 25_000_000,
    most = 2_000,
    room = 3,
    questions = 40,
    people = [0, 1, 2, 3].map(n => "busy-" + n);
  const budget = await db.aiBudget.findFirstOrThrow({ orderBy: { month: "desc" } }),
    { month } = budget;
  const used = async () =>
    Number(
      (
        await db.$queryRaw<
          { all: bigint }[]
        >`SELECT ((SELECT "spentMicros" FROM "AiBudget" WHERE "month" = ${month}::date)
    + coalesce((SELECT sum("micros") FROM "AiHold"), 0))::bigint AS "all"`
      )[0]!.all,
    );
  for (const id of people) {
    await db.user.create({
      data: {
        id,
        name: id,
        email: id + "@example.test",
        staffAssignments: { create: rolesOf("checker").map(role => ({ role })) },
      },
    });
    await atWork(db, id, "checker");
  }
  await db.aiBudget.update({ where: { month }, data: { limitMicros: limit, spentMicros: limit - room * most } });

  // Nothing is answered until every question and the look have been told whether there is room, so all of it is out at once.
  let calls = 0,
    open = () => {};
  const answers = new Promise<void>(resolve => {
      open = resolve;
    }),
    told = Array.from({ length: questions + 1 }, () => Promise.withResolvers<void>());
  const paid = (n: number) => async () => {
    calls++;
    told[n]!.resolve();
    await answers;
  };
  const writer = (n: number): Writer => ({
    name: "vendor",
    most: () => most,
    write: async () => {
      await paid(n)();
      return { words: "A few.", looked: [], costMicros: most };
    },
  });
  const decisions: Decisions = {
    name: "vendor",
    most: () => most,
    decide: async () => {
      await paid(questions)();
      return { verdict: "unsure", sure: 0, saw: "", costMicros: most };
    },
  };
  const asking = Array.from({ length: questions }, async (_, n) => {
    const { state } = (await (
      await ask("checker", "Any news?", { userId: people[n % people.length], port: writer(n) })
    ).json()) as { state: string };
    told[n]!.resolve();
    return state;
  });
  const looking = Promise.resolve(
    databasePerRequest(
      () => db,
      () => {},
    )({
      event: {} as never,
      resolve: async () => {
        await lookAtCases({
          ai: { decisions, writer: createOffWriter() },
          files: new MemoryFileStore(),
          play: {} as never,
        });
        return new Response();
      },
    }),
  ).then(() => told[questions]!.resolve());
  await Promise.all(told.map(({ promise }) => promise));
  expect([calls, await db.aiHold.count(), await used()]).toEqual([room, room, limit]);

  open();
  const states = await Promise.all(asking);
  await looking;
  expect(new Set(states)).toEqual(new Set(["answered", "limit"]));
  expect([calls, await db.aiHold.count(), await used()]).toEqual([room, 0, limit]);
  await db.aiBudget.update({
    where: { month },
    data: { limitMicros: budget.limitMicros, spentMicros: budget.spentMicros },
  });
});

it("stops itself when a question costs more than was set aside, says so, and tells the Owner alone until they start it again", async () => {
  // The answer costs 1,200.
  const state = async (most = 1_199) =>
    (
      (await (await ask("lead", "Any news?", { port: { ...writer().port, most: () => most } as Writer })).json()) as {
        state: string;
      }
    ).state;
  const { limitMicros } = await db.aiBudget.findFirstOrThrow({ orderBy: { month: "desc" } }),
    was = Number(limitMicros) / 10_000;
  expect((await desk("owner")).watch!.stopped).toEqual([]);
  expect([await state(), await state()]).toEqual(["answered", "over"]);
  const lead = await desk("lead", { port: writer().port });
  expect([(await desk("owner")).watch!.stopped, lead.watch, lead.rest]).toEqual([["staff"], null, "over"]);
  // More money doesn't make a wrong price right.
  expect((await visit("owner", "/api/staff/ai/limit", { method: "PUT", body: { cents: was + 1, was } })).status).toBe(
    200,
  );
  expect([(await desk("owner")).watch!.stopped, await state(1_200)]).toEqual([["staff"], "over"]);
  const again = (job: StaffJob) => visit(job, "/api/staff/ai/again", { body: { what: "staff" } });
  expect([(await again("lead")).status, (await again("owner")).status, (await again("owner")).status]).toEqual([
    404, 200, 409,
  ]);
  expect([(await desk("owner")).watch!.stopped, await state(1_200)]).toEqual([[], "answered"]);
});

it("says that today's share is used up, and doesn't offer a question there is no money left for", async () => {
  const { asked, port } = writer(),
    budget = await db.aiBudget.findFirstOrThrow({ orderBy: { month: "desc" } }),
    { month } = budget;
  const today = Number(
    (await db.aiCall.aggregate({ where: { at: { gte: chicagoDay(new Date()).from } }, _sum: { costMicros: true } }))
      ._sum.costMicros ?? 0,
  );
  // A day may use a tenth, and the shortest question sets 2,000 aside.
  const left = async (micros: number) => {
    await db.aiBudget.update({ where: { month }, data: { limitMicros: (today + micros) * 10, spentMicros: 0 } });
    return (await desk("lead", { port })).rest;
  };
  expect([await left(2_000), await left(1_999)]).toEqual([null, "day"]);
  expect([await (await ask("lead", "Any news?", { port })).json(), asked]).toEqual([{ state: "day" }, []]);
  await db.aiBudget.update({
    where: { month },
    data: { limitMicros: budget.limitMicros, spentMicros: budget.spentMicros },
  });
});

it("tells the Owner alone, for a day, that the looks took a break after answers we couldn't use", async () => {
  const refused = (at: Date) =>
    db.$transaction(tx => appendRecord(tx, { actor: "ai", at, action: "ai.refused", room: "ai" }));
  await refused(ago(1.1));
  expect((await desk("owner")).watch!.stopped).toEqual([]);
  await refused(new Date());
  expect([(await desk("owner")).watch!.stopped, (await desk("lead")).watch]).toEqual([["refused"], null]);
});

it("tells the Owner alone that the looks rest, and why, until they start them again", async () => {
  const told = async () => (await desk("owner")).watch!.stopped.filter(one => one !== "refused");
  await db.$transaction(tx => restLooks(tx, "money", ago(3)));
  expect([await told(), (await desk("lead")).watch]).toEqual([["rest_money"], null]);
  expect((await visit("owner", "/api/staff/ai/again", { body: { what: "rest_money" } })).status).toBe(200);
  expect(await told()).toEqual([]);
});

/** Nothing checks new posts, and why, as the Desk says it. The switch is on, there is money, and no look was made. */
async function shutDesk(name: Looker["name"] = "fake") {
  await db.staffSwitch.deleteMany({ where: { name: { startsWith: "ai_" } } });
  await db.staffSwitch.create({ data: { name: "ai_looks", off: false, why: "", byId: "job-owner", at: ago(60) } });
  await db.aiBudget.updateMany({ data: { limitMicros: 1_000_000_000n, spentMicros: 0n } });
  await db.$executeRaw`ALTER TABLE "AiCall" DISABLE TRIGGER USER`;
  await db.aiCall.deleteMany({ where: { purpose: { in: ["look", "look_free"] } } });
  await db.$executeRaw`ALTER TABLE "AiCall" ENABLE TRIGGER USER`;
  const looker = { name },
    watch = async () => (await desk("owner", { looker })).watch!;
  return {
    looker,
    watch,
    turn: (off: boolean) => db.staffSwitch.update({ where: { name: "ai_looks" }, data: { off } }),
    looked: (purpose: "look" | "look_free", answer: string, days: number) =>
      db.aiCall.create({
        data: {
          at: ago(days),
          port: "decisions",
          adapter: "fake",
          purpose,
          subjectKind: "review",
          subjectId: REVIEWS[0].id,
          answer,
        },
      }),
    /** The same once this many days have gone by with nothing new. */
    later: async (days: number) =>
      (
        await databasePerRequest(
          () => db,
          () => {},
        )({ event: {} as never, resolve: async () => Response.json(await shutOut(looker, ago(-days))) })
      ).json(),
  };
}

it("tells the Owner alone that nothing checks new posts, while the full check can't run and the free checker was turned away", async () => {
  const { looker, watch, turn, looked } = await shutDesk(),
    rests = (why: "key" | "money") => db.$transaction(tx => restLooks(tx, why, new Date()));
  await looked("look_free", "key", 0.9);
  // The full check can run, so the next post has a look.
  expect((await watch()).shut).toBeNull();
  await rests("key");
  // That says more than that the full check rests.
  expect([await watch(), (await desk("lead", { looker })).watch]).toMatchObject([{ shut: "key", stopped: [] }, null]);
  // While the checks are off, nobody expects one.
  await turn(true);
  expect((await watch()).shut).toBeNull();
  await turn(false);
  await rests("money");
  await looked("look_free", "money", 0.8);
  expect((await watch()).shut).toBe("money");
  // It goes at once when they start it again, before anything was looked at.
  expect((await visit("owner", "/api/staff/ai/again", { body: { what: "rest_money" } })).status).toBe(200);
  const { shut: now, stopped } = await watch();
  expect([now, stopped.filter(one => one !== "refused")]).toEqual([null, []]);
  await rests("key");
  // The free checker works, and is turned away again. One that is slow, or a call we made wrong, says nothing of the key. A full look that worked does.
  for (const [purpose, answer, days, shut] of [
    ["look_free", "fine", 0.7, null],
    ["look_free", "key", 0.6, "key"],
    ["look_free", "later", 0.5, "key"],
    ["look_free", "mistake", 0.45, "key"],
    ["look", "later", 0.42, "key"],
    ["look", "fine", 0.4, null],
  ] as const) {
    await looked(purpose, answer, days);
    expect((await watch()).shut, purpose + " " + answer).toBe(shut);
  }
});

it("goes on telling the Owner that nothing checks new posts for as long as the full check rests, with no post to look at too", async () => {
  const { looked, later, watch } = await shutDesk();
  await looked("look_free", "key", 0.3);
  await db.$transaction(tx => restLooks(tx, "key", ago(0.3)));
  expect([await later(0.6), await later(0.8), await later(20)]).toEqual(["key", "key", "key"]);
  // Stopped for its cost, it would try the free checker with the next post. After a day of silence nobody knows any more what that says.
  await db.staffSwitch.deleteMany({ where: { name: "ai_looks_rest" } });
  await db.staffSwitch.create({
    data: { name: "ai_over_words", off: true, why: "It cost more", byId: "system", at: new Date() },
  });
  expect([await later(0.6), await later(0.8)]).toEqual(["key", null]);
  // The staff AI goes on meanwhile, and the red line says all there is to say of the posts.
  expect([await watch(), (await desk("lead", { port: writer().port })).rest]).toMatchObject([
    { shut: "key", stopped: [] },
    null,
  ]);
});

it("tells the Owner alone, for a week, that hiding new posts stopped itself", async () => {
  const { looker, watch, turn } = await shutDesk(),
    told = async () => (await watch()).stopped.filter(one => one === "hiding");
  const off = (byId: string, days: number) => {
    const row = { off: true, why: "", byId, at: ago(days) };
    return db.staffSwitch.upsert({
      where: { name: "ai_look_hide" },
      create: { name: "ai_look_hide", ...row },
      update: row,
    });
  };
  expect(await told()).toEqual([]);
  await off("system", 6.9);
  expect([await told(), (await desk("lead", { looker })).watch]).toEqual([["hiding"], null]);
  // While new posts aren't checked at all, it says nothing.
  await turn(true);
  expect(await told()).toEqual([]);
  await turn(false);
  await off("system", 7.1);
  expect(await told()).toEqual([]);
  // Somebody who turned it off knows.
  await off("job-owner", 1);
  expect(await told()).toEqual([]);
});

it("tells the Owner alone that nothing checks new posts when the checks are on and there is no key", async () => {
  const { looker, watch, turn } = await shutDesk("off");
  expect([await watch(), (await desk("lead", { looker })).watch]).toMatchObject([{ shut: "none", stopped: [] }, null]);
  await turn(true);
  expect((await watch()).shut).toBeNull();
});
