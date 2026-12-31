import { afterAll, beforeAll, beforeEach, expect, it, mock } from "bun:test";
import { createHash, createHmac } from "node:crypto";
import { accountsOf, newBrowserValue } from "../../../src/features/accounts/accounts.ts";
import { waitCount, waitList } from "../../../src/features/staff/store/invites.ts";
import { createFakeMailer } from "../../../src/lib/server/mail.ts";
import { createFakeTexter } from "../../../src/lib/server/text.ts";
import { asked } from "../../../src/lib/words/asked.ts";
import { TestClock } from "../../support/test-clock.ts";
import { address as databaseAddress } from "../../support/worker.ts";
import { startTestDatabase, type TestDatabase } from "./database.ts";

// While Ruken is 18+ (docs/superpowers/adults-only.md): nobody younger joins anywhere, and an account of theirs is locked, never deleted.
const clock = new TestClock(new Date().toISOString()),
  secret = "ruken-synthetic-preview-accounts-only",
  origin = "http://localhost:4173",
  from = "192.0.2.18";
let mailer = createFakeMailer(),
  adultsOnly = true,
  made = 0;
const tasks: Promise<void>[] = [];
const root = {
  parentAsks: {},
  auth: { baseURL: origin, secret, production: false },
  inviteOnly: false,
  get adultsOnly() {
    return adultsOnly;
  },
  get mailer() {
    return mailer;
  },
  texter: createFakeTexter(),
  runInBackground: (task: () => Promise<void>) => tasks.push(task()),
} as unknown as App.Locals["root"];
const siteClient = "../../../src/lib/server/generated/prisma/client.ts",
  built = { ...(await import(siteClient)) };
let database: TestDatabase, db: TestDatabase["prisma"], service: ReturnType<typeof accountsOf>;
/** Kit keeps the request in a store of its own while its hooks run. This is how it fills it, and it has no types. */
let withRequest: <T>(store: object, work: () => T) => T;
let handle: typeof import("../../../src/hooks.server.ts").handle, worker: { env: Record<string, unknown> };

beforeAll(async () => {
  mock.module("$app/env", () => ({ version: "test" }));
  const { PrismaClient } = await import("../../support/generated/prisma/client.ts");
  mock.module(siteClient, () => ({ ...built, PrismaClient }));
  worker = (await import("cloudflare:workers")) as never;
  ({ handle } = await import("../../../src/hooks.server.ts"));
  ({ with_request_store: withRequest } = await import("@sveltejs/kit/internal/server" as string));
  database = await startTestDatabase();
  db = database.prisma;
}, 60_000);
beforeEach(async () => {
  await db.rateLimit.deleteMany();
  [mailer, adultsOnly] = [createFakeMailer(), true];
  service = accountsOf(root, db, clock);
});
afterAll(async () => {
  delete worker.env.ADULTS_ONLY;
  mock.module(siteClient, () => built);
  await database?.stop();
});

/** The birthday that made someone this old 100 days ago, so no test hangs on today's date. The 28th is in every month. */
const lately = new Date(Date.now() - 100 * 864e5);
const birthday = (year: number) => new Date(Date.UTC(year, lately.getUTCMonth(), Math.min(lately.getUTCDate(), 28)));
const bornFor = (years: number) => birthday(lately.getUTCFullYear() - years);
const turns18 = (years: number) => birthday(lately.getUTCFullYear() - years + 18);

async function begin(years: number, country = "US", region: string | null = null) {
  await db.rateLimit.deleteMany();
  const email = `young${++made}@example.com`,
    browser = newBrowserValue();
  const born = bornFor(years);
  const said = await service.beginSignUp({
    country,
    region,
    phone: "",
    email,
    birthDate: { year: born.getUTCFullYear(), month: born.getUTCMonth() + 1, day: born.getUTCDate() },
    password: "abcdefgh",
    browser,
    address: from,
  });
  while (tasks.length) await Promise.all(tasks.splice(0));
  return { said, email, browser };
}

