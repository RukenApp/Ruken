import { afterAll, beforeAll, expect, it, setDefaultTimeout } from "bun:test";
import { GAMES, HELP_MESSAGES, MAKERS, MEMBERS, REVIEWS, seed } from "../../../scripts/seed-preview.ts";
import { rolesOf, type StaffJob } from "../../../src/features/staff/jobs.ts";
import type { Reported, ReportQueue, ReportRow } from "../../../src/features/staff/views.ts";
import { createOffDecisions } from "../../../src/lib/server/ai-decisions.ts";
import { createOffWriter } from "../../../src/lib/server/ai-writer.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import type { PrismaClient } from "../../support/generated/prisma/client.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { atWork } from "../../support/press.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

// The reports queue: its order, whose each case is, who took it, and many decided at once (staff spec, section 4.1).
setDefaultTimeout(60_000);
const origin = "https://example.test",
  ana = "ana",
  rae = "rae",
  [reporter, second] = [MEMBERS[0].id, MEMBERS[1].id];
const root = {
  files: new MemoryFileStore(),
  looks: { postLockSince: null as string | null },
  play: { siteOrigin: origin, gameAddressPattern: "https://{name}.games.test", pathHost: "", passSecret: "example" },
  ai: { decisions: createOffDecisions(), writer: createOffWriter() },
};
const review = REVIEWS[0].id,
  answer = HELP_MESSAGES.find(({ fromMaker }) => fromMaker)!.id,
  question = HELP_MESSAGES.find(({ fromMaker }) => !fromMaker)!.id,
  { id: gameId, slug } = GAMES[0],
  { id: pageUserId, handle } = MAKERS[0];
const ago = (hours: number) => new Date(Date.now() - hours * 3_600_000);
let database: TestDatabase, db: TestDatabase["prisma"], talkId: string;

async function call(userId: string, path: string, params: object, body?: object, job: StaffJob = "checker") {
  const route = await import(`../../../src/routes/${path}.ts`),
    url = new URL(origin);
  const request = new Request(
    url,
    body && {
      method: "POST",
      body: JSON.stringify(body),
      headers: { origin, "content-type": "application/json", "Idempotency-Key": crypto.randomUUID() },
    },
  );
  const event = {
    request,
    url,
    params,
    locals: {
      root,
      viewer: { userId, ageBand: "adult" },
      staff: { userId, sessionId: userId + "-staff", job, ticks: [], firstWeek: false, solo: false },
    },
  };
  return databasePerRequest(
    () => db,
    () => {},
  )({ event: {} as never, resolve: async () => (body ? route.POST(event) : Response.json(await route.load(event))) });
}
const queue = async (userId: string) =>
  ((await (await call(userId, "staff/reports/+page.server", {})).json()) as { view: ReportQueue }).view.rows;
const take = (userId: string, { kind, id }: Pick<ReportRow, "kind" | "id">) =>
  call(userId, "api/staff/reports/+server", {}, { kind, id });
const find = (rows: ReportRow[], kind: ReportRow["kind"]) => rows.find(row => row.kind === kind)!;
const takes = () => db.staffRecord.count({ where: { action: "report.take" } });

async function report(hours = 5) {
  const by = (userId: string, at = ago(hours)) => ({
    userId,
    reason: "other" as const,
    note: "A note nobody but staff reads",
    madeAt: at,
    changedAt: at,
  });
  await db.gameReport.create({ data: { ...by(reporter), gameId } });
  await db.pageReport.createMany({
    data: [by(reporter), by(second, ago(Math.min(1, hours)))].map(row => ({ ...row, pageUserId })),
  });
  await db.reviewReport.create({ data: { ...by(second, ago(9)), reviewId: review, onAnswer: false } });
  await db.talkReport.create({ data: { ...by(second, ago(3)), talkId } });
  await db.helpReport.create({ data: { ...by(HELP_ASKER, ago(2)), messageId: answer } });
  // The maker reports what a player wrote.
  await db.helpReport.create({ data: { ...by(second, ago(Math.min(1, hours))), messageId: question } });
}
const HELP_ASKER = reporter;

beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  await seed(db as unknown as PrismaClient);
  // The preview brings reports of its own.
  for (const table of [db.gameReport, db.pageReport, db.reviewReport, db.talkReport, db.helpReport] as {
    deleteMany(): Promise<unknown>;
  }[])
    await table.deleteMany();
  for (const id of [ana, rae]) {
    await db.user.create({
      data: {
        id,
        name: id === ana ? "Ana" : "Rae",
        email: id + "@example.test",
        staffAssignments: { create: rolesOf("checker").map(role => ({ role })) },
      },
    });
    await atWork(db, id, "checker");
  }
  ({ id: talkId } = await db.talk.create({
    data: { gameId, userId: rae, title: "Tips", body: "Any?", madeAt: ago(20), changedAt: ago(20) },
  }));
  await report();
});
afterAll(async () => {
  await database?.stop();
});

it("shows a reported game as players see it, with the way to its page while it has one", async () => {
  const open = async () =>
    ((await (await call(ana, "staff/reports/[slug]/+page.server", { slug })).json()) as { view: Reported }).view;
  const game = await db.game.findUniqueOrThrow({
    where: { id: gameId },
    select: {
      oneLine: true,
      about: true,
      state: true,
      maker: { select: { name: true } },
      pictures: { select: { key: true } },
    },
  });
  await db.gameHeldPicture.create({
    data: {
      gameId,
      position: 1,
      key: "pictures/notyetnoty/0123456789abcdef.jpg",
      contentType: "image/jpeg",
      bytes: 1,
      alt: "",
    },
  });
  const view = await open();
  expect(view).toMatchObject({ maker: game.maker.name, oneLine: game.oneLine, about: game.about, href: "/g/" + slug });
  expect(view.clips.length + view.pictures.length).toBeGreaterThan(0);
  expect(view.pictures.length).toBeGreaterThanOrEqual(game.pictures.length);
  // What waits for a check isn't what was reported.
  expect(JSON.stringify(view)).not.toContain("notyetnoty");
  await db.game.update({ where: { id: gameId }, data: { state: "taken_off" } });
  expect((await open()).href).toBeNull();
  await db.game.update({ where: { id: gameId }, data: { state: game.state } });
});

it("puts the most reported first, then what waits longest, and names no reporter and no owner", async () => {
  const rows = await queue(ana);
  expect(rows.map(({ kind, id }) => [kind, id])).toEqual([
    ["page", handle],
    ["review", review],
    ["game", slug],
    ["talk", talkId],
    ["maker", answer],
    ["player", question],
  ]);
  expect(rows[0]).toEqual({
    kind: "page",
    id: handle,
    title: MAKERS[0].name,
    about: "@" + handle,
    count: 2,
    since: expect.any(String),
    version: expect.any(String),
    own: null,
    taken: null,
    urgent: false,
  });
  // The one waiting longest of the page's two reports is five hours old.
  expect(Math.round((Date.now() - Date.parse(rows[0]!.since)) / 3_600_000)).toBe(5);
  const said = JSON.stringify(rows);
  for (const hidden of [reporter, second, pageUserId, gameId, "A note"]) expect(said).not.toContain(hidden);
});

it("puts what can't wait first, whatever else has more reports", async () => {
  const report = { userId_gameId: { userId: reporter, gameId } };
  await db.gameReport.update({ where: report, data: { reason: "danger" } });
  expect((await queue(ana)).map(({ kind, urgent }) => [kind, !!urgent]).slice(0, 2)).toEqual([
    ["game", true],
    ["page", false],
  ]);
  await db.gameReport.update({ where: report, data: { reason: "other" } });
});

