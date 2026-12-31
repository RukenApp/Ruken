import { answering } from "../../../src/lib/server/answering.ts";
import { afterEach, beforeEach, expect, it, setDefaultTimeout } from "bun:test";
import { staffRolesOf } from "../../../src/features/accounts/accounts.ts";
import { beginDeletion, finishDeletion } from "../../../src/features/accounts/repository.ts";
import { leavers } from "../../../src/features/money/store/leaving.ts";
import { createChecks, checksRepository } from "../../../src/features/checks/checks.ts";
import { checkPass } from "../../../src/features/play/pass.ts";
import { createOffDecisions } from "../../../src/lib/server/ai-decisions.ts";
import { createOffWriter } from "../../../src/lib/server/ai-writer.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { POST as review } from "../../../src/routes/jobs/review/+server.ts";
import { POST as owner } from "../../../src/routes/jobs/first-owner/+server.ts";
import { POST as day } from "../../../src/routes/jobs/decision-day/+server.ts";
import { atWork, played, pressBy } from "../../support/press.ts";
import { TestClock } from "../../support/test-clock.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";
import { createUser } from "../accounts/create-user.ts";

setDefaultTimeout(60_000);
let database: TestDatabase;
let db: TestDatabase["prisma"];
let maker: string, staff: string;
let clock: TestClock;
let checks: ReturnType<typeof createChecks>;
const start = "2026-11-20T16:00:00.000Z";
const root = {
  play: {
    siteOrigin: "https://example.test",
    gameAddressPattern: "https://{name}.games.test",
    pathHost: "",
    passSecret: "example",
  },
  files: new MemoryFileStore(),
  looks: { postLockSince: null },
  jobs: { secret: "example" },
  ai: { decisions: createOffDecisions(), writer: createOffWriter() },
};

beforeEach(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  clock = new TestClock(start);
  checks = createChecks(root, clock, checksRepository(clock, db));
  maker = await createUser(db);
  staff = await createUser(db);
});
afterEach(async () => {
  await database?.stop();
});

async function appoint(userId = staff, role: "owner" | "curator" | "moderator" = "curator") {
  await db.staffAssignment.create({ data: { userId, role } });
}

async function post(handler: typeof review, body: object = {}) {
  const request = new Request("https://example.test/", {
    method: "POST",
    headers: { authorization: "Bearer example" },
    body: JSON.stringify(body),
  });
  const response = await databasePerRequest(
    () => db,
    () => {},
  )({
    event: {} as never,
    resolve: async () => handler({ request, locals: { root } } as never),
  });
  return { status: response.status, body: await response.json() };
}

/** A yes from the staff member, who has played it as it is now. */
async function letIn(game: Parameters<typeof checks.decide>[1] & { id: string }, seen = start) {
  await played(db, { kind: "game", id: game.id }, [staff], new Date(clock.epochMs()));
  return checks.decide(pressBy(staff), game, { do: "accept", seen });
}

let made = 0;
async function waiting() {
  const slug = "game-" + ++made;
  const publicId = "checking" + String.fromCharCode(97 + Math.floor(made / 26), 97 + (made % 26));
  const { id } = await db.game.create({
    data: {
      name: "Waves",
      oneLine: "Catch a wave.",
      publicId,
      makerUserId: maker,
      slug,
      playsOn: "computer_only",
      repoFullName: "example/waves",
      ageRating: "age_7",
    },
  });
  const at = new Date(clock.epochMs());
  await db.gamePull.create({
    data: {
      id: slug,
      gameId: id,
      commitSha: "a".repeat(40),
      fileCount: 2,
      totalBytes: 3,
      connectHosts: [],
      pulledAt: at,
    },
  });
  return db.game.update({
    where: { id },
    data: { state: "waiting", pendingPullId: slug, pendingSince: at, changedAt: at },
  });
}