async function person(adultOn: Date | null, waitingSince: Date | null = null) {
  const id = "young-" + ++made;
  await db.user.create({
    data: {
      id,
      name: "Mia",
      email: id + "@example.com",
      emailVerified: true,
      adultOn,
      waitingSince,
      sessions: { create: { id: id + "-s", token: id + "-s", expiresAt: new Date(Date.now() + 864e5) } },
    },
  });
  return id;
}

/** Opens an address through the site's own hook. `work` is the page's own code. */
async function open(
  who: string,
  path: string,
  { method = "GET", work }: { method?: string; work?: (event: never) => unknown } = {},
) {
  worker.env.ADULTS_ONLY = adultsOnly ? "yes" : undefined;
  const url = new URL(origin + path),
    token = who + "-s",
    session = token + "." + createHmac("sha256", secret).update(token).digest("base64"),
    jar = new Map([["rk_session", session]]);
  const event = {
    url,
    params: {},
    route: { id: url.pathname },
    isDataRequest: false,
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
  let loaded: unknown;
  const resolve = async () => {
    try {
      loaded = await work?.(event as never);
    } catch (sent) {
      const { status, location } = sent as { status?: number; location?: string };
      if (!status || !location) throw sent;
      return new Response(null, { status, headers: { location } });
    }
    return loaded instanceof Response ? loaded : new Response(asked());
  };
  const tracing = { record_span: ({ fn }: { fn: (span: unknown) => unknown }) => fn({}) };
  const response = await databaseAddress.run(database.url, () =>
    withRequest({ event, state: { tracing } }, () => handle({ event: event as never, resolve } as never)),
  );
  return {
    response,
    loaded,
    to: response.headers.get("location"),
    viewer: event.locals.viewer?.userId ?? null,
    young: event.locals.young?.userId ?? null,
    waiting: event.locals.waiting?.userId ?? null,
  };
}

const PLACES = [
  ["US", null],
  ["CA", "ON"],
  ["CA", "QC"],
  ["AU", null],
  ["NZ", null],
  ["JP", null],
] as const;
it("asks for 18 in every open country, and keeps nothing of anyone younger", async () => {
  for (const [country, region] of PLACES)
    for (const years of [13, 14, 17])
      expect((await begin(years, country, region)).said, `${country} ${years}`).toBe("too-young");
  expect(await db.pendingSignUp.count()).toBe(0);
  // Every province asks the same, so nobody is asked for theirs first.
  expect((await begin(18, "CA")).said).toBe("sent");
});

it("lets nobody finish a sign-up they began at 17, just before Ruken became 18+", async () => {
  adultsOnly = false;
  const { said, email, browser } = await begin(17);
  expect(said).toBe("sent");
  const code = mailer.last(email)!.code!;
  adultsOnly = true;
  expect(await service.checkSignUp(email, browser, code, from, "US")).toBe("old");
  expect(await db.user.count({ where: { email } })).toBe(0);
});

it("sends someone under 18, or whose age isn't known, to one page, and lets an adult in", async () => {
  for (const adultOn of [turns18(17), turns18(13), null]) {
    const id = await person(adultOn);
    for (const path of ["/feed", "/me", "/settings", "/play/a-game", "/make", "/sign-in"])
      expect(await open(id, path), path).toMatchObject({ viewer: null, young: id, to: "/locked" });
    for (const path of ["/locked", "/locked/details", "/help", "/terms", "/privacy", "/sign-out"])
      expect((await open(id, path)).to, path).toBeNull();
    // A press on a page that was still open finds nobody signed in.
    expect(await open(id, "/api/people/limits")).toMatchObject({ viewer: null, young: id, to: null });
    // With the switch off they are in again, and nothing was lost.
    adultsOnly = false;
    expect(await open(id, "/feed")).toMatchObject({ viewer: id, young: null, to: null });
    adultsOnly = true;
  }
  const grown = await person(turns18(18));
  expect(await open(grown, "/feed")).toMatchObject({ viewer: grown, young: null, to: null });
});

it("puts someone under 18 who waits on the locked page, and off the wait list", async () => {
  const id = await person(turns18(16), new Date()),
    grown = await person(turns18(30), new Date());
  expect(await open(id, "/feed")).toMatchObject({ young: id, waiting: null, to: "/locked" });
  const { loaded } = await open(id, "/help", {
    work: async () => [(await waitList(true)).people.map(one => one.id), await waitCount(true), await waitCount(false)],
  });
  expect(loaded).toEqual([[grown], 1, 2]);
});

it("stops the computer keys of a locked account, and keeps them", async () => {
  const keyOf = async (userId: string, letter: string) => {
    const key = "rk_" + letter.repeat(52);
    const keyHash = createHash("sha256").update(key).digest("hex");
    await db.computerKey.create({ data: { userId, name: "Laptop", keyHash } });
    return "Bearer " + key;
  };
  const young = await person(turns18(15)),
    grown = await person(turns18(40));
  const [locked, works] = [await keyOf(young, "a"), await keyOf(grown, "b")];
  expect(await service.readKey(locked)).toBeNull();
  expect(await service.readKey(works)).toMatchObject({ userId: grown });
  adultsOnly = false;
  expect(await service.readKey(locked)).toMatchObject({ userId: young });
});

it("gives them their details, and lets them delete the account or keep it", async () => {
  const friend = await person(turns18(30)),
    id = await person(turns18(16)),
    files = worker.env.GAME_FILES;
  await db.makerPage.create({ data: { userId: friend, handle: "danafriend", name: "Dana" } });
  await db.makerFollow.create({ data: { followerId: id, makerId: friend, followedAt: new Date() } });
  const photoKey = "photos/00000000000000aa.png";
  await db.makerPage.create({ data: { userId: id, handle: "miamakes", name: "Mia", photoKey, listed: false } });
  worker.env.GAME_FILES = {
    get: async (key: string) =>
      key === photoKey ? { size: 3, httpEtag: '"a"', body: new Blob(["abc"]).stream() } : null,
  };
  await db.parentAsk.create({
    data: { teenUserId: id, phoneHash: "a".repeat(64), tokenHash: "b".repeat(64), askedAt: new Date() },
  });
  const { GET } = await import("../../../src/routes/locked/details/+server.ts");
  const { response } = await open(id, "/locked/details", { work: GET as never });
  expect(response.headers.get("content-disposition")).toBe('attachment; filename="ruken-details.json"');
  expect(response.headers.get("cache-control")).toContain("no-store");
  const said = await response.text();
  expect(JSON.parse(said)).toMatchObject({
    name: "Mia",
    email: id + "@example.com",
    phoneNumber: null,
    turns18On: turns18(16).toISOString().slice(0, 10),
    follows: [{ maker: { makerPage: { handle: "danafriend" } } }],
    parentAsks: [{ answer: null }],
    makerPage: { handle: "miamakes", themeId: 0 },
    picture: "data:image/png;base64,YWJj",
    banner: null,
    friendsSee: { playing: true, played: true, earned: true },
  });
  worker.env.GAME_FILES = files;
  // Nothing that opens an account, nobody else's name and no scrambled number.
  for (const kept of [id + "-s", "aaaa", "bbbb", "Dana"]) expect(said).not.toContain(kept);
  expect((await open(friend, "/locked/details", { work: GET as never })).response.status).toBe(404);

  const { load, actions } = await import("../../../src/routes/locked/+page.server.ts");
  expect((await open(id, "/locked", { work: load as never })).loaded).toMatchObject({ opens: turns18(16) });
  expect((await open(friend, "/locked", { work: load as never })).to).toBe("/feed");
  expect((await open(id, "/locked", { method: "POST", work: actions.delete as never })).to).toBe("/settings");
  expect(await db.user.findUniqueOrThrow({ where: { id } })).toMatchObject({ status: "pending_deletion" });
  // They see the wait in Settings, as anyone who leaves does, and keeping the account brings them back here.
  expect(await open(id, "/settings")).toMatchObject({ young: null, to: null });
  await service.restoreOnSignIn(id);
  expect((await open(id, "/settings")).to).toBe("/locked");
});
