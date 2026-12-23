import { afterEach, beforeEach, expect, it, setDefaultTimeout } from "bun:test";
import { GAMES, seed, STUDIO_GAMES } from "../../../scripts/seed-preview.ts";
import { createChecks } from "../../../src/features/checks/checks.ts";
import { revision } from "../../../src/features/staff/case.ts";
import { rolesOf } from "../../../src/features/staff/jobs.ts";
import type { LookView } from "../../../src/features/staff/staff.browser.ts";
import { createOffDecisions } from "../../../src/lib/server/ai-decisions.ts";
import { createOffWriter } from "../../../src/lib/server/ai-writer.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import type { PrismaClient } from "../../support/generated/prisma/client.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { atWork } from "../../support/press.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

// A maker asks a different person to look at a game staff sent back or took down (staff spec, section 4.3), through the
// Studio's own form action. A game that was sent back is answered in To check, and one that was taken down in the list of asks.
setDefaultTimeout(120_000);
const live = GAMES[0], maker = live.makerUserId, waiting = STUDIO_GAMES.find(({ state }) => state === "waiting")!, off = STUDIO_GAMES.find(({ state }) => state === "taken_off")!;
const origin = "http://localhost:5173", NEW_FILES = "seed-pull-new-files", DAY = 864e5, people = ["theo", "rae"] as const;
type Who = (typeof people)[number];
const root = { ai: { decisions: createOffDecisions(), writer: createOffWriter() }, files: new MemoryFileStore(), bans: { phoneKey: new Uint8Array(32) },
  play: { siteOrigin: "https://example.test", gameAddressPattern: "https://{name}.games.test", pathHost: "", passSecret: "example" } } as unknown as App.Locals["root"];
let database: TestDatabase, db: TestDatabase["prisma"], here: Record<Who, Awaited<ReturnType<typeof atWork>>>;

beforeEach(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  await seed(db as unknown as PrismaClient);
  await db.staffMember.updateMany({ data: { endedAt: new Date() } });
  await db.appeal.deleteMany();
  await db.moderationNotice.deleteMany();
  here = {} as typeof here;
  for (const id of people) {
    await db.user.create({ data: { id, name: id, email: id + "@example.test", staffAssignments: { create: rolesOf("checker").map(role => ({ role })) } } });
    here[id] = await atWork(db, id, "checker");
  }
  await db.gamePull.create({ data: { id: NEW_FILES, gameId: live.id, commitSha: "c".repeat(40), fileCount: 1, totalBytes: 3, connectHosts: [], pulledAt: new Date() } });
});
afterEach(async () => { await database?.stop(); });

async function inside<T>(work: () => T | Promise<T>): Promise<T> {
  let said!: T;
  await databasePerRequest(() => db, () => {})({ event: {} as never, resolve: async () => { said = await work(); return new Response(); } });
  return said;
}
const checks = <T>(work: (checks: ReturnType<typeof createChecks>) => Promise<T>, clock?: TestClock) => inside(() => work(createChecks(root, clock)));
const gameOf = (id: string) => db.game.findUniqueOrThrow({ where: { id } });
const standing = async (slug: string) => (await checks(c => c.makerState(maker, slug))).look;
/** New files for the game that is out, sent in as its maker would. */
const sendNewFiles = () => db.game.update({ where: { id: live.id }, data: { pendingPullId: NEW_FILES, pendingSince: new Date() } });

