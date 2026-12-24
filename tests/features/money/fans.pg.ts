import { afterAll, beforeAll, expect, it } from "bun:test";
import { bringing, fansOf } from "../../../src/features/money/store/fans.ts";
import { POST } from "../../../src/routes/api/membership/checkout/+server.ts";
import { load as link } from "../../../src/routes/join/[handle=at]/+page.server.ts";
import { load as page } from "../../../src/routes/studio/money/fans/+page.server.ts";
import { asRequest } from "../../support/books.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

// Bring a fan (spec, 5.3): whose link is whose, who counts for a maker, and what that maker is told.

let database: TestDatabase, db: TestDatabase["prisma"], made = 0;
beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
}, 60_000);
afterAll(async () => { await database?.stop(); });

const origin = "https://test.ruken.invalid", root = { auth: { production: false, baseURL: origin, secret: "" }, payments: { webhookSecret: "", apiKey: "", merchantId: "", environment: "" } };
async function person() {
  const id = "fans" + String(++made).padStart(3, "0");
  await db.user.create({ data: { id, name: "Private name", email: id + "@test.ruken.invalid", adultOn: new Date("2000-01-01"), makerPage: { create: { handle: id, name: "Page of " + id, listed: true } } } });
  return id;
}
/** Someone with a game, which is out unless it says otherwise. */
async function maker({ out = true } = {}) {
  const makerUserId = await person(), publicId = "bringfan" + [Math.floor(made / 16), made % 16].map(digit => "abcdefghijklmnop"[digit]).join("");
  const { id: gameId } = await db.game.create({ data: { publicId, slug: publicId, makerUserId, name: "A game", oneLine: "A game about a thing.", playsOn: "phone_and_computer", repoFullName: "acme/game", ageRating: "age_12" } });
  if (out) {
    const pull = await db.gamePull.create({ data: { id: crypto.randomUUID(), gameId, commitSha: "a".repeat(40), fileCount: 1, totalBytes: 10n, connectHosts: [], pulledAt: new Date("2026-01-01") } });
    await db.game.update({ where: { id: gameId }, data: { state: "live", livePullId: pull.id } });
  }
  return makerUserId;
}
const locals = (userId: string | null) => ({ viewer: userId && { userId, isMember: false }, held: null, root });
/** A press on Join free, from this maker's link or from none. */
async function join(userId: string, from?: unknown) {
  const url = new URL("/api/membership/checkout", origin), request = new Request(url, { method: "POST", headers: { origin }, body: JSON.stringify({ idempotencyKey: crypto.randomUUID(), next: "/feed", from }) });
  expect((await asRequest(db, () => Promise.resolve(POST({ request, url, locals: locals(userId) } as never)))).status).toBe(200);
}
/** The maker kept with each membership someone started, and with each checkout. */
async function kept(userId: string) {
  const select = { broughtByUserId: true, arrivalPath: true, arrivedAt: true }, where = { userId };
  const starts = await db.membershipStart.findMany({ where, select, orderBy: { startedAt: "asc" } });
  expect(await db.checkoutIntent.findMany({ where, select, orderBy: { createdAt: "asc" } })).toEqual(starts);
  return starts.map(({ broughtByUserId, arrivalPath, arrivedAt }) => broughtByUserId === null ? [arrivalPath, arrivedAt].every(said => said === null) ? null : "half" : `${broughtByUserId} ${arrivalPath}`);
}
/** Their membership ends, so that they can join again. */
const lapse = (userId: string) => db.premiumMembership.update({ where: { userId }, data: { state: "ended" } });
/** What the link's page says, or the status it answers with instead. */
const open = (handle: string, viewer: string | null = null) => asRequest<unknown>(db, () => Promise.resolve()
  .then(() => link({ params: { handle: "@" + handle }, locals: locals(viewer), parent: async () => ({ languages: ["en"] }), setHeaders: () => {} } as never))
  .then(said => (said as { from: unknown }).from));
const fans = (userId: string, clock?: TestClock) => asRequest(db, () => fansOf(userId, clock));

it("counts someone whose first membership ever starts from the link, once", async () => {
  const studio = await maker(), fan = await person();
  await join(fan, studio);
  expect(await kept(fan)).toEqual([studio + " /join"]);
  // They leave, and join again from another maker's link.
  await lapse(fan);
  const other = await maker();
  await join(fan, other);
  expect(await kept(fan)).toEqual([studio + " /join", null]);
  expect([await fans(studio), await fans(other)]).toMatchObject([{ count: 1 }, { count: 0 }]);
});

