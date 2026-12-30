import { afterAll, beforeAll, expect, it, mock } from "bun:test";
import { createHmac } from "node:crypto";
import { purgeDueAccounts, requestDeletion } from "../../../src/features/accounts/deletion.ts";
import { leavers } from "../../../src/features/money/store/leaving.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { asked } from "../../../src/lib/words/asked.ts";
import { spoken } from "../../../src/lib/words/every.ts";
import { addWords } from "../../../src/lib/words/languages.ts";
import { words as messages } from "../../../src/lib/words/messages/en.ts";
import { POST } from "../../../src/routes/api/accounts/settings/+server.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { TestClock } from "../../support/test-clock.ts";
import { address } from "../../support/worker.ts";
import { startTestDatabase, type TestDatabase } from "./database.ts";

// The language someone picked is kept with their account and answers them on every device. The made-up language has one folder of
// words, which is all a request needs to be answered in it here.
const origin = "http://localhost:4173",
  secret = "ruken-synthetic-preview-accounts-only";
const siteClient = "../../../src/lib/server/generated/prisma/client.ts",
  built = { ...(await import(siteClient)) };
let database: TestDatabase,
  db: TestDatabase["prisma"],
  made = 0;
/** Kit keeps the request in a store of its own while its hooks run. This is how it fills it, and it has no types. */
let withRequest: <T>(store: object, work: () => T) => T;
let handle: typeof import("../../../src/hooks.server.ts").handle;

beforeAll(async () => {
  spoken.push("zz");
  addWords({ "./messages/zz.ts": { ...messages, locale: "zz" } });
  mock.module("$app/env", () => ({ version: "test" }));
  const { PrismaClient } = await import("../../support/generated/prisma/client.ts");
  mock.module(siteClient, () => ({ ...built, PrismaClient }));
  ({ handle } = await import("../../../src/hooks.server.ts"));
  ({ with_request_store: withRequest } = await import("@sveltejs/kit/internal/server" as string));
  database = await startTestDatabase();
  db = database.prisma;
}, 60_000);
afterAll(async () => {
  spoken.splice(spoken.indexOf("zz"), 1);
  mock.module(siteClient, () => built);
  await database?.stop();
});

async function person(language: string | null = null) {
  const id = "speaker-" + ++made;
  await db.user.create({
    data: {
      id,
      name: "Mia",
      email: id + "@example.test",
      language,
      sessions: { create: { id: id + "-s", token: id, expiresAt: new Date(Date.now() + 864e5) } },
    },
  });
  return id;
}
const kept = async (id: string) =>
  (await db.user.findUniqueOrThrow({ where: { id }, select: { language: true } })).language;

/** Opens a page through the site's own hook: the language it was answered in, the page's own, and the cookie it leaves. */
async function open(who: string | null, picked?: string, wants = "") {
  const url = new URL(origin + "/settings"),
    jar = new Map(picked ? [["rk_lang", picked]] : []);
  if (who) jar.set("rk_session", who + "." + createHmac("sha256", secret).update(who).digest("base64"));
  const cookie = [...jar].map(([name, value]) => name + "=" + encodeURIComponent(value)).join("; ");
  const event = {
    url,
    route: { id: "/settings" },
    isDataRequest: false,
    locals: {} as App.Locals,
    request: new Request(url, { headers: { cookie, "accept-language": wants } }),
    cookies: {
      get: (name: string) => jar.get(name),
      set: (name: string, value: string) => {
        jar.set(name, value);
      },
      delete: (name: string) => {
        jar.delete(name);
      },
      parse: (line: string) => ({ name: line.split("=")[0] }),
    },
  };
  const resolve = async (
    _: unknown,
    { transformPageChunk }: { transformPageChunk: (input: object) => Promise<string> },
  ) => new Response(await transformPageChunk({ html: "%ruken.language% " + asked(), done: true }));
  const tracing = { record_span: ({ fn }: { fn: (span: unknown) => unknown }) => fn({}) };
  const response = await address.run(database.url, () =>
    withRequest({ event, state: { tracing } }, () => handle({ event, resolve } as never)),
  );
  const [page, said] = (await response.text()).split(" ");
  // What the rules answer with is the request's language too, also where only the account knew it. Someone sent on gets no page.
  if (page) expect(said).toBe(event.locals.root.language);
  return {
    answered: event.locals.root.language,
    page,
    cookie: jar.get("rk_lang"),
    viewer: event.locals.viewer,
    locals: event.locals,
  };
}

/** Picks one on the Language card, signed in as `who`, and as `viewer` where the request acts for somebody. */
async function press(who: string, language: unknown, viewer: object | null, set: string[][] = []) {
  const url = new URL("/api/accounts/settings", origin);
  const request = new Request(url, {
    method: "POST",
    headers: { origin },
    body: JSON.stringify({ step: "language", language }),
  });
  const locals = {
    viewer,
    choiceOf: who,
    root: { auth: { baseURL: origin, secret, production: false }, language: "en" },
  };
  const cookies = { set: (name: string, value: string) => set.push([name, value]) };
  const response = await databasePerRequest(
    () => db,
    () => {},
  )({
    event: {} as never,
    resolve: async () => POST({ request, url, locals, cookies, getClientAddress: () => "192.0.2.1" } as never),
  });
  return (await response.json()).outcome;
}