it("grants just one owner across racing jobs, hides staff operations, and lets moderators read anonymous reports", async () => {
  await db.user.update({ where: { id: staff }, data: { phoneNumber: "+13125550100" } });
  expect((await post(owner)).status).toBe(400);
  expect((await post(owner, { phone: "3125550101" })).status).toBe(400);
  const grants = await Promise.all([post(owner, { phone: "3125550100" }), post(owner, { phone: "+13125550100" })]);
  expect(grants.map(r => r.status).sort()).toEqual([200, 409]);
  expect(await staffRolesOf(staff, db)).toEqual(["owner"]);
  const game = await waiting();
  await db.gameReport.create({
    data: { userId: maker, gameId: game.id, reason: "broken", madeAt: new Date(start), changedAt: new Date(start) },
  });
  await expect(checks.list(maker)).rejects.toMatchObject({ status: 404 });
  await expect(checks.reports(maker)).rejects.toMatchObject({ status: 404 });
  await expect(checks.requireStaff(null)).rejects.toMatchObject({ status: 404 });
  await appoint(maker, "moderator");
  await expect(checks.gameForReview(maker, game.slug)).rejects.toMatchObject({ status: 404 });
  await expect(checks.decide(pressBy(maker), game, { do: "accept", seen: start })).rejects.toMatchObject({
    status: 404,
  });
  const reported = await checks.reports(maker);
  expect(reported).toMatchObject([{ game: game.slug, count: 1 }]);
  expect(JSON.stringify(reported)).not.toContain(maker);
  expect((await post(review, { do: "reports" })).body).toEqual({ says: "1 game has been reported.", reported });
});

it("lists, opens a staff pass, checks seen, holds the yes and send-back and runs the hourly command twice", async () => {
  await appoint();
  const { slug, id } = await waiting();
  expect((await post(review, { do: "accept", game: "unknown" })).status).toBe(404);
  expect((await post(review, { do: "send-back", game: slug, parts: [{ part: "about", words: "" }] })).status).toBe(400);
  expect((await post(review, { do: "list" })).body.waiting).toEqual([
    { game: slug, name: "Waves", kind: "game", decided: null, since: start },
  ]);
  const { body } = await post(review, { do: "look", game: slug });
  expect(body).toMatchObject({
    game: slug,
    files: "2 files, 1 MB",
    rating: "7+",
    seen: start,
    playedSeconds: 0,
    uprightVideo: null,
    wideVideo: null,
    websites: "Uses no other websites",
    oneLine: "Catch a wave.",
  });
  expect(checkPass(new URL(body.look).pathname.split("/")[1]!, "example", 0)?.pull).toBe(slug);
  expect(await db.playSession.count()).toBe(0);
  const accept = { do: "accept", game: slug };
  expect((await post(review, accept)).status).toBe(409);
  expect((await post(review, { ...accept, seen: "bad" })).status).toBe(409);
  expect((await post(review, { ...accept, seen: body.seen })).body.says).toContain("Waves gets in on Friday");
  expect((await post(review, { ...accept, seen: body.seen })).status).toBe(409);
  expect((await db.gameReview.findFirst({ where: { gameId: id } }))?.staffUserId).toBe(staff);
  const second = await waiting();
  const send = { do: "send-back", game: second.slug, parts: [{ part: "about", words: " Show more. " }] };
  expect((await post(review, send)).body.says).toContain("goes back to its maker on Friday");
  expect((await db.gameReviewPart.findFirst())?.note).toBe("Show more.");
  expect((await post(review, { do: "list" })).body.waiting.map((g: { decided: string }) => g.decided).sort()).toEqual([
    "sent back",
    "yes",
  ]);
  expect((await post(day)).status).toBe(200);
  expect((await post(day)).body).toEqual({ says: "Nothing to send out." });
  // The job's secret says nothing about who ran it, so its lines name nobody. A refused order wrote none.
  const by = { actor: "system", actorId: null, job: null, room: "games", subjectKind: "game" } as const;
  expect(await db.staffRecord.findMany({ orderBy: { action: "asc" } })).toMatchObject([
    { ...by, action: "game.let_in", subjectId: id },
    { ...by, action: "game.look", subjectId: id },
    {
      ...by,
      action: "game.send_back",
      subjectId: second.id,
      why: "About: Show more.",
      detail: { about: "something_else" },
    },
  ]);
});