/** Asks from the Studio, and answers the status and what went wrong. */
async function ask(slug: string, { words = "It has no ads.", who = maker, from = origin }: { words?: string; who?: string | null; from?: string } = {}) {
  const { actions } = await import("../../../src/routes/make/[game]/check/+page.server.ts"), url = new URL(`${origin}/make/${slug}/check?/look-again`);
  const body = new FormData();
  body.set("words", words);
  const request = new Request(url, { method: "POST", body, headers: { origin: from } });
  try {
    const said = await inside(() => actions["look-again"]!({ request, url, params: { game: slug }, locals: { root, viewer: who && { userId: who } }, setHeaders() {} } as never)) as { asked: true } | { status: number; data: { problem: string } };
    return "asked" in said ? [200, null] : [said.status, said.data.problem];
  } catch (thrown) {
    return [(thrown as { status: number }).status, null];
  }
}
const event = (who: Who, params: object, request?: Request) => ({ request, url: new URL(origin), params, locals: { root, viewer: { userId: who, name: who, ageBand: "adult" }, staff: here[who] } }) as never;
const json = (method: string, body: object) => new Request(origin, { method, body: JSON.stringify(body), headers: { origin, "content-type": "application/json", "Idempotency-Key": crypto.randomUUID() } });
/** A call on a game in To check. */
async function decide(who: Who, slug: string, order: object) {
  const { POST } = await import("../../../src/routes/api/staff/games/[slug]/+server.ts"), version = revision(await checks(c => c.gameForReview(who, slug)));
  return (await inside(() => POST(event(who, { slug }, json("POST", { ...order, version }))))).status;
}
const sendBack = (who: Who, part = "files", reason = "ads") => decide(who, live.slug, { do: "send-back", parts: [{ part, reason }] });
const takeDown = (who: Who, slug: string = live.slug) => decide(who, slug, { do: "take-down", reason: "It copies another game." });
async function gameCase(who: Who, slug: string = live.slug) {
  const { load } = await import("../../../src/routes/staff/games/[slug]/+page.server.ts");
  const { asked, own } = (await inside(async () => await load(event(who, { slug })) as { view: { asked: string | null; own: string | null } })).view;
  return { asked, own };
}
async function room(who: Who) {
  const { load } = await import("../../../src/routes/staff/reports/look-again/+page.server.ts");
  return (await inside(async () => await load(event(who, {})) as { view: LookView })).view.rows;
}
async function answer(who: Who, id: string, act: "change" | "keep") {
  const { PUT } = await import("../../../src/routes/api/staff/appeals/[id=id]/+server.ts");
  return (await inside(() => PUT(event(who, { id }, json("PUT", { do: act, why: "We looked at both." }))))).status;
}
const lastAsk = () => db.appeal.findFirstOrThrow({ where: { subjectKind: "game" }, orderBy: { askedAt: "desc" } });
const told = () => db.moderationNotice.findMany({ where: { userId: maker }, orderBy: { at: "asc" }, select: { kind: true, studio: true } });
const lines = (subjectId: string) => db.staffRecord.findMany({ where: { subjectId }, orderBy: { at: "asc" }, select: { action: true, actorId: true, room: true, doneAlone: true } });

it("asks once about a game that was sent back, which waits again as it is for a different person", async () => {
  await sendNewFiles();
  expect(await sendBack("theo")).toBe(200);
  const review = await db.gameReview.findFirstOrThrow({ where: { gameId: live.id, decision: "sent_back" } });
  expect(await standing(live.slug)).toBe("open");
  expect(await ask(live.slug, { words: "  It has no ads.  " })).toEqual([200, null]);
  expect(await lastAsk()).toMatchObject({ userId: maker, subjectId: review.id, words: "It has no ads.", firstCallById: "theo", decision: null });
  expect(await gameOf(live.id)).toMatchObject({ state: "live", pendingPullId: NEW_FILES, pendingSince: expect.any(Date), toFix: [] });
  expect([await standing(live.slug), await ask(live.slug)]).toEqual(["asked", [409, expect.any(String)]]);

  // It waits in To check and nowhere else. Theo reads it there and can't answer it.
  expect([await room("rae"), await answer("rae", (await lastAsk()).id, "change")]).toEqual([[], 409]);
  expect(await gameCase("theo")).toEqual({ asked: "It has no ads.", own: "first_call" });
  for (const order of [{ do: "accept" }, { do: "send-back", parts: [{ part: "files", reason: "ads" }] }, { do: "take-down", reason: "No." }])
    expect(await decide("theo", live.slug, order), order.do).toBe(404);
  expect([await told(), (await lastAsk()).decision]).toEqual([[], null]);

  expect(await gameCase("rae")).toEqual({ asked: "It has no ads.", own: null });
  expect(await decide("rae", live.slug, { do: "accept" })).toBe(200);
  expect(await gameOf(live.id)).toMatchObject({ state: "live", livePullId: NEW_FILES });
  expect(await lastAsk()).toMatchObject({ decision: "changed", decidedById: "rae", doneAlone: false });
  expect([await told(), await standing(live.slug)]).toEqual([[{ kind: "appeal_changed", studio: true }], null]);
});