it("keeps nobody for someone who was a member already, V1's members too", async () => {
  const studio = await maker(), [before, v1] = [await person(), await person()];
  await join(before);
  await lapse(before);
  // A member who came over from V1 has a membership, and no start.
  await db.premiumMembership.create({ data: { userId: v1, plan: "monthly", state: "ended", currentPeriodEnd: new Date(0), stripeSubscriptionId: "sub_" + v1 } });
  for (const who of [before, v1]) await join(who, studio);
  expect([await kept(before), await kept(v1)]).toEqual([[null, null], [null]]);
  expect(await fans(studio)).toMatchObject({ count: 0 });
  expect([await open(studio, before), await open(studio, v1)]).toEqual([null, null]);
});

it("keeps nobody for the maker's own link, or an address that brings nobody", async () => {
  const studio = await maker(), quiet = await maker({ out: false }), down = await maker(), gone = await maker(), blocked = await maker(), fan = await person();
  await db.makerPage.update({ where: { userId: down }, data: { listed: false } });
  await db.user.update({ where: { id: gone }, data: { status: "pending_deletion" } });
  await db.personLimit.create({ data: { userId: blocked, otherId: fan, kind: "block", madeAt: new Date() } });
  await join(studio, studio);
  expect(await kept(studio)).toEqual([null]);
  for (const from of ["nobody-here", quiet, down, gone, blocked, "@" + studio, "a\u0000b", "x".repeat(400), 7, { handle: studio }]) {
    const who = from === blocked ? fan : await person();
    await join(who, from);
    expect(await kept(who), String(from)).toEqual([null]);
  }
});

it("names the maker on the page only when joining from there counts for them", async () => {
  const studio = await maker(), quiet = await maker({ out: false }), fan = await person(), name = "Page of " + studio;
  const says = { handle: studio, line: `You're joining from ${name}'s link.`, pays: `Once you pay for a membership, half of what you add to the makers' pool goes to ${name} for 12 months. It costs you nothing extra.` };
  // The whole of it, so an id or a private name could not slip in.
  expect([await open(studio), await open(studio, fan)]).toEqual([says, says]);
  expect([await open(studio, studio), await open(quiet), await open("nobody-here")]).toEqual([null, null, null]);
  await db.personLimit.create({ data: { userId: fan, otherId: studio, kind: "block", madeAt: new Date() } });
  expect([await open(studio, fan), await asRequest(db, () => bringing(studio, fan))]).toEqual([null, null]);
});

it("tells the maker how many and how much, and never who", async () => {
  const studio = await maker(), pay = (userId: string, at: string) => db.membershipCharge.create({ data: { userId, provider: "fake", providerPaymentId: userId + at, cents: 999, paidAt: new Date(at), periodStart: new Date(at), periodEnd: new Date(+new Date(at) + 30 * 864e5) } });
  const [first, second, free] = [await person(), await person(), await person()];
  for (const who of [first, second, free]) await join(who, studio);
  expect(await fans(studio)).toEqual({ studio: "Page of " + studio, handle: studio, count: 3, months: [], ends: null, ended: 0 });
  // Just after midnight UTC it is still the day before in Chicago.
  await pay(first, "2026-08-05T03:00:00Z");
  await pay(first, "2026-09-05T03:00:00Z");
  await pay(second, "2026-10-20T18:00:00Z");
  const line = (period: string, kind: "fan" | "fan_back", refId: string, cents: number) => db.studioLine.create({ data: { makerUserId: studio, period, kind, refId: studio + refId, cents, at: new Date() } });
  await line("2026-10", "fan", "a", 235);
  await line("2026-11", "fan", "b", 235);
  await line("2026-11", "fan", "c", 235);
  await line("2026-11", "fan_back", "a", -235);
  const at = (day: string) => fans(studio, new TestClock(day + "T18:00:00Z")), months = [{ month: "2026-11", cents: 235 }, { month: "2026-10", cents: 235 }];
  expect(await at("2026-12-10")).toEqual({ studio: "Page of " + studio, handle: studio, count: 3, months, ends: "2027-08-04", ended: 0 } as never);
  expect([await at("2027-08-03"), await at("2027-08-04"), await at("2028-01-01")]).toMatchObject([{ ends: "2027-08-04", ended: 0 }, { ends: "2027-10-20", ended: 1 }, { ends: null, ended: 2 }]);
});

it("has a page for whoever makes games, with a link that works once a game is out", async () => {
  const studio = await maker(), quiet = await maker({ out: false }), other = await person();
  const see = (userId: string | null) => asRequest<unknown>(db, () => Promise.resolve()
    .then(() => page({ url: new URL("/studio/money/fans", origin), request: new Request(origin), setHeaders: () => {}, locals: locals(userId) } as never))
    .catch((thrown: { status?: number; location?: string }) => { if (!thrown.status) throw thrown; return thrown.location ?? thrown.status; }));
  expect(await see(studio)).toMatchObject({ fans: { handle: studio, count: 0 }, paid: true });
  expect(await see(quiet)).toMatchObject({ fans: { handle: null } });
  expect([await see(other), await see(null)]).toEqual([404, "/sign-in?next=" + encodeURIComponent("/studio/money/fans")]);
});