it("serializes the last seat, frees it on a change and applies each due day once, oldest first", async () => {
  await appoint();
  const games: Awaited<ReturnType<typeof waiting>>[] = [];
  for (let n = 0; n < 11; n++) games.push(await waiting());
  const accept = (game: (typeof games)[number]) => letIn(game);
  for (const game of games.slice(0, 9)) await accept(game);
  const results = await Promise.allSettled(games.slice(9).map(accept));
  expect(results.filter(r => r.status === "fulfilled")).toHaveLength(1);
  expect(results.find(r => r.status === "rejected")?.reason).toMatchObject({
    status: 409,
    message: "This week's seats are taken. It can get in next week.",
  });
  const first = games[0]!;
  clock.advance(1);
  await db.game.update({ where: { id: first.id }, data: { changedAt: new Date(clock.epochMs()) } });
  await expect(accept(first)).rejects.toMatchObject({ status: 409 });
  await accept(games[9 + results.findIndex(r => r.status === "rejected")]!);
  expect((await checks.list(staff)).week.taken).toBe(10);
  expect(await checksRepository(clock, db).acceptance()).toEqual({ decided: 0, accepted: 0 });
  const future = new Date("2027-01-01T17:00Z");
  await db.game.update({ where: { id: games[1]!.id }, data: { releasedAt: future } });
  clock.set("2026-11-20T17:00Z");
  const another = await waiting();
  await checks.decide(pressBy(staff), another, {
    do: "send-back",
    parts: [
      { part: "kind", reason: "wrong_kind" },
      { part: "facts", reason: "something_else", note: "  Show more. " },
    ],
  });
  expect(await checks.makerState(maker, another.slug)).toMatchObject({
    fixes: [],
    state: "waiting",
    waiting: "We tell everyone on Fridays at noon New York time. The next one is Friday, November 27.",
  });
  clock.set("2026-11-27T17:00Z");
  expect(await checks.sendOutDecisionDays()).toEqual([
    "Friday, November 20 went out: 10 got in, 0 went back.",
    "Friday, November 27 went out: 0 got in, 1 went back.",
  ]);
  expect(await checks.sendOutDecisionDays()).toEqual([]);
  expect(await db.decisionDay.count({ where: { seats: 10 } })).toBe(2);
  expect(await db.decisionOutcome.count({ where: { result: "lapsed" } })).toBe(1);
  expect(await db.decisionOutcome.count({ where: { result: "applied" } })).toBe(11);
  expect((await checks.makerState(maker, first.slug)).state).toBe("waiting");
  expect(await checks.makerState(maker, games[1]!.slug)).toMatchObject({
    accepted: 10,
    releasedAt: future,
    state: "live",
  });
  expect((await checks.makerState(maker, games[2]!.slug)).releasedAt).toEqual(new Date(clock.epochMs()));
  await checks.markAcceptedSeen(maker, games[1]!.slug);
  expect((await checks.makerState(maker, games[1]!.slug)).accepted).toBeNull();
  await expect(checks.makerState(staff, another.slug)).rejects.toMatchObject({ status: 404 });
  const sent = await checks.makerState(maker, another.slug);
  expect(sent.state).toBe("sent_back");
  expect(sent.fixes.map(f => f.reason).sort()).toEqual([
    "Show more.",
    "Waves doesn't look like that kind of game to us. Pick the one that fits best.",
  ]);
  expect(await checksRepository(clock, db).acceptance()).toEqual({ decided: 11, accepted: 10 });
}, 60000);

