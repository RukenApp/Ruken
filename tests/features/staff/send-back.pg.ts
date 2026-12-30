import { afterAll, afterEach, beforeAll, beforeEach, expect, it, setDefaultTimeout } from "bun:test";
import { GAMES, seed, STUDIO_GAMES } from "../../../scripts/seed-preview.ts";
import { createChecks } from "../../../src/features/checks/checks.ts";
import { rolesOf } from "../../../src/features/staff/jobs.ts";
import { lookAtCases } from "../../../src/features/staff/staff.ts";
import { load } from "../../../src/routes/staff/games/[slug]/+page.server.ts";
import { createFakeDecisions, type Decisions } from "../../../src/lib/server/ai-decisions.ts";
import { createOffWriter } from "../../../src/lib/server/ai-writer.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import type { PrismaClient } from "../../support/generated/prisma/client.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { atWork, played, pressBy } from "../../support/press.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

// The one thing the AI does alone to a game: an obvious no goes back to its maker, who can ask a person to look (staff spec,
// section 6.3.1). It never lets one in.
setDefaultTimeout(120_000);
const rae = "rae",
  kim = "kim",
  waiting = STUDIO_GAMES.find(({ state }) => state === "waiting")!,
  live = GAMES[0],
  maker = waiting.makerUserId;
const DAY = 86_400_000,
  ADS = "Catch stars. [clearly bad: ads]",
  NEW_FILES = "seed-pull-new-files";
let seeded: TestDatabase, database: TestDatabase, db: TestDatabase["prisma"], clock: TestClock;
const root = (decisions: Decisions) => ({
  ai: { decisions, writer: createOffWriter() },
  files: new MemoryFileStore(),
  looks: { postLockSince: null },
  play: {
    siteOrigin: "https://example.test",
    gameAddressPattern: "https://{name}.games.test",
    pathHost: "",
    passSecret: "example",
  },
});

async function inside<T>(work: () => Promise<T>, client: unknown = db): Promise<T> {
  let answer: T;
  await databasePerRequest(
    () => client as typeof db,
    () => {},
  )({
    event: {} as never,
    resolve: async () => {
      answer = await work();
      return new Response();
    },
  });
  return answer!;
}
const look = (decisions: Decisions = createFakeDecisions()) => inside(() => lookAtCases(root(decisions), clock));
const checks = <T>(work: (checks: ReturnType<typeof createChecks>) => Promise<T>) =>
  inside(() => work(createChecks(root(createFakeDecisions()), clock)));
const gameOf = (id: string) => db.game.findUniqueOrThrow({ where: { id } });
const now = () => new Date(clock.epochMs());
/** Sends the game in with these words, as its maker would. */
const sendIn = (about = ADS, id: string = waiting.id, more = {}) => {
  clock.advance(1000);
  return db.game.update({ where: { id }, data: { about, pendingSince: now(), ...more } });
};
/** New files for the game that is out. */
const sendNewFiles = () => sendIn(ADS, live.id, { pendingPullId: NEW_FILES });
const sentBack = () => db.gameReview.count({ where: { gameId: { in: [waiting.id, live.id] }, decision: "sent_back" } });
const ask = (slug: string, why = "It has no ads.", who: string = maker) => {
  clock.advance(1000);
  return checks(c => c.askAgain(who, slug, why, async () => {}));
};
const stateOf = (slug: string) => checks(c => c.makerState(maker, slug));
const notices = () => db.moderationNotice.findMany({ where: { userId: maker }, select: { kind: true, studio: true } });
const lines = (subjectId: string) =>
  db.staffRecord.findMany({
    where: { subjectId },
    orderBy: [{ at: "asc" }, { action: "asc" }],
    select: { actor: true, actorId: true, action: true, aiCallId: true, detail: true },
  });

