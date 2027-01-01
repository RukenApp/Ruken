import { afterAll, beforeAll, expect, it, mock } from "bun:test";
import { createHmac } from "node:crypto";
import { repository } from "../../../src/features/accounts/store/account.ts";
import { TERMS_VERSION } from "../../../src/features/accounts/terms.ts";
import { systemClock } from "../../../src/lib/clock.ts";
import { AS_LIVE_COOKIE, type Hidden } from "../../../src/lib/hidden.ts";
import { pageEditor } from "../../../src/features/profiles/editor.ts";
import { editorRepository } from "../../../src/features/profiles/store/editor.ts";
import { createFakeLinkChecker } from "../../../src/lib/server/link-check.ts";
import { createFakePictureChecker } from "../../../src/lib/server/picture-check.ts";
import { jpegFile } from "../../support/picture-files.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { address as databaseAddress } from "../../support/worker.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

// What a hidden feature does to the people who used it (docs/smaller-ruken.md).
const secret = "ruken-synthetic-preview-accounts-only",
  origin = "http://localhost:4173";
const siteClient = "../../../src/lib/server/generated/prisma/client.ts",
  built = { ...(await import(siteClient)) };
let database: TestDatabase, db: TestDatabase["prisma"];
/** Kit keeps the request in a store of its own while its hooks run. This is how it fills it, and it has no types. */
let withRequest: <T>(store: object, work: () => T) => T;
let handle: typeof import("../../../src/hooks.server.ts").handle;
let made = 0;

beforeAll(async () => {
  mock.module("$app/env", () => ({ version: "test" }));
  const { PrismaClient } = await import("../../support/generated/prisma/client.ts");
  mock.module(siteClient, () => ({ ...built, PrismaClient }));
  ({ handle } = await import("../../../src/hooks.server.ts"));
  ({ with_request_store: withRequest } = await import("@sveltejs/kit/internal/server" as string));
  database = await startTestDatabase();
  db = database.prisma;
}, 60_000);
afterAll(async () => {
  mock.module(siteClient, () => built);
  await database?.stop();
});

async function person(emailVerified = true, termsVersion: string | null = TERMS_VERSION) {
  const id = "hidden-" + ++made;
  await db.user.create({
    data: {
      id,
      name: "Mia",
      email: id + "@example.com",
      emailVerified,
      termsVersion,
      phoneNumber: "+1555010" + String(1000 + made),
      phoneNumberVerified: true,
      adultOn: new Date("2010-01-01"),
      makerPage: { create: { handle: "hidden" + made, name: "Mia" } },
      sessions: { create: { id: id + "-s", token: id + "-s", expiresAt: new Date(Date.now() + 864e5) } },
    },
  });
  return id;
}

/** Where someone signed in is led when they open an address, or null when it is just shown. */
async function led(who: string, path: string, { asLive = true, isDataRequest = false, method = "GET" } = {}) {
  const url = new URL(origin + path),
    token = who + "-s",
    session = token + "." + createHmac("sha256", secret).update(token).digest("base64"),
    jar = new Map([["rk_session", session]]);
  if (asLive) jar.set(AS_LIVE_COOKIE, "1");
  const event = {
    url,
    params: {},
    route: { id: url.pathname },
    isDataRequest,
    locals: {} as App.Locals,
    request: new Request(url, { method, headers: { origin, cookie: "rk_session=" + encodeURIComponent(session) } }),
    setHeaders: () => {},
    cookies: {
      get: (name: string) => jar.get(name),
      set: (name: string, value: string) => jar.set(name, value),
      delete: (name: string) => jar.delete(name),
      parse: (line: string) => ({ name: line.split("=")[0] }),
    },
  };
  const tracing = { record_span: ({ fn }: { fn: (span: unknown) => unknown }) => fn({}) };
  const response = await databaseAddress.run(database.url, () =>
    withRequest({ event, state: { tracing } }, () =>
      handle({ event: event as never, resolve: async () => new Response("shown") } as never),
    ),
  );
  expect(event.locals.viewer?.userId).toBe(who);
  return response.headers.get("location");
}

it("asks someone with only a phone number for an email when they open the feed, and never holds them there", async () => {
  const [phone, email] = [await person(false), await person()];
  expect(await led(phone, "/feed")).toBe("/settings/email");
  // A link to one clip, a move inside Ruken and every other page still open.
  expect(await led(phone, "/feed?g=orbit-hop")).toBeNull();
  expect(await led(phone, "/feed", { isDataRequest: true })).toBeNull();
  expect(await led(phone, "/settings/email")).toBeNull();
  expect(await led(email, "/feed")).toBeNull();
  // Where numbers still get codes, nobody is asked.
  expect(await led(phone, "/feed", { asLive: false })).toBeNull();
});

it("asks someone who hasn't agreed to the Terms that hold now when they open the feed, once", async () => {
  const [never, before] = [await person(false, null), await person(true, "2025-01-01")];
  for (const who of [never, before]) {
    expect(await led(who, "/feed")).toBe("/agree");
    expect(await led(who, "/feed?g=orbit-hop")).toBe("/agree?next=%2Ffeed%3Fg%3Dorbit-hop");
    expect(await led(who, "/feed", { isDataRequest: true })).toBeNull();
    // A page that was open already saves what is in it. Opening it is what asks.
    expect(await led(who, "/make/page/links", { method: "POST" })).toBeNull();
    expect(await led(who, "/make/page/links")).toBe("/agree?next=%2Fmake%2Fpage%2Flinks");
    expect(await led(who, "/agree")).toBeNull();
    expect(await led(who, "/settings")).toBeNull();
    expect(await led(who, "/feed", { asLive: false })).toBeNull();
    const { agreeToTerms } = repository(db, systemClock);
    const from = Date.now();
    await agreeToTerms(who);
    const kept = await db.user.findUniqueOrThrow({ where: { id: who } });
    expect(kept.termsVersion).toBe(TERMS_VERSION);
    expect(kept.termsAgreedAt!.getTime()).toBeGreaterThanOrEqual(from);
    // A second press keeps the first time.
    await agreeToTerms(who);
    expect((await db.user.findUniqueOrThrow({ where: { id: who } })).termsAgreedAt).toEqual(kept.termsAgreedAt);
  }
  expect(await led(never, "/feed")).toBe("/settings/email");
  expect(await led(before, "/feed")).toBeNull();
});

it("lets someone with a game that isn't out yet, and a studio, put up a photo while players can't", async () => {
  const [player, maker, studio] = [await person(), await person(), await person()];
  await db.game.create({ data: { makerUserId: maker, slug: "hidden-draft", publicId: "hiddendraf", name: "Draft" } });
  await db.studio.create({ data: { userId: studio, startedAt: new Date() } });
  const hides: ReadonlySet<Hidden> = new Set(["pictures"]);
  const send = (id: string) =>
    pageEditor(
      id,
      new MemoryFileStore(),
      { pictures: createFakePictureChecker(), links: createFakeLinkChecker(), hides },
      editorRepository(id, db),
    ).photo({ bytes: jpegFile(), contentType: "image/jpeg" });
  expect(await send(player)).toEqual({ problem: "Only makers can add a picture for now." });
  expect(await send(maker)).toBeNull();
  expect(await send(studio)).toBeNull();
});