it("takes a yes only from someone who played the game since it was sent in or last changed", async () => {
  await appoint();
  const { id, slug } = await waiting(),
    other = await createUser(db),
    refused = { status: 400, message: "Play it yourself first. A person plays everything that gets in." };
  const read = () => checks.gameForReview(staff, slug),
    // What its page goes by, which says the same as the answer.
    saw = async () => checks.played(staff, await read()),
    yes = async () => {
      const game = await read();
      return checks.decide(pressBy(staff), game, { do: "accept", seen: game.changedAt!.toISOString() });
    };
  await expect(yes()).rejects.toMatchObject(refused);
  // Someone else did, and the review job, which is nobody.
  await played(db, { kind: "game", id }, [other], new Date(clock.epochMs()));
  expect((await post(review, { do: "look", game: slug })).status).toBe(200);
  await expect(yes()).rejects.toMatchObject(refused);
  expect(await saw()).toBe(false);
  await checks.look(pressBy(staff), await read());
  expect(await saw()).toBe(true);
  clock.advance(1000);
  await db.game.update({ where: { id }, data: { changedAt: new Date(clock.epochMs()) } });
  await expect(yes()).rejects.toMatchObject(refused);
  expect(await saw()).toBe(false);
  expect(await db.gameReview.count()).toBe(0);
  await checks.look(pressBy(staff), await read());
  expect((await yes()).says).toContain("Waves gets in on Friday");
  // An Unreal game that their browser can't run was never opened, so it doesn't count.
  const unreal = await waiting(),
    again = () => checks.gameForReview(staff, unreal.slug);
  const { pendingPullId } = await db.game.findUniqueOrThrow({ where: { id: unreal.id } });
  await db.gameFile.create({
    data: { pullId: pendingPullId!, path: "Moss/Binaries/Wasm/Moss.wasm", bytes: 1, contentType: "application/wasm" },
  });
  const lines = await db.staffRecord.count();
  expect(await checks.look(pressBy(staff), await again(), false)).toEqual({ look: undefined, threads: true });
  expect(await db.staffRecord.count()).toBe(lines);
  await expect(
    checks.decide(pressBy(staff), await again(), { do: "accept", seen: (await again()).changedAt!.toISOString() }),
  ).rejects.toMatchObject(refused);
  expect(await checks.look(pressBy(staff), await again())).toEqual({ look: expect.any(String), threads: true });
  // A no needs none.
  expect(
    (
      await checks.decide(pressBy(staff), await waiting(), {
        do: "send-back",
        parts: [{ part: "files", reason: "breaks" }],
      })
    ).says,
  ).toContain("goes back to its maker on Friday");
});

it("refuses a yes to an 18+ game while those are held back", async () => {
  await appoint();
  const { id, slug } = await waiting();
  await db.game.update({ where: { id }, data: { ageRating: "age_18", contentMarks: ["gore"] } });
  const game = await checks.gameForReview(staff, slug),
    yes = () => letIn(game, game.changedAt!.toISOString() as never);
  await expect(answering({ language: "en", hides: new Set(["adults"]) }, yes)).rejects.toThrow("18+ games for now");
  expect(await db.gameReview.count()).toBe(0);
  // Nor does a yes from before let it in when its day comes. It waits on.
  await yes();
  clock.advance(8 * 864e5);
  await answering({ language: "en", hides: new Set(["adults"]) }, () => checks.sendOutDecisionDays());
  expect(await db.decisionOutcome.findMany()).toMatchObject([{ result: "lapsed" }]);
  expect((await db.game.findUniqueOrThrow({ where: { id } })).state).toBe("waiting");
});