it("keeps the call when a different person sends it back too, and that is a new call to ask about", async () => {
  await sendNewFiles();
  await sendBack("theo");
  await ask(live.slug);
  expect(await sendBack("rae")).toBe(200);
  expect(await lastAsk()).toMatchObject({ decision: "kept", decidedById: "rae" });
  expect([await told(), await standing(live.slug)]).toEqual([[{ kind: "appeal_kept", studio: true }], "open"]);
  expect(await ask(live.slug)).toEqual([200, null]);
  // Rae made this one, so now Theo answers.
  expect([(await gameCase("rae")).own, (await gameCase("theo")).own]).toEqual(["first_call", null]);
  expect(await db.appeal.count({ where: { subjectKind: "game" } })).toBe(2);
});

it("lets whoever sent it back answer while nobody else could, and says so", async () => {
  await sendNewFiles();
  await sendBack("theo");
  await ask(live.slug);
  await db.staffMember.update({ where: { userId: "rae" }, data: { pausedAt: new Date() } });
  expect(await gameCase("theo")).toEqual({ asked: "It has no ads.", own: null });
  expect(await decide("theo", live.slug, { do: "accept" })).toBe(200);
  expect(await lastAsk()).toMatchObject({ decision: "changed", decidedById: "theo", doneAlone: true });
  expect((await lines(live.id)).at(-1)).toMatchObject({ action: "game.let_in", doneAlone: true });
});

it("answers an ask about a new game on the day the next decision goes out", async () => {
  const clock = new TestClock(new Date().toISOString()), friday = () => { clock.advance(8 * DAY); return checks(c => c.sendOutDecisionDays(), clock); };
  expect(await decide("theo", waiting.slug, { do: "send-back", parts: [{ part: "files", reason: "ads" }] })).toBe(200);
  // Until its day it is still only waiting, so there is nothing to ask about.
  expect([await standing(waiting.slug), (await ask(waiting.slug))[0]]).toEqual([null, 409]);
  await friday();
  expect(await ask(waiting.slug)).toEqual([200, null]);
  expect((await gameOf(waiting.id)).state).toBe("waiting");
  expect(await decide("rae", waiting.slug, { do: "accept" })).toBe(200);
  expect([await told(), (await lastAsk()).decision]).toEqual([[], null]);
  await friday();
  expect((await gameOf(waiting.id)).state).toBe("live");
  expect(await lastAsk()).toMatchObject({ decision: "changed", decidedById: "rae" });
  expect(await told()).toEqual([{ kind: "appeal_changed", studio: true }]);
});

it("asks once about a game that was taken down, and a different person puts it back", async () => {
  const before = await gameOf(live.id);
  expect(await takeDown("theo")).toBe(200);
  expect(await standing(live.slug)).toBe("open");
  expect(await ask(live.slug)).toEqual([200, null]);
  expect([await standing(live.slug), (await ask(live.slug))[0], (await gameOf(live.id)).state]).toEqual(["asked", 409, "taken_down"]);
  const { id } = await lastAsk(), row = { id, kind: "game", says: "It has no ads.", reason: "It copies another game.", shown: before.name, first: { names: ["theo"] } };
  expect(await room("rae")).toMatchObject([{ ...row, seat: "second" }]);
  expect(await room("theo")).toMatchObject([{ ...row, seat: "first" }]);
  expect(await answer("theo", id, "change")).toBe(404);

  expect(await answer("rae", id, "change")).toBe(200);
  expect(await gameOf(live.id)).toMatchObject({ state: "live", stateReason: null, livePullId: before.livePullId, releasedAt: before.releasedAt });
  expect(await lastAsk()).toMatchObject({ decision: "changed", decidedById: "rae", why: "We looked at both." });
  expect((await lines(live.id)).at(-1)).toEqual({ action: "appeal.change", actorId: "rae", room: "games", doneAlone: false });
  expect([await told(), await standing(live.slug), await room("rae")]).toEqual([[{ kind: "appeal_changed", studio: true }], null, []]);
  // Taken down again, it is another decision.
  await takeDown("rae");
  expect(await ask(live.slug)).toEqual([200, null]);
});

