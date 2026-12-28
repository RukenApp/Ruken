// Who someone is at each address once they are on a studio's team: through the site's own hook, and with a computer's key.
import { afterAll, beforeAll, expect, it, mock } from "bun:test";
import { createHmac } from "node:crypto";
import { sha256 } from "../../../src/features/accounts/computer-keys.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { load as numbersPage } from "../../../src/routes/make/[game]/numbers/+page.server.ts";
import { GET as list } from "../../../src/routes/api/v1/games/+server.ts";
import { DELETE as throwAway, GET as read } from "../../../src/routes/api/v1/games/[game]/+server.ts";
import { GET as numbers } from "../../../src/routes/api/v1/games/[game]/numbers/+server.ts";
import { GET as github } from "../../../src/routes/api/v1/github/+server.ts";
import { booksIn } from "../../support/books.ts";
import { address } from "../../support/worker.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

const origin = "http://localhost:4173", secret = "ruken-synthetic-preview-accounts-only";
const siteClient = "../../../src/lib/server/generated/prisma/client.ts", built = { ...await import(siteClient) };
/** A key as a computer keeps it: 52 letters after its mark. */
const keyOf = (who: string) => "rk_" + who.padEnd(52, "a");
let database: TestDatabase, db: TestDatabase["prisma"];
/** Kit keeps the request in a store of its own while its hooks run. This is how it fills it, and it has no types. */
let withRequest: <T>(store: object, work: () => T) => T;
let handle: typeof import("../../../src/hooks.server.ts").handle;

beforeAll(async () => {
  mock.module("$app/env", () => ({ version: "test" }));
  // The hook opens its own client, and the site's is built for the Worker. Only the class changes, and it is put back.
  const { PrismaClient } = await import("../../support/generated/prisma/client.ts");
  mock.module(siteClient, () => ({ ...built, PrismaClient }));
  ({ handle } = await import("../../../src/hooks.server.ts"));
  ({ with_request_store: withRequest } = await import("@sveltejs/kit/internal/server" as string));
  database = await startTestDatabase();
  db = database.prisma;
  const at = new Date(), adultOn = new Date("2020-01-01");
  for (const id of ["mia", "leo", "stranger"]) await db.user.create({ data: { id, name: id, email: id + "@example.test", adultOn, makerPage: { create: { handle: id, name: id, listed: true } },
    sessions: { create: { id: id + "-session", token: id, expiresAt: new Date(at.getTime() + 864e5) } }, computerKeys: { create: { name: "Laptop", keyHash: sha256(keyOf(id)) } } } });
  await db.user.create({ data: { id: "fern", name: "Fern", email: "studio-fern@studio.invalid", adultOn, makerPage: { create: { handle: "fern", name: "Fern", listed: true } }, studio: { create: { startedAt: at } } } });
  await db.studioMember.createMany({ data: [{ userId: "mia", role: "owner" as const }, { userId: "leo", role: "numbers" as const }].map(row => ({ ...row, studioId: "fern", joinedAt: at, working: true })) });
  for (const [slug, makerUserId] of [["moss-run", "fern"], ["leos-own", "leo"]] as const) await db.game.create({ data: { publicId: slug.replace("-", "") + "abc", slug, makerUserId, name: slug } });
}, 60_000);
afterAll(async () => {
  mock.module(siteClient, () => built);
  await database?.stop();
});

type Visit = { method?: string; path?: string; game?: string; load?: (event: never) => unknown };
/** What the hook answers, and who the address was opened as. */
async function visit(who: string, id: string, { method = "GET", path, game = "moss-run", load }: Visit = {}) {
  const url = new URL(origin + (path ?? id.replace("[game]", game)));
  const jar = new Map([["rk_session", who + "." + createHmac("sha256", secret).update(who).digest("base64")]]);
  let ran: App.Locals | undefined, data: unknown;
  const event = {
    url, route: { id }, params: id.includes("[game]") ? { game } : {}, isDataRequest: url.pathname.endsWith("/__data.json"), locals: {} as App.Locals, setHeaders() {},
    cookies: { get: (name: string) => jar.get(name), set() {}, delete() {}, parse: (line: string) => ({ name: line.split("=")[0] }) },
    request: new Request(url, { method, headers: { cookie: "rk_session=" + encodeURIComponent(jar.get("rk_session")!), ...(method !== "GET" && { origin }) } }),
  };
  const resolve = async () => {
    ran = event.locals;
    data = await load?.(event as never);
    return new Response("opened");
  };
  const tracing = { record_span: ({ fn }: { fn: (span: unknown) => unknown }) => fn({}) };
  const answered = await address.run(database.url, async () => withRequest({ event, state: { tracing } }, () => handle({ event, resolve } as never)))
    .catch((thrown: { status?: number; location?: string }) => { if (thrown.status !== 303) throw thrown; return thrown; });
  const to = answered instanceof Response ? answered.headers.get("location") : answered.location;
  return { status: answered.status, to, as: ran?.viewer?.userId, person: ran?.person?.userId, studio: ran?.studio?.id, data };
}

it("opens the Studio's addresses as the studio for its Owner, and everything else as themselves", async () => {
  for (const [id, over] of [["/make", {}], ["/make/new", {}], ["/make/page", {}], ["/make/[game]/store", {}], ["/api/make/[game]/state", { method: "POST" }], ["/make/[game]/numbers", { path: "/make/moss-run/numbers/__data.json" }]] as const)
    expect(await visit("mia", id, over), id).toMatchObject({ status: 200, as: "fern", person: "mia", studio: "fern" });
  for (const id of ["/feed", "/inbox", "/settings", "/studio/money", "/make/github/callback"]) expect(await visit("mia", id), id).toMatchObject({ status: 200, as: "mia", person: "mia", studio: undefined });
  // A stranger is only ever themselves, whatever they ask for.
  expect(await visit("stranger", "/make/[game]/store")).toMatchObject({ as: "stranger", studio: undefined });
});