it("applies a returning game and a live update immediately, refusing stale state, changes and unreviewed parts", async () => {
  await appoint();
  const game = await waiting();
  const where = { id: game.id };
  await db.gameReview.create({
    data: {
      gameId: game.id,
      pullId: game.slug,
      staffUserId: staff,
      decision: "accepted",
      decidedAt: new Date("2026-09-01T00:00Z"),
    },
  });
  expect((await checks.list(staff)).waiting[0]?.kind).toBe("back");
  expect((await checks.makerState(maker, game.slug)).waiting).toBe(
    "We're looking at it. Come back here to see when it's live.",
  );
  expect(await letIn(game)).toEqual({ says: "Waves is live." });
  await expect(
    checks.decide(pressBy(staff), game, { do: "send-back", parts: [{ part: "files", reason: "breaks" }] }),
  ).rejects.toMatchObject({ status: 409 });
  clock.advance(1000);
  const at = new Date(clock.epochMs());
  const live = await db.game.update({
    where,
    data: { heldAnswers: { about: "A wave." }, pendingSince: at, pendingPullId: game.slug, changedAt: at },
  });
  expect((await post(review, { do: "look", game: game.slug })).body).toMatchObject({
    kind: "update",
    seen: at.toISOString(),
    changes: [{ part: "about", waiting: "A wave." }],
  });
  const accept = { do: "accept", game: game.slug, seen: at.toISOString() };
  clock.advance(1000);
  const edited = await db.game.update({
    where,
    data: { heldAnswers: { about: "Two waves." }, changedAt: new Date(clock.epochMs()) },
  });
  expect((await post(review, accept)).status).toBe(409);
  await expect(checks.decide(pressBy(staff), live, { do: "take-down", reason: "Removed." })).rejects.toMatchObject({
    status: 409,
  });
  await expect(
    checks.decide(pressBy(staff), edited, { do: "send-back", parts: [{ part: "age_rating", reason: "wrong_age" }] }),
  ).rejects.toMatchObject({ status: 400 });
  expect(await db.gameReview.count()).toBe(2);
  expect(await letIn(edited, edited.changedAt!.toISOString())).toEqual({ says: "Waves's new version is live." });
  expect(await db.game.findUnique({ where })).toMatchObject({ state: "live", about: "Two waves.", heldAnswers: null });
  const again = await db.game.update({
    where,
    data: { pendingSince: at, pendingPullId: game.slug, changedAt: at, heldAnswers: { about: "Three waves." } },
  });
  await checks.decide(pressBy(staff), again, { do: "send-back", parts: [{ part: "about", reason: "ads" }] });
  expect(await checks.makerState(maker, game.slug)).toMatchObject({
    state: "live",
    accepted: null,
    fixes: [{ part: "about", reason: "Take the links and ads out of what you wrote about Waves.", fixed: false }],
  });
  expect(await db.game.findUnique({ where })).toMatchObject({ about: "Two waves.", livePullId: game.slug });
  expect((await checks.list(staff)).week.taken).toBe(0);
  expect(await db.gameReview.count({ where: { goesOutOn: { not: null } } })).toBe(0);
});

it("records a take-down once, preferring live, pending, then newest files including on a game taken off", async () => {
  await appoint();
  for (const choice of ["live", "pending", "newest"]) {
    const game = await waiting();
    const where = { id: game.id };
    const newest = game.slug + "-new";
    await db.gamePull.create({
      data: {
        gameId: game.id,
        id: newest,
        fileCount: 1,
        totalBytes: 1,
        commitSha: "b".repeat(40),
        connectHosts: [],
        pulledAt: new Date(clock.epochMs() + 1),
      },
    });
    await db.game.update({
      where,
      data: {
        state: choice === "live" ? "live" : "taken_off",
        livePullId: choice === "live" ? game.slug : null,
        pendingPullId: choice === "live" ? newest : choice === "pending" ? game.slug : null,
        pendingSince: null,
      },
    });
    const take = (reason: string) => post(review, { do: "take-down", game: game.slug, reason });
    for (const bad of [" ", "x".repeat(501)]) expect((await take(bad)).status).toBe(400);
    expect((await take(" Test reason. ")).status).toBe(200);
    expect((await take("Again.")).status).toBe(409);
    // The gate has no database, so this is how it knows.
    const { publicId } = await db.game.findUniqueOrThrow({ where });
    expect(root.files.keys()).toContain("off/" + publicId);
    expect(await db.game.findUnique({ where })).toMatchObject({
      state: "taken_down",
      stateReason: "Test reason.",
      pendingPullId: null,
    });
    expect(
      await db.gameReview.findMany({
        where: { gameId: game.id },
        select: { decision: true, pullId: true, goesOutOn: true },
      }),
    ).toEqual([{ decision: "taken_down", pullId: choice === "newest" ? newest : game.slug, goesOutOn: null }]);
  }
  expect(await checksRepository(clock, db).acceptance()).toEqual({ decided: 0, accepted: 0 });
});

