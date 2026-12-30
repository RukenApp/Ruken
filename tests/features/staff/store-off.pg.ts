import { afterAll, beforeAll, beforeEach, expect, it, setDefaultTimeout } from "bun:test";
import { GAMES, seed } from "../../../scripts/seed-preview.ts";
import { storeId } from "../../../scripts/seed-store.ts";
import { rolesOf, type StaffJob, type Tick } from "../../../src/features/staff/jobs.ts";
import type { Reported, ReportQueue, Review } from "../../../src/features/staff/views.ts";
import { ownedCodes, storeOf } from "../../../src/features/store/store.ts";
import { createOffDecisions } from "../../../src/lib/server/ai-decisions.ts";
import { createOffWriter } from "../../../src/lib/server/ai-writer.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import type { PrismaClient } from "../../support/generated/prisma/client.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { atWork } from "../../support/press.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

// One game's store, turned off by staff (store spec, section 8). Who may press it, on whose case, and its lines are in presses.pg.ts.
setDefaultTimeout(60_000);
const origin = "https://example.test",
  slug = "test-store-frog",
  gameId = "seed-store-frog",
  buyer = storeId("buyer");
let database: TestDatabase, db: TestDatabase["prisma"];
const rootIn = (production: boolean) => ({
  ai: { decisions: createOffDecisions(), writer: createOffWriter() },
  askDatabase: async () => {},
  files: new MemoryFileStore(),
  play: { siteOrigin: origin, gameAddressPattern: "https://{name}.games.test", pathHost: "", passSecret: "example" },
  pictures: { name: "off" },
  links: { name: "local" },
  looks: { postLockSince: null },
  auth: { baseURL: origin, secret: "test-secret-long-enough-for-better-auth", production },
});
type Who = { id: string; job?: StaffJob; ticks?: Tick[]; production?: boolean };
const checker: Who = { id: "job-checker", job: "checker" },
  helper: Who = { id: "job-help", job: "help", ticks: ["to_check"] };
/** Decides reports, and checks no game. */
const safety: Who = { id: "job-safety", job: "help", ticks: ["safety"] };

const inside = (work: () => Promise<Response>) =>
  databasePerRequest(
    () => db,
    () => {},
  )({ event: {} as never, resolve: work });
function eventOf({ id: userId, job, ticks = [], production = false }: Who, params: object, body?: object) {
  const url = new URL(origin),
    request = new Request(
      url,
      body && {
        method: "POST",
        body: JSON.stringify(body),
        headers: { origin, "content-type": "application/json", "Idempotency-Key": crypto.randomUUID() },
      },
    );
  return {
    request,
    url,
    params,
    locals: {
      root: rootIn(production),
      viewer: { userId, ageBand: "adult", isMember: true },
      staff: job && { userId, sessionId: userId + "-staff", job, ticks, firstWeek: false, solo: false },
    },
  } as never;
}
const page = async (who = checker, game = slug) => {
  const { load } = await import("../../../src/routes/staff/games/[slug]/+page.server.ts");
  return (
    (await (await inside(async () => Response.json(await load(eventOf(who, { slug: game }))))).json()) as {
      view: Review;
    }
  ).view;
};
const reportsPage = async (who: Who) => {
  const { load } = await import("../../../src/routes/staff/reports/[slug]/+page.server.ts");
  return (
    (await (await inside(async () => Response.json(await load(eventOf(who, { slug }))))).json()) as { view: Reported }
  ).view;
};
const listed = async (who: Who) => {
  const { load } = await import("../../../src/routes/staff/reports/+page.server.ts");
  return (
    (await (await inside(async () => Response.json(await load(eventOf(who, {}))))).json()) as { view: ReportQueue }
  ).view.stores;
};
const press = async (body: object, who = checker, game = slug) => {
  const { POST } = await import("../../../src/routes/api/staff/games/[slug]/store/+server.ts");
  return inside(async () => POST(eventOf(who, { slug: game }, body)));
};
const buy = async (extra: string) => {
  const { POST } = await import("../../../src/routes/api/extras/[extra=id]/buy/+server.ts");
  return (
    await inside(async () =>
      POST(eventOf({ id: buyer }, { extra: storeId(extra) }, { method: "card", token: "fake-card", version: 1 })),
    )
  ).json();
};
const isOff = () => db.gameStoreOff.findUnique({ where: { gameId } });
/** The lines before this test. A line can never be deleted. */
let before: string[] = [];
const lines = () =>
  db.staffRecord.findMany({
    where: { action: { startsWith: "game.store_" }, id: { notIn: before } },
    orderBy: { at: "asc" },
    select: { action: true, actorId: true, subjectId: true, why: true },
  });

beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  await seed(db as unknown as PrismaClient);
  for (const { id, job, ticks } of [checker, helper, safety]) {
    await db.user.create({
      data: {
        id,
        name: id,
        email: id + "@example.test",
        staffAssignments: { create: rolesOf(job!, ticks).map(role => ({ role })) },
      },
    });
    await atWork(db, id, job!, ticks);
  }
});
beforeEach(async () => {
  await db.gameStoreOff.deleteMany();
  before = (await db.staffRecord.findMany({ select: { id: true } })).map(({ id }) => id);
});
afterAll(async () => {
  await database?.stop();
});

it("sells nothing of one game while its store is off, leaves what was bought, and sells again once it is on", async () => {
  expect((await page()).store).toEqual({ maker: expect.any(String), off: null, can: true });
  const off = await press({ off: true, why: " Reports say it never unlocks. " });
  const now = { off: { by: "job-checker", at: expect.any(String), why: "Reports say it never unlocks." } };
  const said = await off.json();
  expect([off.status, said]).toEqual([200, now]);
  expect((await page()).store).toEqual({ maker: expect.any(String), ...now, can: true });

  expect(await buy("hats")).toEqual({ state: "store-off" });
  const seen = () =>
    inside(async () =>
      Response.json({
        owned: await ownedCodes(buyer, gameId),
        store: await storeOf(slug, { userId: buyer, ageBand: "adult", isMember: true } as never, {
          payments: { name: "fake" },
          paused: async () => false,
        }),
      }),
    );
  expect(await (await seen()).json()).toMatchObject({
    owned: ["frog-island"],
    store: { state: "store-off", step: "none", rows: [{ code: "frog-island", owned: true }] },
  });

  const on = await press({ off: false, at: said.off.at });
  expect([on.status, await on.json()]).toEqual([200, { off: null }]);
  expect(await (await seen()).json()).toMatchObject({ store: { state: "open" } });
  expect(await buy("hats")).toEqual({ state: "yours" });
  expect(await lines()).toEqual([
    { action: "game.store_off", actorId: "job-checker", subjectId: gameId, why: "Reports say it never unlocks." },
    { action: "game.store_on", actorId: "job-checker", subjectId: gameId, why: null },
  ]);
});

it("takes one press of two at once, and says how the store is to whoever was late", async () => {
  const both = await Promise.all(["First", "Second"].map(why => press({ off: true, why })));
  expect(both.map(({ status }) => status).sort()).toEqual([200, 409]);
  const why = (await isOff())!.why,
    late = both.find(({ status }) => status === 409)!;
  expect(await late.json()).toEqual({
    says: expect.stringContaining("Someone changed this"),
    now: { off: { by: "job-checker", at: expect.any(String), why } },
  });
  expect(await lines()).toHaveLength(1);
});

it("doesn't lift a newer stop from a page that showed an older one, and says what there is now", async () => {
  const {
    off: { at },
  } = await (await press({ off: true, why: "First" })).json();
  const newer = new Date(Date.parse(at) + 60_000);
  await db.gameStoreOff.update({ where: { gameId }, data: { why: "New reports", at: newer } });
  const late = await press({ off: false, at });
  expect([late.status, await late.json()]).toEqual([
    409,
    {
      says: expect.stringContaining("Someone changed this"),
      now: { off: { by: "job-checker", at: newer.toISOString(), why: "New reports" } },
    },
  ]);
  expect([(await isOff())!.why, await lines()]).toMatchObject(["New reports", [{ action: "game.store_off" }]]);
  expect((await press({ off: false, at: newer.toISOString() })).status).toBe(200);
});

it("wants a why to turn it off, and when it was turned off to turn it on, and keeps nothing without one", async () => {
  const at = new Date().toISOString();
  for (const body of [
    {},
    { off: false },
    { off: false, at: 1 },
    { off: false, at, why: "Because." },
    { off: true, why: "Because.", at },
    { off: true },
    { off: true, why: "  " },
    { off: true, why: 1 },
    { off: "yes", why: "Because." },
    { off: false, why: "Because." },
    { off: true, why: "Because.", more: 1 },
  ])
    expect((await press(body)).status, JSON.stringify(body)).toBe(400);
  expect((await press({ off: true, why: "Because." }, checker, "no-such-game")).status).toBe(404);
  expect([await isOff(), await lines()]).toEqual([null, []]);
});

