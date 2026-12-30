import { afterAll, beforeAll, expect, it, mock } from "bun:test";
import { createHmac } from "node:crypto";
import { readdirSync } from "node:fs";
import { address } from "../../support/worker.ts";
import { accessRows } from "../../../src/features/staff/repository.ts";
import { seal } from "../../../src/features/staff/seal.ts";
import { staffRoute } from "../../../src/features/staff/staff.ts";
import { codeAt } from "../../../src/features/staff/totp.ts";
import { staffSealKey } from "../../../src/lib/server/keys.ts";
import { systemClock } from "../../../src/lib/clock.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

// Every request goes through the site's own hook, with the real database behind it. Only the route's answer is made up.
const origin = "http://localhost:4173",
  secret = "ruken-synthetic-preview-accounts-only";
const key = staffSealKey(secret),
  app = new TextEncoder().encode("a secret of 20 bytes");

/** Every route on disk that is a staff one, by its id, so a room added later is held to this too. */
const ids = readdirSync("src/routes", { recursive: true, encoding: "utf8" })
  .map(path => path.replaceAll("\\", "/"))
  .filter(path => /(?:^|\/)\+(?:page|server|page\.server)\.(?:ts|svelte)$/.test(path))
  .map(path => "/" + path.slice(0, path.lastIndexOf("/")))
  .filter((id, at, all) => all.indexOf(id) === at && /^\/(?:api\/)?(?:\([^)]*\)\/)*staff(?:\/|$)/.test(id));
const behind = ids.filter(id => id !== "/staff/sign-in");
// With no routes, every check below that runs once for each of them would pass by not running.
if (behind.length === 0) throw new Error("Found no staff routes in src/routes");

const siteClient = "../../../src/lib/server/generated/prisma/client.ts",
  built = { ...(await import(siteClient)) };
let database: TestDatabase, db: TestDatabase["prisma"];
/** Kit keeps the request in a store of its own while its hooks run. This is how it fills it, and it has no types. */
let withRequest: <T>(store: object, work: () => T) => T;
let handle: typeof import("../../../src/hooks.server.ts").handle;
const tokens: Record<string, string> = {};

beforeAll(async () => {
  mock.module("$app/env", () => ({ version: "test" }));
  // The hook opens its own client, and the site's is built for the Worker. Only the class changes, and it is put back.
  const { PrismaClient } = await import("../../support/generated/prisma/client.ts");
  mock.module(siteClient, () => ({ ...built, PrismaClient }));
  ({ handle } = await import("../../../src/hooks.server.ts"));
  ({ with_request_store: withRequest } = await import("@sveltejs/kit/internal/server" as string));
  database = await startTestDatabase();
  db = database.prisma;
  const at = new Date(),
    rows = accessRows(systemClock, db);
  for (const id of ["member", "role", "checker", "left"]) {
    const onStaff = id === "checker" || id === "left";
    await db.user.create({
      data: {
        id,
        name: id,
        email: id + "@example.test",
        sessions: { create: { id: id + "-session", token: id, expiresAt: new Date(at.getTime() + 864e5) } },
        ...(id === "role" && { staffAssignments: { create: { role: "curator" } } }),
        ...(onStaff && {
          staffMember: { create: { job: "checker", addedAt: at, addedById: "owner" } },
          staffCodeApp: { create: { ...(await seal(key, id, app)), confirmedAt: at, madeAt: at } },
        }),
      },
    });
    if (!onStaff) continue;
    const result = await rows.signIn(id, id + "-session", await codeAt(app, Date.now()), key);
    if (result.outcome !== "in") throw new Error(result.outcome);
    tokens[id] = result.token;
  }
  await db.staffMember.update({ where: { userId: "left" }, data: { endedAt: at } });
}, 60_000);
afterAll(async () => {
  mock.module(siteClient, () => built);
  await database?.stop();
});

type Visit = {
  who?: string;
  token?: string;
  method?: string;
  data?: boolean;
  answer?: number;
  headers?: Record<string, string>;
};
/** What the hook answers, and whether the route itself ever ran. */
async function visit(id: string, { who, token, method = "GET", data = false, answer = 200, headers = {} }: Visit = {}) {
  const url = new URL(origin + id.replace(/\/\([^)]*\)/g, "").replace(/\[[^\]]+\]/g, "any"));
  const jar = new Map(token ? [["rk_staff", token]] : []);
  if (who) jar.set("rk_session", who + "." + createHmac("sha256", secret).update(who).digest("base64"));
  const cookie = [...jar].map(([name, value]) => name + "=" + encodeURIComponent(value)).join("; ");
  let ran: App.Locals | undefined;
  const event = {
    url,
    route: { id },
    isDataRequest: data,
    locals: {},
    cookies: {
      get: (name: string) => jar.get(name),
      set() {},
      delete() {},
      parse: (line: string) => ({ name: line.split("=")[0] }),
    },
    request: new Request(url, {
      method,
      headers: { ...(cookie && { cookie }), ...(method !== "GET" && { origin }), ...headers },
    }),
  };
  const resolve = async ({ locals }: { locals: App.Locals }) => {
    ran = locals;
    return new Response("a staff screen", { status: answer });
  };
  const tracing = { record_span: ({ fn }: { fn: (span: unknown) => unknown }) => fn({}) };
  // Kit's own `resolve` would add the cookies set on the way, so only an answer the hook makes itself has any here.
  const response = await address.run(database.url, () =>
    withRequest({ event, state: { tracing } }, () => handle({ event, resolve } as never)),
  );
  return { status: response.status, body: await response.text(), ran, headers: response.headers };
}