it("counts once from the first effective decision, including the 90-day boundary and later yeses", async () => {
  await appoint();
  for (let n = 0; n < 21; n++) {
    const game = await waiting();
    const row = { gameId: game.id, pullId: game.slug, staffUserId: staff };
    const decidedAt = new Date(clock.epochMs() - 90 * 86400000 - Number(n === 0));
    await db.gameReview.create({ data: { ...row, decision: "sent_back", decidedAt } });
    if (n < 2) await db.gameReview.create({ data: { ...row, decision: "accepted", decidedAt: new Date(start) } });
    if (n === 19) expect(await checks.acceptance()).toBe("A person checks every game.");
  }
  expect(await checks.acceptance()).toBe("5% of games get in.");
  clock.advance(1);
  expect(await checks.acceptance()).toBe("A person checks every game.");
});

it("sends out a day while a maker with two decisions on it is deleted", async () => {
  await appoint();
  const [low, high] = [await waiting(), await waiting()].sort((a, b) => (a.id < b.id ? -1 : 1));
  // Decided in the other order, so a day that took them as they were decided would hold one while the deletion holds the other.
  for (const game of [high!, low!]) {
    await letIn(game);
    clock.advance(1000);
  }
  clock.set("2026-11-20T17:00Z");
  const at = (days: number) => new Date(clock.epochMs() + days * 86_400_000);
  await beginDeletion(db, maker, null, clock.epochMs(), at(14));
  const request = await db.deletionRequest.findFirstOrThrow({ where: { userId: maker } });
  const waits = async (count: number) => {
    for (const end = Date.now() + 5000; ; await Bun.sleep(10)) {
      const [row] = await db.$queryRaw<
        { n: number }[]
      >`SELECT count(*)::int AS n FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'`;
      if (row!.n >= count) return;
      if (Date.now() > end) throw new Error(`${row!.n} wait, not ${count}`);
    }
  };
  let both!: Promise<unknown[]>;
  await db.$transaction(
    async tx => {
      await tx.$queryRaw`SELECT id FROM "Game" WHERE id = ${high!.id} FOR UPDATE`;
      const sending = checks.sendOutDecisionDays();
      void sending.catch(() => {});
      await waits(1);
      both = Promise.all([
        sending,
        finishDeletion(db, request.id, maker, at(15), "test", [], leavers(false, clock, db).closeMoney),
      ]);
      void both.catch(() => {});
      await waits(2);
    },
    { timeout: 20_000 },
  );
  expect(await both).toEqual([[expect.stringContaining("Friday, November 20 went out")], true]);
});