beforeAll(async () => {
  seeded = await startTestDatabase();
  await seed(seeded.prisma as unknown as PrismaClient);
}, 60_000);
afterAll(async () => {
  await seeded?.stop();
});
beforeEach(async () => {
  database = await startTestDatabase(seeded);
  db = database.prisma;
  clock = new TestClock(new Date().toISOString());
  for (const id of [rae, kim]) {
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
  for (const table of [
    db.appeal,
    db.gameReport,
    db.pageReport,
    db.reviewReport,
    db.talkReport,
    db.helpReport,
    db.moderationNotice,
  ] as { deleteMany(): Promise<unknown> }[])
    await table.deleteMany();
  await db.gamePull.create({
    data: {
      id: NEW_FILES,
      gameId: live.id,
      commitSha: "c".repeat(40),
      fileCount: 1,
      totalBytes: 3,
      connectHosts: [],
      pulledAt: now(),
    },
  });
});
afterEach(async () => {
  await database?.stop();
});

it("sends a new game back on the next decision day, in the record as its own call, and says a machine looked", async () => {
  await sendIn();
  await look();
  const call = await db.aiCall.findFirstOrThrow({ where: { subjectId: waiting.id }, orderBy: { at: "desc" } });
  expect(
    await db.gameReview.findFirstOrThrow({ where: { gameId: waiting.id }, include: { parts: true } }),
  ).toMatchObject({
    decision: "sent_back",
    goesOutOn: expect.any(Date),
    parts: [{ part: "files", reason: "ads", note: null }],
  });
  expect(await lines(waiting.id)).toEqual([
    { actor: "ai", actorId: null, action: "ai.decide", aiCallId: call.id, detail: null },
    { actor: "system", actorId: null, action: "game.send_back", aiCallId: call.id, detail: { files: "ads" } },
  ]);
  expect(await stateOf(waiting.slug)).toMatchObject({ state: "waiting", fixes: [], byAi: false });
  expect((await checks(c => c.list(rae))).waiting.find(({ id }) => id === waiting.id)?.decided).toBe("sent back");
  // It is decided, so it is not looked at again.
  await look();
  expect(await sentBack()).toBe(1);
  clock.advance(8 * DAY);
  await checks(c => c.sendOutDecisionDays());
  expect(await stateOf(waiting.slug)).toMatchObject({
    state: "sent_back",
    byAi: true,
    fixes: [
      {
        part: "files",
        reason: "Games on Ruken can't have ads. Take them out on GitHub, then send it again.",
        fixed: false,
      },
    ],
  });
});

it("leaves the game to a person when any one thing is missing, and never lets one in", async () => {
  const stays = async () => {
    expect(await sentBack()).toBe(0);
    expect(await gameOf(waiting.id)).toMatchObject({ state: "waiting", pendingPullId: waiting.pullId });
  };
  // What else the preview has waiting is looked at first.
  await look();
  // Turned off.
  await db.staffSwitch.create({ data: { name: "ai_send_back", off: true, why: "Too eager", byId: rae, at: now() } });
  await sendIn();
  expect(await look()).toBe(1);
  await stays();
  await db.staffSwitch.deleteMany({ where: { name: "ai_send_back" } });
  // Not sure enough, not a no, or a reason a person says.
  for (const about of [
    "[maybe bad: ads]",
    "[hard to say]",
    "A fine game.",
    "[clearly bad: not_good_enough]",
    "[clearly bad]",
  ]) {
    await sendIn(about);
    expect(await look()).toBe(1);
    await stays();
  }
  // Somebody opened it to play.
  await sendIn();
  await checks(async c => c.look(pressBy(rae), await c.gameForReview(rae, waiting.slug)));
  await look();
  await stays();
  // Its maker changed it while the AI was thinking.
  await sendIn();
  await look({
    name: "fake",
    decide: async asked => {
      clock.advance(1000);
      await db.game.update({ where: { id: waiting.id }, data: { about: "No ads now.", changedAt: now() } });
      return createFakeDecisions().decide(asked);
    },
  });
  await stays();
  // Nobody is there to stand on the decision.
  await sendIn(ADS, waiting.id, { changedAt: null });
  await db.staffAssignment.deleteMany();
  await look();
  await stays();
});

it("waits for a person who is just opening the game, and then leaves it to them", async () => {
  // What else the preview has waiting is looked at first.
  await look();
  await sendIn();
  let opened!: () => void, go!: () => void;
  const written = new Promise<void>(resolve => {
      opened = resolve;
    }),
    end = new Promise<void>(resolve => {
      go = resolve;
    });
  // The person's line is written, and their press isn't over yet.
  const slowly = db.$extends({
    query: {
      staffRecord: {
        async create({ args, query }) {
          const line = await query(args);
          opened();
          await end;
          return line;
        },
      },
    },
  });
  const opening = inside(async () => {
    const c = createChecks(root(createFakeDecisions()), clock);
    return c.look(pressBy(rae), await c.gameForReview(rae, waiting.slug));
  }, slowly);
  await written;
  let done = false;
  const looking = look().finally(() => {
    done = true;
  });
  for (const until = Date.now() + 3000; !done && Date.now() < until;) {
    const [row] = await db.$queryRaw<
      { n: number }[]
    >`SELECT count(*)::int AS n FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'`;
    if (row!.n) break;
    await Bun.sleep(10);
  }
  go();
  await opening;
  expect(await looking).toBe(1);
  expect(await sentBack()).toBe(0);
});

it("keeps the call when the game can't go back, and says the look went wrong", async () => {
  await look();
  const calls = () => db.aiCall.count({ where: { subjectId: waiting.id } }),
    before = await calls();
  await sendIn();
  await db.$executeRaw`ALTER TABLE "GameReview" ADD CONSTRAINT "test_no_back" CHECK (decision <> 'sent_back') NOT VALID`;
  await expect(look()).rejects.toThrow("went wrong for 1 of 1 cases");
  expect(await calls()).toBe(before + 1);
  expect((await lines(waiting.id)).filter(({ action }) => action !== "ai.decide")).toEqual([]);
  expect(await sentBack()).toBe(0);
  // The game waits for a person.
  expect(await look()).toBe(0);
});

it("waits its turn behind a long decision day", async () => {
  await look();
  await sendIn();
  let looking!: Promise<number>;
  await db.$transaction(
    async tx => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(7340113)`;
      looking = look();
      // Longer than a transaction may take unless it says so.
      await Bun.sleep(6000);
    },
    { timeout: 30_000 },
  );
  expect(await looking).toBe(1);
  expect(await sentBack()).toBe(1);
});

it("tells a person about a decision the AI made without calling it theirs", async () => {
  await sendIn();
  await look();
  const game = await checks(c => c.gameForReview(rae, waiting.slug));
  await expect(
    checks(c => c.decide(pressBy(rae), game, { do: "accept", seen: game.changedAt?.toISOString() })),
  ).rejects.toMatchObject({
    status: 409,
    message: expect.stringMatching(/^There's already a decision on .+\. It goes out on .+\.$/),
  });
});

it("sends new files for a game that is out back at once, and leaves its live version and a change of words alone", async () => {
  await sendIn(ADS, live.id, { pendingPullId: live.pullId });
  await look();
  expect(await sentBack()).toBe(0);
  await sendNewFiles();
  await look();
  expect(await gameOf(live.id)).toMatchObject({
    state: "live",
    livePullId: live.pullId,
    pendingSince: null,
    toFix: ["files"],
  });
  expect(await stateOf(live.slug)).toMatchObject({
    state: "live",
    byAi: true,
    fixes: [{ part: "files", fixed: false }],
  });
});

it("gives the ask to a person and never sends the game back again itself", async () => {
  await sendNewFiles();
  await db.game.update({ where: { id: live.id }, data: { releasedAt: new Date("2026-12-01T18:30Z") } });
  await look();
  await ask(live.slug, "  It has no ads.  ");
  // It waits again as it was, so staff see at once what the AI found, and that the AI sent it back.
  const params = { slug: live.slug },
    staff = { userId: rae, sessionId: "rae-staff", job: "checker", ticks: [], firstWeek: false, solo: false };
  const { view } = await inside<{ view: object }>(
    () =>
      load({
        url: new URL("https://example.test"),
        params,
        locals: { root: root(createFakeDecisions()), viewer: { userId: rae, ageBand: "adult" }, staff },
      } as never) as never,
  );
  expect(view).toMatchObject({
    asked: { words: "It has no ads.", byAi: true },
    ai: { state: "sure", verdict: "no", saw: "ads" },
    rows: expect.arrayContaining([{ title: "Release day", value: "December 1, 2026 at 12:30 PM CST", before: null }]),
  });
  const review = await db.gameReview.findFirstOrThrow({ where: { gameId: live.id, decision: "sent_back" } });
  expect(await db.appeal.findFirstOrThrow({ where: { subjectId: review.id } })).toMatchObject({
    userId: maker,
    subjectKind: "game",
    words: "It has no ads.",
    firstCallById: null,
    decidedAt: null,
  });
  expect(await gameOf(live.id)).toMatchObject({
    state: "live",
    pendingPullId: NEW_FILES,
    pendingSince: now(),
    toFix: [],
  });
  // The page says a person looks, as nobody but the AI has.
  expect(await stateOf(live.slug)).toMatchObject({ byAi: true, look: "asked", fixes: [] });
  await expect(ask(live.slug)).rejects.toMatchObject({ status: 409 });
  await look();
  expect(await sentBack()).toBe(1);
  expect(await checks(c => c.asked(live.id))).toEqual({ words: "It has no ads.", byAi: true });
  // The AI still says what it found. A person decides.
  const game = await checks(c => c.gameForReview(rae, live.slug)),
    seen = game.changedAt?.toISOString();
  clock.advance(1000);
  await checks(c => c.decide(pressBy(rae), game, { do: "send-back", parts: [{ part: "files", reason: "ads" }], seen }));
  expect(await db.appeal.findFirstOrThrow({ where: { subjectId: review.id } })).toMatchObject({
    decision: "kept",
    decidedById: rae,
  });
  expect(await notices()).toEqual([{ kind: "appeal_kept", studio: true }]);
  // A person made this call, so it can be asked about too, and never by them. The AI leaves that ask alone as well.
  expect(await stateOf(live.slug)).toMatchObject({ byAi: false, look: "open", fixes: [{ part: "files" }] });
  await ask(live.slug);
  expect(await stateOf(live.slug)).toMatchObject({ byAi: false, look: "asked" });
  expect(await db.appeal.findFirstOrThrow({ where: { subjectId: { not: review.id } } })).toMatchObject({
    firstCallById: rae,
    decidedAt: null,
  });
  await look();
  expect(await sentBack()).toBe(2);
  const again = await checks(c => c.gameForReview(kim, live.slug));
  clock.advance(1000);
  await checks(c =>
    c.decide(pressBy(kim), again, {
      do: "send-back",
      parts: [{ part: "files", reason: "ads" }],
      seen: again.changedAt?.toISOString(),
    }),
  );
  // What is sent in after that is new, and the AI may look at it first again.
  await sendNewFiles();
  await look();
  expect(await sentBack()).toBe(4);
});

it("answers the ask on the day a person's yes goes out", async () => {
  await sendIn();
  await look();
  clock.advance(8 * DAY);
  await checks(c => c.sendOutDecisionDays());
  await ask(waiting.slug);
  await look();
  const game = await checks(c => c.gameForReview(rae, waiting.slug));
  await played(db, { kind: "game", id: waiting.id }, [rae], now());
  await checks(c => c.decide(pressBy(rae), game, { do: "accept", seen: game.changedAt?.toISOString() }));
  expect([await notices(), await db.appeal.count({ where: { subjectKind: "game", decidedAt: null } })]).toEqual([
    [],
    1,
  ]);
  clock.advance(8 * DAY);
  await checks(c => c.sendOutDecisionDays());
  expect((await gameOf(waiting.id)).state).toBe("live");
  expect(await notices()).toEqual([{ kind: "appeal_changed", studio: true }]);
  expect(await db.appeal.findFirstOrThrow({ where: { subjectKind: "game" } })).toMatchObject({
    decision: "changed",
    decidedById: rae,
  });
});

it("refuses an ask with no words, a second one about a call, one about somebody else's game, and a sixth in a day", async () => {
  await sendNewFiles();
  const game = await checks(c => c.gameForReview(kim, live.slug));
  clock.advance(1000);
  await checks(c =>
    c.decide(pressBy(kim), game, {
      do: "send-back",
      parts: [{ part: "files", reason: "ads" }],
      seen: game.changedAt?.toISOString(),
    }),
  );
  await expect(ask(live.slug, "  ")).rejects.toMatchObject({ status: 400 });
  await expect(ask(live.slug, "a".repeat(501))).rejects.toMatchObject({ status: 400 });
  await expect(ask(live.slug, "Why?", rae)).rejects.toMatchObject({ status: 404 });
  await ask(live.slug);
  for (let i = 0; i < 4; i++) await expect(ask(live.slug)).rejects.toMatchObject({ status: 409 });
  await expect(ask(live.slug)).rejects.toMatchObject({ status: 429 });
  expect(await db.appeal.findMany({ where: { subjectKind: "game" } })).toMatchObject([
    { userId: maker, firstCallById: kim },
  ]);
});