it("answers in the account's language on a browser that has another or none", async () => {
  const mia = await person("zz");
  for (const here of [undefined, "en", "zz", "gone", "en.account"]) {
    const { viewer, ...rest } = await open(mia, here);
    expect(rest, String(here)).toMatchObject({ answered: "zz", page: "zz", cookie: "zz.account" });
    // Pages get who is signed in, and no more than they did.
    expect(viewer).toMatchObject({ userId: mia });
    expect(viewer).not.toHaveProperty("language");
  }
  expect(await kept(mia)).toBe("zz");
});

it("gives an account with none the one picked in this browser, and only then", async () => {
  const mia = await person();
  expect(await open(mia)).toMatchObject({ answered: "en", cookie: undefined });
  await open(mia, "gone");
  expect(await kept(mia)).toBeNull();
  expect(await open(mia, "zz")).toMatchObject({ answered: "zz", page: "zz", cookie: "zz.account" });
  expect(await kept(mia)).toBe("zz");
  await open(mia, "en");
  expect(await kept(mia)).toBe("zz");
});

it("never gives one person's language to the next one on the same browser", async () => {
  const mia = await person("zz"),
    leo = await person();
  const { cookie } = await open(mia);
  // Signed out, the browser stays in it. Leo gets what the browser asks for, and nothing is saved for him.
  expect(await open(null, cookie)).toMatchObject({ answered: "zz" });
  expect(await open(leo, cookie)).toMatchObject({ answered: "en", page: "en", cookie: undefined });
  expect(await open(leo, "en.account", "zz")).toMatchObject({ answered: "zz", cookie: undefined });
  expect(await kept(leo)).toBeNull();
});

it("answers in English in staff rooms and to programs, whatever the browser is in", async () => {
  const said = async (path: string, id: string) => {
    const url = new URL(origin + path),
      headers = { cookie: "rk_lang=zz" };
    const event = {
      url,
      route: { id },
      isDataRequest: false,
      locals: {} as App.Locals,
      request: new Request(url, { headers }),
      cookies: {
        get: (name: string) => (name === "rk_lang" ? "zz" : undefined),
        set() {},
        delete() {},
        parse: () => ({ name: "" }),
      },
    };
    const tracing = { record_span: ({ fn }: { fn: (span: unknown) => unknown }) => fn({}) };
    return (
      await address.run(database.url, () =>
        withRequest({ event, state: { tracing } }, () =>
          handle({ event, resolve: async () => new Response(asked()) } as never),
        ),
      )
    ).text();
  };
  expect(
    await Promise.all([
      said("/settings", "/settings"),
      said("/staff/sign-in", "/staff/sign-in"),
      said("/api/v1/games", "/api/v1/games"),
      said("/jobs/github", "/jobs/github"),
    ]),
  ).toEqual(["zz", "en", "en", "en"]);
});

it("follows someone who is suspended or leaving, and hands their pages nothing new", async () => {
  const held = await person("zz"),
    leaving = await person("zz"),
    at = new Date();
  await db.accountHold.create({
    data: { userId: held, kind: "days", reason: "copied", fromAt: at, until: new Date(+at + 864e5), madeById: held },
  });
  await requestDeletion({ prisma: db, clock: new TestClock(at.toISOString()) }, leaving);
  await db.session.upsert({
    where: { id: leaving + "-s" },
    update: {},
    create: { id: leaving + "-s", token: leaving, userId: leaving, expiresAt: new Date(+at + 864e5) },
  });
  for (const [who, key] of [
    [held, "held"],
    [leaving, "pendingDeletion"],
  ] as const) {
    // Settings sends someone suspended on to their own page.
    const { locals, ...rest } = await open(who);
    expect(rest).toEqual({ answered: "zz", page: who === held ? "" : "zz", cookie: "zz.account", viewer: null });
    expect(locals[key]).toMatchObject({ userId: who });
    expect(locals[key]).not.toHaveProperty("language");
    expect(await press(who, "en", null)).toBe("saved");
    expect(await kept(who)).toBe("en");
  }
});

it("leaves someone signed out with the one picked in this browser", async () => {
  expect(await open(null, "zz")).toMatchObject({ answered: "zz", page: "zz", cookie: "zz", viewer: null });
});

it("goes on in the browser's language when the account's isn't in Ruken any more", async () => {
  const mia = await person("qq");
  expect(await open(mia, "zz")).toMatchObject({ answered: "zz", cookie: "zz" });
  expect(await kept(mia)).toBe("qq");
});

it("saves a pick from the Language card with its cookie, and refuses a language Ruken doesn't have", async () => {
  const mia = await person(),
    studio = await person(),
    set: string[][] = [];
  expect([await press(mia, "zz", { userId: mia }, set), await kept(mia)]).toEqual(["saved", "zz"]);
  for (const bad of ["gone", "", null, "EN"])
    expect(await press(mia, bad, { userId: mia }, set), String(bad)).toBe("failed");
  expect([await kept(mia), set]).toEqual(["zz", [["rk_lang", "zz.account"]]]);
  // While they work in a studio it is still theirs, and not the studio's.
  expect(await press(mia, "en", { userId: studio })).toBe("saved");
  expect([await kept(mia), await kept(studio)]).toEqual(["en", null]);
});

it("is gone once the account is", async () => {
  const mia = await person("zz"),
    clock = new TestClock(new Date().toISOString());
  const deps = {
    prisma: db,
    clock,
    files: new MemoryFileStore(),
    secret: "test-secret-that-is-long-enough",
    money: leavers(false, clock, db),
  };
  await requestDeletion(deps, mia);
  clock.advance(15 * 864e5);
  await purgeDueAccounts(deps);
  expect((await db.user.findUniqueOrThrow({ where: { id: mia } })).status).toBe("deleted");
  expect(await kept(mia)).toBeNull();
});