it("keeps earlier days committed when a later day fails and retries just the missing day", async () => {
  await appoint();
  clock.set("2026-11-21T16:00Z");
  const game = await waiting();
  await letIn(game, game.changedAt!.toISOString());
  await db.$executeRaw`ALTER TABLE "DecisionDay" ADD CONSTRAINT stop_second CHECK (day < '2026-11-27')`;
  clock.set("2026-11-27T17:00Z");
  await expect(checks.sendOutDecisionDays()).rejects.toThrow();
  expect(await db.decisionDay.count()).toBe(1);
  expect(await db.decisionOutcome.count()).toBe(0);
  expect((await checks.makerState(maker, game.slug)).state).toBe("waiting");
  await db.$executeRaw`ALTER TABLE "DecisionDay" DROP CONSTRAINT stop_second`;
  const sent = await Promise.all([checks.sendOutDecisionDays(), checks.sendOutDecisionDays()]);
  expect(sent.flat()).toEqual(["Friday, November 27 went out: 1 got in, 0 went back."]);
  expect(await db.decisionOutcome.count()).toBe(1);
});

it("restricts API decisions to curators and resolves only the anonymous reports a moderator opened", async () => {
  const { GET, POST } = await import("../../../src/routes/api/staff/games/[slug]/+server.ts");
  const api = await import("../../../src/routes/api/staff/reports/[slug]/+server.ts");
  const game = await waiting();
  const moderator = await createUser(db);
  await appoint(moderator, "moderator");
  await appoint();
  for (const id of [staff, moderator]) await atWork(db, id, "checker");
  const url = new URL("https://example.test/");
  function run(handler: typeof GET | typeof api.GET, userId: string, body?: object) {
    const request = new Request(url, {
      method: body ? "POST" : "GET",
      headers: { origin: url.origin, "content-type": "application/json" },
      body: body && JSON.stringify(body),
    });
    return databasePerRequest(
      () => db,
      () => {},
    )({
      event: {} as never,
      resolve: async () => {
        try {
          // Everyone here is a Checker, so what stops the maker and the moderator is the check the features below staff keep.
          return await handler({
            request,
            url,
            params: { slug: game.slug },
            locals: {
              viewer: { userId },
              staff: { userId, sessionId: userId + "-staff", job: "checker", ticks: [] },
              root,
            },
          } as never);
        } catch (cause) {
          // A read refuses by throwing, as a page does, and Kit writes the answer.
          return new Response(null, { status: (cause as { status?: number }).status ?? 500 });
        }
      },
    });
  }
  for (const id of [maker, moderator]) {
    expect((await run(GET, id)).status).toBe(404);
    expect((await run(POST, id, {})).status).toBe(404);
  }
  const { version } = await (await run(GET, staff)).json();
  await played(db, { kind: "game", id: game.id }, [staff], new Date(clock.epochMs()));
  const calls = await Promise.all(
    ["accept", "send-back"].map(action =>
      run(POST, staff, {
        version,
        do: action,
        parts: [{ part: "about", reason: "something_else", note: "Add details." }],
      }),
    ),
  );
  expect(calls.map(r => r.status).sort()).toEqual([200, 409]);
  expect(await db.gameReview.count()).toBe(1);
  const row = await db.gameReport.create({
    data: {
      gameId: game.id,
      userId: maker,
      madeAt: new Date(start),
      changedAt: new Date(start),
      reason: "ads",
      note: "Pop-ups.",
    },
  });
  expect((await run(api.GET, maker)).status).toBe(404);
  const opened = await (await run(api.GET, moderator)).json();
  expect(opened.reports).toEqual([{ changedAt: start, reason: "ads", note: "Pop-ups." }]);
  expect(JSON.stringify(opened)).not.toContain(maker);
  expect(JSON.stringify(opened)).not.toContain("userId");
  await db.gameReport.update({ where: { id: row.id }, data: { note: "More pop-ups." } });
  expect((await run(api.POST, moderator, { do: "leave-up", version: opened.version })).status).toBe(409);
  expect(await db.gameReport.count()).toBe(1);
  const current = await (await run(api.GET, moderator)).json();
  expect((await run(api.POST, moderator, { do: "accept", version: current.version })).status).toBe(400);
  expect((await run(api.POST, moderator, { do: "leave-up", version: current.version })).status).toBe(200);
  expect(await db.gameReport.count()).toBe(0);
});