it("lets someone who sees numbers read those, and leads every other address back", async () => {
  for (const id of ["/make", "/make/[game]", "/make/[game]/numbers", "/make/[game]/reviews"]) expect(await visit("leo", id), id).toMatchObject({ status: 200, as: "fern", person: "leo" });
  for (const [id, to] of [["/make/new", "/make"], ["/make/page", "/make"], ["/make/inbox", "/make"], ["/make/[game]/store", "/make/moss-run"], ["/make/[game]/[question=question]", "/make/moss-run"]] as const) {
    expect(await visit("leo", id, { path: id.replace("[game]", "moss-run").replace("[question=question]", "name") }), id).toMatchObject({ status: 303, to, as: undefined });
    expect(await visit("leo", id, { path: id.replace("[game]", "moss-run").replace("[question=question]", "name") + "/__data.json" }), id).toMatchObject({ status: 303, to, as: undefined });
  }
  // A form on a page they may read, and every API that changes something.
  expect(await visit("leo", "/make/[game]/numbers", { method: "POST" })).toMatchObject({ status: 303, as: undefined });
  for (const [id, method] of [["/api/make/[game]/state", "POST"], ["/api/make/[game]/reviews", "PUT"], ["/api/inbox/studio", "GET"]] as const)
    expect(await visit("leo", id, { method }), id).toMatchObject({ status: 403, as: undefined });
});

it("leaves someone's own games to them while they work in a studio", async () => {
  expect(await visit("leo", "/make/[game]/store", { game: "leos-own" })).toMatchObject({ status: 200, as: "leo" });
  expect(await visit("leo", "/make/github", { path: "/make/github?game=leos-own" })).toMatchObject({ status: 200, as: "leo" });
  // GitHub sends them back without the game. What it was for is sealed in what comes back.
  expect(await visit("leo", "/make/github/callback")).toMatchObject({ status: 200, as: "leo", person: "leo" });
});

it("never gives what a game earned to someone who sees numbers", async () => {
  const books = booksIn(db), id = await books.game("fern"), at = new Date(Date.now() - 864e5), period = at.toISOString().slice(0, 7);
  const sale = await books.sale(id, "fern", at.toISOString());
  await db.ledgerPeriod.createMany({ data: [{ period }], skipDuplicates: true });
  await db.moneyIn.create({ data: { kind: "extra", sourceId: sale, paymentId: "in-" + sale, gameId: id, makerUserId: "fern", period, cents: 499, taxCents: 0, feeCents: 44, makersCents: 319, rukenCents: 136, rules: 1, at } });
  const load = numbersPage as never, owner = await visit("mia", "/make/[game]/numbers", { game: id, load }), looker = await visit("leo", "/make/[game]/numbers", { game: id, load });
  expect(owner.data).toMatchObject({ looks: false, earned: { cents: 319 }, made: { extras: [{ cents: 319 }] } });
  expect(looker.data).toMatchObject({ looks: true, earned: null, made: null });
});

it("holds a computer's key to the same", async () => {
  type Handler = (event: never) => Response | Promise<Response>;
  const root = { opensAt: null, auth: { production: false, secret, baseURL: origin }, files: {}, services: {} };
  const inside = databasePerRequest(() => db as never, () => {});
  const call = async (who: string, id: string, run: unknown, method = "GET", game = "moss-run") => {
    const url = new URL(origin + id.replace("[game]", game)), request = new Request(url, { method, headers: { authorization: "Bearer " + keyOf(who) } });
    const response = await inside({ event: {} as never, resolve: async () => (run as Handler)({ url, request, route: { id }, params: id.includes("[game]") ? { game } : {}, locals: { root } } as never) });
    return { status: response.status, body: await response.text() };
  };
  const one = "/api/v1/games/[game]", rows = one + "/numbers";
  expect(JSON.parse((await call("mia", "/api/v1/games", list)).body)).toMatchObject({ games: expect.arrayContaining([expect.objectContaining({ game: "moss-run" })]) });
  expect((await call("mia", one, read)).status).toBe(200);
  expect(JSON.parse((await call("leo", "/api/v1/games", list)).body)).toMatchObject({ games: expect.arrayContaining([expect.objectContaining({ game: "moss-run" })]) });
  expect((await call("leo", rows, numbers)).status).toBe(200);
  // The whole of a game holds drafts and what Ruken said about it, which the pages don't show them either.
  for (const [run, method] of [[read, "GET"], [throwAway, "DELETE"]] as const) {
    const { status, body } = await call("leo", one, run, method);
    expect([status, body]).toEqual([403, expect.stringContaining("only see numbers")]);
  }
  expect((await call("leo", one, read, "GET", "leos-own")).status).toBe(200);
  // Which GitHub is connected is about their own.
  expect((await call("leo", "/api/v1/github", github)).status).not.toBe(403);
  expect((await call("stranger", rows, numbers)).status).toBe(404);
  // Made less, and then let go, each holds from the next request on.
  await db.studioMember.update({ where: { studioId_userId: { studioId: "fern", userId: "mia" } }, data: { role: "numbers" } });
  expect((await call("mia", one, throwAway, "DELETE")).status).toBe(403);
  await db.studioMember.deleteMany({ where: { userId: "mia" } });
  expect((await call("mia", rows, numbers)).status).toBe(404);
  expect(await visit("mia", "/make/[game]/numbers")).toMatchObject({ as: "mia", studio: undefined });
});