it("leaves a game down when the call is kept, and it can't be asked about again", async () => {
  await takeDown("theo");
  await ask(live.slug);
  expect(await answer("rae", (await lastAsk()).id, "keep")).toBe(200);
  expect(await gameOf(live.id)).toMatchObject({ state: "taken_down", stateReason: "It copies another game." });
  expect([await told(), await standing(live.slug), (await ask(live.slug))[0]]).toEqual([[{ kind: "appeal_kept", studio: true }], "kept", 409]);
});

it("gives a game that has no files out back to its maker, still off Ruken", async () => {
  expect(await takeDown("theo", off.slug)).toBe(200);
  expect(await ask(off.slug)).toEqual([200, null]);
  expect(await answer("rae", (await lastAsk()).id, "change")).toBe(200);
  expect(await gameOf(off.id)).toMatchObject({ state: "taken_off", stateReason: null, livePullId: null });
});

it("leaves a game its maker had taken off Ruken off, and its maker puts it back", async () => {
  await db.game.update({ where: { id: live.id }, data: { state: "taken_off" } });
  const before = await gameOf(live.id);
  expect(await takeDown("theo")).toBe(200);
  expect(await db.gameReview.findFirst({ where: { gameId: live.id, decision: "taken_down" }, select: { wasUp: true } })).toEqual({ wasUp: false });
  expect(await ask(live.slug)).toEqual([200, null]);
  expect(await room("rae")).toMatchObject([{ kind: "game", wasOff: true }]);
  expect(await answer("rae", (await lastAsk()).id, "change")).toBe(200);
  expect(await gameOf(live.id)).toMatchObject({ state: "taken_off", stateReason: null, livePullId: before.livePullId });
});

it("puts back a game that was taken down before Ruken kept whether it was live", async () => {
  expect(await takeDown("theo")).toBe(200);
  const review = await db.gameReview.findFirstOrThrow({ where: { gameId: live.id, decision: "taken_down", wasUp: true }, omit: { id: true, wasUp: true } });
  // A review is never changed, so an older one is one more, and the newest is the one that counts.
  await db.gameReview.create({ data: { ...review, createdAt: new Date(review.createdAt.getTime() + 1000) } });
  expect(await ask(live.slug)).toEqual([200, null]);
  expect(await room("rae")).toMatchObject([{ kind: "game", wasOff: false }]);
  expect(await answer("rae", (await lastAsk()).id, "change")).toBe(200);
  expect((await gameOf(live.id)).state).toBe("live");
});

it("answers an open ask about a send-back when the game is taken down instead", async () => {
  await sendNewFiles();
  await sendBack("theo");
  await ask(live.slug);
  expect(await takeDown("rae")).toBe(200);
  expect(await db.appeal.findFirstOrThrow({ where: { subjectKind: "game" } })).toMatchObject({ decision: "kept", decidedById: "rae" });
  // The take-down is a new call.
  expect(await standing(live.slug)).toBe("open");
});

it("has nothing to ask about a refused picture for the game's page, whose file is gone", async () => {
  await sendNewFiles();
  await db.game.update({ where: { id: live.id }, data: { heldBannerKey: `pictures/${live.publicId}/${"b".repeat(16)}.png` } });
  expect(await sendBack("theo", "page_look", "not_allowed")).toBe(200);
  expect([await standing(live.slug), (await ask(live.slug))[0]]).toEqual([null, 409]);
});

it("refuses someone else's game, no words, too many, another site and a sixth ask in a day", async () => {
  await takeDown("theo");
  expect(await ask(live.slug, { who: "rae" })).toEqual([404, null]);
  expect(await ask("no-such-game")).toEqual([404, null]);
  expect(await ask(live.slug, { who: null })).toEqual([303, null]);
  expect(await ask(live.slug, { from: "https://elsewhere.test" })).toEqual([403, null]);
  for (const words of ["", "  ", "x".repeat(501), "a\0b"]) expect(await ask(live.slug, { words })).toEqual([400, expect.any(String)]);
  expect(await db.appeal.count({ where: { subjectKind: "game" } })).toBe(0);
  const both = await Promise.all([ask(live.slug), ask(live.slug)]);
  expect(both.map(([status]) => status).sort()).toEqual([200, 409]);
  for (let i = 0; i < 3; i++) expect((await ask(live.slug))[0]).toBe(409);
  expect(await ask(live.slug)).toEqual([429, expect.any(String)]);
  expect(await db.appeal.count({ where: { subjectKind: "game" } })).toBe(1);
});