it("reads every staff route on disk", () => {
  expect(ids).toEqual(
    expect.arrayContaining([
      "/staff",
      "/staff/sign-in",
      "/staff/games/[slug]",
      "/staff/reports",
      "/api/staff/games/[slug]",
      "/api/staff/help/[message=id]",
    ]),
  );
  expect(ids.map(staffRoute)).not.toContain(null);
  for (const id of ["/staffing", "/api/staffing", "/g/staff", "/me", "/feed", null]) expect(staffRoute(id)).toBeNull();
  expect(["/(rooms)/staff/desk", "/staff/(rooms)/desk", "/staff/sign-in/more"].map(staffRoute)).toEqual([
    "page",
    "page",
    "page",
  ]);
});

it.each(behind)(
  "%s gives a stranger a 404, whatever the route itself would say",
  async id => {
    const api = id.startsWith("/api/");
    for (const who of [undefined, "member"]) {
      for (const over of [{}, { method: "POST" }, { data: true }, { token: tokens.checker! }, { method: "HEAD" }]) {
        const { status, body, headers } = await visit(id, { who, ...over });
        expect([status, body]).toEqual([404, ""]);
        expect(headers.get("cache-control")).toBe("private, no-store");
        expect(headers.get("x-robots-tag")).toBe("noindex");
      }
      // A page's own 404 is the site's, so it goes through as it is.
      const missing = await visit(id, { who, answer: 404 });
      expect([missing.status, missing.body, !!missing.ran]).toEqual(
        api ? [404, "", false] : [404, "a staff screen", true],
      );
    }
  },
  60_000,
);

it.each(behind)(
  "%s sends staff with no staff session to the door",
  async id => {
    const refused = [
      { who: "role" },
      { who: "checker" },
      { who: "role", token: tokens.checker! },
      { who: "checker", token: "made up" },
      { who: "checker", token: tokens.left! },
      { who: "left", token: tokens.left! },
      { who: "checker", method: "POST" },
    ];
    for (const each of refused) {
      const { status, body, ran, headers } = await visit(id, each);
      expect([status, body, ran]).toEqual([id.startsWith("/api/") ? 401 : 303, "", undefined]);
      expect(headers.get("location")).toBe(id.startsWith("/api/") ? null : "/staff/sign-in");
      expect(headers.get("cache-control")).toBe("private, no-store");
    }
  },
  60_000,
);

it.each(behind)(
  "%s opens for a staff session",
  async id => {
    const { status, ran, headers } = await visit(id, { who: "checker", token: tokens.checker! });
    expect(status).toBe(200);
    expect(ran?.staff).toMatchObject({ userId: "checker", job: "checker", ticks: [], firstWeek: true, solo: true });
    expect(headers.get("cache-control")).toBe("private, no-store");
    expect(headers.get("x-robots-tag")).toBe("noindex");
  },
  60_000,
);

it("opens the door to anyone, and knows a staff session elsewhere without holding the site back", async () => {
  for (const who of [undefined, "member", "role", "left"]) {
    const { status, ran, headers } = await visit("/staff/sign-in", { who });
    expect([status, ran?.staff]).toEqual([200, null]);
    expect(headers.get("cache-control")).toBe("private, no-store");
    expect(headers.get("x-robots-tag")).toBe("noindex");
  }
  const { seenAt } = await db.staffSession.findFirstOrThrow({ where: { userId: "checker" } });
  const feed = await visit("/feed", { who: "checker", token: tokens.checker! });
  expect(feed.ran?.staff).toMatchObject({ job: "checker" });
  expect(feed.headers.get("cache-control")).toBeNull();
  expect((await db.staffSession.findFirstOrThrow({ where: { userId: "checker" } })).seenAt).toEqual(seenAt);
  // The same cookie with nobody signed in is nothing.
  expect((await visit("/feed", { token: tokens.checker! })).ran?.staff).toBeNull();
}, 60_000);