it("shows someone who only checks games that a store is off, with no press", async () => {
  expect((await page(helper)).store).toBeNull();
  expect((await press({ off: true, why: "Because." }, helper)).status).toBe(404);
  await press({ off: true, why: "Because." });
  expect((await page(helper)).store).toMatchObject({ off: { why: "Because." }, can: false });
});

it("gives the press to someone who only decides reports, on the reports of the game", async () => {
  await db.gameReport.createMany({
    data: [{ userId: buyer, gameId, reason: "other", madeAt: new Date(), changedAt: new Date() }],
    skipDuplicates: true,
  });
  await expect(page(safety)).rejects.toMatchObject({ status: 404 });
  expect((await reportsPage(safety)).store).toEqual({ maker: expect.any(String), off: null, can: true });
  const said = await press({ off: true, why: "It never unlocks." }, safety);
  expect(said.status).toBe(200);
  expect((await reportsPage(safety)).store).toMatchObject({
    off: { by: "job-safety", why: "It never unlocks." },
    can: true,
  });
  expect((await reportsPage({ ...safety, production: true })).store).toBeNull();
  expect((await press({ off: false, at: (await said.json()).off.at }, safety)).status).toBe(200);
});

it("still opens the reports of a game whose store is off once none is left, so it can be turned on again, and decides nothing there", async () => {
  await db.gameReport.deleteMany({ where: { gameId } });
  await expect(reportsPage(safety)).rejects.toMatchObject({ status: 404 });
  const {
    off: { at },
  } = await (await press({ off: true, why: "It never unlocks." }, safety)).json();
  const { version, ...view } = await reportsPage(safety);
  expect(view).toMatchObject({ reports: [], ai: null, store: { off: { by: "job-safety" }, can: true } });
  const { POST } = await import("../../../src/routes/api/staff/reports/[slug]/+server.ts");
  for (const call of [{ do: "leave-up" }, { do: "take-down", reason: "It never unlocks." }])
    expect((await inside(async () => POST(eventOf(safety, { slug }, { ...call, version })))).status, call.do).toBe(409);
  expect((await press({ off: false, at }, safety)).status).toBe(200);
  await expect(reportsPage(safety)).rejects.toMatchObject({ status: 404 });
  expect(
    await db.staffRecord.count({
      where: { subjectId: gameId, id: { notIn: before }, action: { startsWith: "report.game." } },
    }),
  ).toBe(0);
});

it("lists the games whose store is off, the newest first, only for whoever may turn them on again", async () => {
  expect(await listed(safety)).toEqual([]);
  const other = await db.game.findUniqueOrThrow({
    where: { id: "seed-store-lap" },
    select: { slug: true, name: true },
  });
  const { name } = await db.game.findUniqueOrThrow({ where: { id: gameId } }),
    older = new Date(Date.now() - 3_600_000);
  await db.gameStoreOff.create({
    data: { gameId: "seed-store-lap", why: "Two people say so.", byId: "job-checker", at: older },
  });
  const {
    off: { at },
  } = await (await press({ off: true, why: "It never unlocks." }, safety)).json();
  const newer = { slug, name, by: "job-safety", at },
    lap = { ...other, by: "job-checker", at: older.toISOString() };
  expect(await listed(safety)).toEqual([newer, lap]);
  expect(await listed({ ...safety, production: true })).toEqual([]);
  // Whoever reported a game can't turn its store, so it isn't in their list.
  await db.gameReport.create({
    data: { userId: safety.id, gameId, reason: "other", madeAt: new Date(), changedAt: new Date() },
  });
  expect([await listed(safety), await listed(checker)]).toEqual([[lap], [newer, lap]]);
  await db.gameReport.deleteMany({ where: { userId: safety.id } });
  await press({ off: false, at }, safety);
  expect(await listed(safety)).toEqual([lap]);
});

it("has nothing to press for a game that never sold anything, or where nobody can buy, as in production", async () => {
  expect((await page(checker, GAMES[0].slug)).store).toBeNull();
  const live = { ...checker, production: true };
  expect((await page(live)).store).toBeNull();
  expect((await press({ off: true, why: "Because." }, live)).status).toBe(404);
  expect([await isOff(), await lines()]).toEqual([null, []]);
});