it("leaves out what somebody decided while it was being read", async () => {
  // Each thing is read, and then its reports. Here they are all decided in between.
  const real = db,
    none = (row: Record<string, unknown>): void => {
      for (const [name, value] of Object.entries(row)) {
        if (name === "reports" || name === "pageReportsReceived") row[name] = [];
        else if (value && typeof value === "object" && !(value instanceof Date)) none(value as Record<string, unknown>);
      }
    };
  const read = new Set<string>();
  db = real.$extends({
    query: {
      $allModels: {
        async findMany({ model, args, query }) {
          const rows = await query(args);
          if (JSON.stringify(rows).match(/"(reports|pageReportsReceived)":\[\{/)) {
            read.add(model);
            none(rows as never);
          }
          return rows;
        },
      },
    },
  }) as unknown as typeof db;
  try {
    expect(await queue(ana)).toEqual([]);
  } finally {
    db = real;
  }
  expect([...read].sort()).toEqual(["Game", "HelpMessage", "MakerPage", "PlayerReview", "Talk"]);
  expect(await queue(ana)).toHaveLength(6);
});

it("says whose own a case is, and takes one for a person, the last to take it having it", async () => {
  expect(find(await queue(rae), "talk").own).toBe("yours");
  const talk = find(await queue(ana), "talk"),
    before = await takes();
  expect(talk.own).toBeNull();
  // Rae wrote it, so Rae can't take it, and a thing nobody reported can't be taken either.
  expect([
    (await take(rae, talk)).status,
    (await take(ana, { kind: "talk", id: "nothing" })).status,
    (await take(ana, { kind: "page", id: talkId })).status,
  ]).toEqual([404, 404, 404]);
  expect(await takes()).toBe(before);
  const page = find(await queue(ana), "page");
  expect((await take(rae, page)).status).toBe(200);
  expect(find(await queue(ana), "page").taken).toEqual({ you: false, name: "Rae" });
  expect((await take(ana, page)).status).toBe(200);
  expect((await take(ana, page)).status).toBe(200);
  expect(await takes()).toBe(before + 2);
  expect([find(await queue(ana), "page").taken, find(await queue(rae), "page").taken]).toEqual([
    { you: true },
    { you: false, name: "Ana" },
  ]);
  for (const kind of ["game", "review", "talk", "maker", "player"] as const) {
    const row = find(await queue(ana), kind);
    expect((await take(ana, row)).status).toBe(200);
    expect(find(await queue(ana), kind).taken).toEqual({ you: true });
  }
  // Signed out since, their press is refused, for one they have as well.
  await db.session.deleteMany({ where: { userId: ana } });
  expect((await take(ana, page)).status).toBe(404);
  await atWork(db, ana, "checker");
});

/** The presses the queue makes for its rows, each the one its case makes. */
const leave = ({ kind, id, version }: ReportRow, userId = ana) =>
  kind === "page"
    ? call(userId, "api/staff/reports/page/[handle]/+server", { handle: id }, { do: "leave-up", version })
    : kind === "game"
      ? call(userId, "api/staff/reports/[slug]/+server", { slug: id }, { do: "leave-up", version })
      : kind === "maker" || kind === "player"
        ? call(userId, "api/staff/help/[message=id]/+server", { message: id }, { decision: "leave" })
        : call(
            userId,
            "api/staff/posts/[kind=post]/[id=id]/+server",
            { kind, id },
            { action: "leave-up", reason: null, version },
          );

it("decides many at once with a line for each, and one that is refused stops no other", async () => {
  const rows = await queue(ana),
    before = await db.staffRecord.count();
  // The game gets another report after the list was read, so what was seen is no longer all of it.
  await db.gameReport.create({ data: { userId: second, gameId, reason: "scam", madeAt: ago(0), changedAt: ago(0) } });
  const answers = await Promise.all(rows.map(async row => [row.kind, (await leave(row)).status]));
  expect(Object.fromEntries(answers)).toEqual({
    page: 200,
    review: 200,
    game: 409,
    talk: 200,
    maker: 200,
    player: 200,
  });
  const lines = await db.staffRecord.findMany({
    where: { action: { endsWith: "leave_up" }, actorId: ana },
    select: { action: true, subjectKind: true, subjectId: true },
  });
  const order = ({ subjectKind, subjectId }: (typeof lines)[number]) =>
    subjectKind! + (subjectId === question ? "2" : "1");
  expect(lines.sort((a, b) => (order(a) < order(b) ? -1 : 1))).toEqual([
    { action: "report.message.leave_up", subjectKind: "message", subjectId: answer },
    { action: "report.message.leave_up", subjectKind: "message", subjectId: question },
    { action: "report.page.leave_up", subjectKind: "page", subjectId: pageUserId },
    { action: "report.post.leave_up", subjectKind: "review", subjectId: review },
    { action: "report.post.leave_up", subjectKind: "talk", subjectId: talkId },
  ]);
  expect(await db.staffRecord.count()).toBe(before + 5);
  expect((await queue(ana)).map(({ kind, count }) => [kind, count])).toEqual([["game", 2]]);
});

it("counts who took a case before it was decided for nothing when it is reported again", async () => {
  await db.gameReport.deleteMany();
  // Made after the takes above.
  await report(-0.01);
  expect(find(await queue(ana), "page").taken).toBeNull();
});

it("leads from a page, a post and a help message to the account of whoever wrote it, and names no reporter", async () => {
  const [dana, tess] = ["dana", "tess"].map(name => name.padEnd(24, "0")) as [string, string],
    dates = { madeAt: ago(1), changedAt: ago(1) };
  for (const id of [dana, tess]) await db.user.create({ data: { id, name: "Someone", email: id + "@example.test" } });
  await db.makerPage.create({ data: { userId: dana, name: "Dana", handle: "dana-page", listed: true } });
  const talk = await db.talk.create({ data: { gameId, userId: dana, title: "Tips", ...dates } });
  const {
    messages: [message],
  } = await db.helpThread.create({
    include: { messages: true },
    data: {
      userId: dana,
      gameId,
      topic: "save",
      state: "open",
      madeAt: ago(1),
      lastAt: ago(1),
      messages: { create: { userId: dana, fromMaker: false, words: "Lost save", madeAt: ago(1) } },
    },
  });
  const by = { userId: tess, reason: "other" as const, ...dates };
  await db.pageReport.create({ data: { ...by, pageUserId: dana } });
  await db.talkReport.create({ data: { ...by, talkId: talk.id } });
  await db.helpReport.create({ data: { ...by, messageId: message!.id } });
  for (const [path, params] of [
    ["page/[handle]", { handle: "dana-page" }],
    ["post/[kind=post]/[id=id]", { kind: "talk", id: talk.id }],
    ["help/[id=id]", { id: message!.id }],
  ] as const) {
    const { view } = (await (await call(ana, `staff/reports/${path}/+page.server`, params)).json()) as {
      view: { account: string | null };
    };
    expect(view.account, path).toBe("/staff/accounts/" + dana);
    expect(JSON.stringify(view), path).not.toContain(tess);
  }
});

it("opens a post that staff took down for the Owner alone while nobody can lock one, and only while it is down", async () => {
  const [wrote, host] = ["wrote", "host"].map(name => name.padEnd(24, "0")) as [string, string],
    dates = { madeAt: ago(1), changedAt: ago(1) };
  for (const id of [wrote, host]) await db.user.create({ data: { id, name: "Pebble", email: id + "@example.test" } });
  const says = (kind: string) => `Meet me after school (${kind})`,
    mine = { userId: wrote, ...dates };
  const { id: under } = await db.talk.create({ data: { gameId, userId: host, title: "Tips", ...dates } });
  const { id: talk } = await db.talk.create({ data: { gameId, ...mine, title: says("talk") } });
  const { id: reply } = await db.talkReply.create({ data: { talkId: under, ...mine, words: says("reply") } });
  const { id: reviewed } = await db.playerReview.create({
    data: { gameId, ...mine, stars: 1, playedSeconds: 900, words: says("review") },
  });
  const { id: answered } = await db.playerReview.create({
    data: {
      gameId,
      userId: host,
      ...dates,
      stars: 1,
      playedSeconds: 900,
      words: "Too hard",
      answer: { create: { ...mine, words: says("answer") } },
    },
  });
  const kinds = [
    {
      kind: "talk",
      id: talk,
      mark: (data: object) => db.talk.update({ where: { id: talk }, data }),
      remove: () => db.talk.delete({ where: { id: talk } }),
    },
    {
      kind: "reply",
      id: reply,
      mark: (data: object) => db.talkReply.update({ where: { id: reply }, data }),
      remove: () => db.talkReply.delete({ where: { id: reply } }),
    },
    {
      kind: "review",
      id: reviewed,
      mark: (data: object) => db.playerReview.update({ where: { id: reviewed }, data }),
      remove: () => db.playerReview.delete({ where: { id: reviewed } }),
    },
    {
      kind: "answer",
      id: answered,
      mark: (data: object) => db.reviewAnswer.update({ where: { reviewId: answered }, data }),
      remove: () => db.reviewAnswer.delete({ where: { reviewId: answered } }),
    },
  ];
  for (const { kind, id, mark, remove } of kinds) {
    const open = (job: StaffJob) =>
      call(ana, "staff/reports/post/[kind=post]/[id=id]/+page.server", { kind, id }, undefined, job);
    const missing = async (jobs: StaffJob[], when: string) => {
      for (const job of jobs)
        await expect(open(job), `${kind} for ${job}, ${when}`).rejects.toMatchObject({ status: 404 });
    };
    await missing(["owner"], "up and not reported");
    await mark({ hiddenAt: ago(0), hiddenById: null, hiddenReason: "other" });
    await missing(["owner"], "hidden by our AI, which waits in Held");
    await mark({ hiddenById: rae });
    const { view } = (await (await open("owner")).json()) as { view: object };
    expect(view, kind).toMatchObject({
      kind,
      id,
      down: true,
      owner: true,
      writer: "Pebble",
      account: "/staff/accounts/" + wrote,
      reports: [],
      [kind === "talk" ? "title" : "words"]: says(kind),
    });
    await missing(["lead", "checker"], "down");
    await remove();
    await missing(["owner"], "deleted by its writer");
  }
});

it("says that a post was deleted once staff had taken it down, from the day they can lock one", async () => {
  const wrote = "deleter".padEnd(24, "0"),
    dates = { madeAt: ago(1), changedAt: ago(1) },
    reports = { create: { userId: reporter, reason: "other" as const, ...dates } };
  await db.user.create({ data: { id: wrote, name: "Pebble", email: wrote + "@example.test" } });
  const { id: talk } = await db.talk.create({
    data: { gameId, userId: wrote, title: "Meet me after school", ...dates, reports },
  });
  const { id: reviewed } = await db.playerReview.create({
    data: { gameId, userId: wrote, stars: 1, playedSeconds: 900, words: "Meet me after school", ...dates, reports },
  });
  const { id: never } = await db.talk.create({ data: { gameId, userId: wrote, title: "Tips", ...dates } });
  const open = (kind: string, id: string, job: StaffJob) =>
    call(ana, "staff/reports/post/[kind=post]/[id=id]/+page.server", { kind, id }, undefined, job);
  const seen = async (kind: string, id: string, job: StaffJob) =>
    ((await (await open(kind, id, job)).json()) as { view: object }).view;
  try {
    for (const [kind, id, remove] of [
      ["talk", talk, () => db.talk.delete({ where: { id: talk } })],
      ["review", reviewed, () => db.playerReview.delete({ where: { id: reviewed } })],
    ] as const) {
      const press = { action: "take-down", reason: "other", version: dates.changedAt.toISOString() };
      expect((await call(ana, "api/staff/posts/[kind=post]/[id=id]/+server", { kind, id }, press)).status, kind).toBe(
        200,
      );
      root.looks.postLockSince = "2027-01-31";
      for (const job of ["checker", "lead", "owner"] as const)
        expect(await seen(kind, id, job), kind + " for " + job).toMatchObject({
          down: true,
          locks: true,
          own: null,
          owner: job === "owner",
        });
      await remove();
      for (const job of ["checker", "lead", "owner"] as const)
        expect(await seen(kind, id, job), kind + " for " + job).toEqual({
          kind,
          id,
          owner: job === "owner",
          gone: "deleted",
        });
      root.looks.postLockSince = null;
      for (const job of ["checker", "owner"] as const)
        await expect(open(kind, id, job), kind + " for " + job).rejects.toMatchObject({ status: 404 });
    }
    // One that staff never took down has nothing to say, there or not.
    root.looks.postLockSince = "2027-01-31";
    await expect(open("talk", never, "owner")).rejects.toMatchObject({ status: 404 });
    await db.talk.delete({ where: { id: never } });
    await expect(open("talk", never, "owner")).rejects.toMatchObject({ status: 404 });
  } finally {
    root.looks.postLockSince = null;
  }
});