it("keeps the member signed in when it sends them to the door", async () => {
  // A day old, so this request extends the session and hands back a new cookie.
  await db.session.update({ where: { id: "role-session" }, data: { expiresAt: new Date(Date.now() + 864e5) } });
  const { status, headers } = await visit("/staff", { who: "role" });
  expect([status, headers.getSetCookie()]).toEqual([303, [expect.stringMatching(/^rk_session=role\..+HttpOnly/i)]]);
}, 60_000);

it("sends a suspended person to their one page from every other, and reads them as signed out everywhere", async () => {
  const at = new Date(),
    until = new Date(at.getTime() + 7 * 864e5);
  // A staff session that was live a moment ago is planted with them. The door must read the suspension first.
  const hold = await db.accountHold.create({
    data: { userId: "checker", kind: "days", reason: "scam", fromAt: at, until, madeById: "owner" },
  });
  const held = { who: "checker", token: tokens.checker! };
  try {
    for (const id of [
      "/feed",
      "/",
      "/me",
      "/me/link",
      "/g/[slug]",
      "/[handle=at]",
      "/make",
      "/make/[game]",
      "/settings",
      "/play/[slug]",
      "/about",
      "/sign-in",
      "/parent/[token]",
      ...ids.filter(id => !id.startsWith("/api/")),
    ]) {
      for (const over of [{}, { data: true }, { method: "POST" }]) {
        const { status, body, ran, headers } = await visit(id, { ...held, ...over });
        expect([status, body, ran, headers.get("location"), headers.get("cache-control")], id).toEqual([
          303,
          "",
          undefined,
          "/held",
          "private, no-store",
        ]);
      }
    }
    // A form the page sends by itself reads JSON, so its way to the one page is in there.
    const sent = await visit("/make/page/[room]", {
      ...held,
      method: "POST",
      headers: { "x-sveltekit-action": "true" },
    });
    expect([sent.status, JSON.parse(sent.body), sent.ran, sent.headers.get("cache-control")]).toEqual([
      200,
      { type: "redirect", status: 303, location: "/held" },
      undefined,
      "private, no-store",
    ]);
    for (const id of [
      "/held",
      "/help",
      "/help/[article=article]",
      "/help/topic/[topic=topic]",
      "/terms",
      "/privacy",
      "/cookies",
      "/legal/maker-agreement",
      "/sign-out",
      "/api/feed",
      "/api/auth/[...path]",
      "/health",
      "/media/[...path]",
    ]) {
      const { status, ran } = await visit(id, held);
      expect([status, ran?.viewer, ran?.staff, ran?.pendingDeletion, ran?.choiceOf], id).toEqual([
        200,
        null,
        null,
        null,
        "checker",
      ]);
      expect(ran?.held).toEqual({ userId: "checker", sessionId: "checker-session", held: { reason: "scam", until } });
    }
    for (const id of ids.filter(id => id.startsWith("/api/")))
      expect((await visit(id, { ...held, method: "POST" })).status, id).toBe(404);
    // The one that ends last is the one that counts, whichever came first.
    await db.accountHold.create({
      data: {
        userId: "checker",
        kind: "days",
        reason: "other",
        fromAt: at,
        until: new Date(at.getTime() + 864e5),
        madeById: "owner",
      },
    });
    expect((await visit("/held", held)).ran?.held?.held).toEqual({ reason: "scam", until });
  } finally {
    await db.accountHold.updateMany({ where: { userId: "checker" }, data: { liftedAt: at, liftedById: "owner" } });
  }
  expect(hold.liftedAt).toBeNull();
  // Lifted, the same session and the same staff cookie are good on the next request.
  const back = await visit("/feed", held);
  expect([back.status, back.ran?.viewer?.userId, back.ran?.staff?.job, back.ran?.held]).toEqual([
    200,
    "checker",
    "checker",
    null,
  ]);
}, 60_000);

it("lets a suspended person back in the moment the suspension ends", async () => {
  const at = Date.now();
  await db.accountHold.create({
    data: {
      userId: "member",
      kind: "days",
      reason: "other",
      fromAt: new Date(at - 864e5),
      until: new Date(at - 1),
      madeById: "owner",
    },
  });
  const { status, ran } = await visit("/feed", { who: "member" });
  expect([status, ran?.viewer?.userId, ran?.held]).toEqual([200, "member", null]);
}, 60_000);

it("closes the staff pages the moment the person signs out of Ruken", async () => {
  await db.session.delete({ where: { id: "checker-session" } });
  expect((await visit("/staff", { who: "checker", token: tokens.checker! })).status).toBe(404);
  await db.session.create({
    data: { id: "again", userId: "checker", token: "again", expiresAt: new Date(Date.now() + 864e5) },
  });
  const jar = await visit("/staff", { who: "again", token: tokens.checker! });
  expect([jar.status, jar.headers.get("location")]).toEqual([303, "/staff/sign-in"]);
}, 60_000);
