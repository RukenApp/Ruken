import { afterAll, beforeAll, beforeEach, expect, it, mock } from "bun:test";
import { createHmac } from "node:crypto";
import { accountsOf, newBrowserValue, tellLetIn } from "../../../src/features/accounts/accounts.ts";
import { purgeDueAccounts, requestDeletion } from "../../../src/features/accounts/deletion.ts";
import { leavers } from "../../../src/features/money/store/leaving.ts";
import { createFakeMailer } from "../../../src/lib/server/mail.ts";
import { createFakeTexter } from "../../../src/lib/server/text.ts";
import { asked } from "../../../src/lib/words/asked.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { TestClock } from "../../support/test-clock.ts";
import { address as databaseAddress } from "../../support/worker.ts";
import { startTestDatabase, type TestDatabase } from "./database.ts";

// While Ruken is invite only: a good link lets someone straight in, and everyone else who joins waits for the Owner.
const clock = new TestClock(new Date().toISOString()),
  secret = "ruken-synthetic-preview-accounts-only",
  origin = "http://localhost:4173";
let texter = createFakeTexter(),
  mailer = createFakeMailer(),
  inviteOnly = true,
  made = 0;
const tasks: Promise<void>[] = [];
const root = {
  parentAsks: {},
  auth: { baseURL: origin, secret, production: false },
  get inviteOnly() {
    return inviteOnly;
  },
  get mailer() {
    return mailer;
  },
  get texter() {
    return texter;
  },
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
  [texter, mailer, inviteOnly] = [createFakeTexter(), createFakeMailer(), true];
  service = accountsOf(root, db, clock);
});
afterAll(async () => {
  delete worker.env.INVITE_ONLY;
  mock.module(siteClient, () => built);
  await database?.stop();
});

const from = "192.0.2.8";
async function link(places = 1) {
  const token = Buffer.from(crypto.getRandomValues(new Uint8Array(16))).toString("base64url");
  await db.invite.create({ data: { token, places, madeAt: new Date() } });
  return token;
}
const used = async (token: string) => (await db.invite.findUniqueOrThrow({ where: { token } })).used;
const since = async (id: string) => (await db.user.findUniqueOrThrow({ where: { id } })).waitingSince;
async function begin(way: "email" | "phone") {
  await db.rateLimit.deleteMany();
  const n = ++made,
    email = way === "email" ? `player${n}@example.com` : "",
    phone = email ? "" : `+1312555${String(100 + n).padStart(4, "0")}`,
    browser = newBrowserValue(),
    name = email || phone;
  expect(
    await service.beginSignUp({
      country: "US",
      region: null,
      phone,
      email,
      birthDate: { year: 2000, month: 3, day: 4 },
      password: "fernmoss",
      browser,
      address: from,
    }),
  ).toBe("sent");
  while (tasks.length) await Promise.all(tasks.splice(0));
  return { name, browser, code: (email ? mailer : texter).last(name)!.code! };
}
async function join(way: "email" | "phone", invite?: string) {
  const { name, browser, code } = await begin(way),
    answer = await service.checkSignUp(name, browser, code, from, "US", invite);
  const row = await db.user.findFirstOrThrow({ where: way === "email" ? { email: name } : { phoneNumber: name } });
  return { name, answer, id: row.id };
}

for (const way of ["email", "phone"] as const) {
  it(`makes an account that waits for someone who joins by ${way} without an invite`, async () => {
    const { name, answer, id } = await join(way);
    expect(answer).toMatchObject({ waits: true, adult: true });
    expect(await since(id)).toEqual(new Date(clock.epochMs()));
    expect(await service.waits(name)).toBe(true);
    // The email says so too, so that they know which address we write to. A text would cost money and say no more.
    while (tasks.length) await Promise.all(tasks.splice(0));
    expect(mailer.last(name)?.subject).toBe(way === "email" ? "You're on the Ruken wait list" : undefined);
    // Once the switch is off, nobody waits.
    inviteOnly = false;
    expect(await service.waits(name)).toBe(false);
  });

  it(`lets someone who joins by ${way} with an invite straight in, and counts them`, async () => {
    const token = await link(5),
      { name, answer, id } = await join(way, token);
    expect(answer).toMatchObject({ waits: false });
    expect([await since(id), await used(token), await service.waits(name)]).toEqual([null, 1, false]);
  });
}

it("lets everyone in and counts nobody while Ruken is open", async () => {
  inviteOnly = false;
  const token = await link(),
    { answer, id } = await join("email", token);
  expect(answer).toMatchObject({ waits: false });
  expect([await since(id), await used(token)]).toEqual([null, 0]);
});

it("puts someone on the wait list whose link is made up, turned off or used up", async () => {
  const off = await link(),
    full = await link();
  await db.invite.update({ where: { token: off }, data: { offAt: new Date() } });
  await db.invite.update({ where: { token: full }, data: { used: 1 } });
  for (const token of ["", "short", "x".repeat(22), "' OR 1=1 --", off, full]) {
    expect(await service.inviteWorks(token), token).toBe(false);
    expect((await join("email", token)).answer, token).toMatchObject({ waits: true });
  }
  expect([await used(off), await used(full)]).toEqual([0, 1]);
});

it("keeps the place when the code was wrong, and when nobody had begun", async () => {
  const token = await link(),
    { name, browser, code } = await begin("email");
  expect(await service.checkSignUp(name, browser, code === "000000" ? "000001" : "000000", from, "US", token)).toBe(
    "wrong",
  );
  expect(await used(token)).toBe(0);
  expect(await service.checkSignUp("nobody@example.com", newBrowserValue(), "123456", from, "US", token)).toBeString();
  expect(await used(token)).toBe(0);
  expect(await service.checkSignUp(name, browser, code, from, "US", token)).toMatchObject({ waits: false });
  expect(await used(token)).toBe(1);
});

it("never lets a wrong code hold the last place while a right one joins", async () => {
  for (let round = 0; round < 5; round++) {
    const token = await link(),
      wrong = await begin("email"),
      right = await begin("email");
    const [, answer] = await Promise.all([
      service.checkSignUp(wrong.name, wrong.browser, wrong.code === "000000" ? "000001" : "000000", from, "US", token),
      service.checkSignUp(right.name, right.browser, right.code, from, "US", token),
    ]);
    expect(answer).toMatchObject({ waits: false });
    expect(await used(token)).toBe(1);
  }
});

it("keeps the page of someone who waits to themselves until they are let in", async () => {
  const listed = async (userId: string) => (await db.makerPage.findUniqueOrThrow({ where: { userId } })).listed;
  const waits = await join("email"),
    token = await link(2),
    invited = await join("email", token);
  for (const [i, { id }] of [waits, invited].entries())
    expect(await service.saveName(id, "Mia", "waiter" + i + made)).toEqual({ status: "saved" });
  expect([await listed(waits.id), await listed(invited.id)]).toEqual([false, true]);
  // Another name while they wait changes nothing about that.
  await service.saveName(waits.id, "Mia B", "waiterb" + made);
  expect(await listed(waits.id)).toBe(false);
  expect(await service.joinWithInvite(waits.id, "x".repeat(22))).toBe(false);
  expect(await listed(waits.id)).toBe(false);
  expect(await service.joinWithInvite(waits.id, token)).toBe(true);
  expect(await listed(waits.id)).toBe(true);
});

it("gives the last place to one of two people who join at once, and the other waits", async () => {
  const token = await link(),
    two = [await begin("email"), await begin("phone")];
  const answers = await Promise.all(
    two.map(({ name, browser, code }) => service.checkSignUp(name, browser, code, from, "US", token)),
  );
  expect(answers.map(answer => typeof answer === "object" && answer.waits).sort()).toEqual([false, true]);
  expect(await used(token)).toBe(1);
});

it("lets someone who waits in with a link they open later, once", async () => {
  const { id } = await join("email"),
    other = await join("email"),
    token = await link();
  expect(await service.joinWithInvite(id, "x".repeat(22))).toBe(false);
  expect(await since(id)).not.toBeNull();
  expect(await Promise.all([service.joinWithInvite(id, token), service.joinWithInvite(id, token)])).toContain(true);
  expect([await since(id), await used(token)]).toEqual([null, 1]);
  // The link is used up, so the next one goes on waiting.
  expect(await service.joinWithInvite(other.id, token)).toBe(false);
  expect(await since(other.id)).not.toBeNull();
});

it("tells whoever is let in, by email first, and says when that failed", async () => {
  const byEmail = await join("email"),
    byPhone = await join("phone");
  expect(await tellLetIn(root, byEmail.id, db)).toBe(true);
  expect(mailer.last(byEmail.name)).toMatchObject({
    subject: "You're in",
    body: expect.stringContaining(origin + "/sign-in"),
  });
  expect(await tellLetIn(root, byPhone.id, db)).toBe(true);
  expect(texter.last(byPhone.name)?.body).toBe(`Ruken: you're in. Sign in and start playing: ${origin}/sign-in`);
  expect(await tellLetIn(root, "nobody", db)).toBe(false);
  mailer = { ...mailer, send: () => Promise.reject(new Error("down")) };
  expect(await tellLetIn(root, byEmail.id, db)).toBe(false);
});

it("forgets that someone waited once their account is gone", async () => {
  const { id } = await join("email"),
    later = new TestClock(new Date(clock.epochMs()).toISOString());
  const deps = { prisma: db, clock: later, files: new MemoryFileStore(), secret, money: leavers(false, later, db) };
  await requestDeletion(deps, id);
  later.advance(15 * 864e5);
  await purgeDueAccounts(deps);
  expect(await db.user.findUniqueOrThrow({ where: { id } })).toMatchObject({ status: "deleted", waitingSince: null });
});

/** Opens an address through the site's own hook, and through the invite link's own code. */
async function open(who: string | null, path: string, id = path.split("?")[0]!, params = {}) {
  worker.env.INVITE_ONLY = inviteOnly ? "yes" : undefined;
  const url = new URL(origin + path),
    jar = new Map<string, string>();
  if (who)
    jar.set(
      "rk_session",
      who +
        "-s." +
        createHmac("sha256", secret)
          .update(who + "-s")
          .digest("base64"),
    );
  const cookie = [...jar].map(([name, value]) => name + "=" + encodeURIComponent(value)).join("; "),
    headers = new Map<string, string>();
  const event = {
    url,
    params,
    route: { id },
    isDataRequest: false,
    locals: {} as App.Locals,
    request: new Request(url, { headers: { cookie } }),
    setHeaders: (more: Record<string, string>) => {
      for (const [name, value] of Object.entries(more)) headers.set(name, value);
    },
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
  const resolve = async () => {
    if (id !== "/i/[token]") return new Response(asked());
    const { GET } = await import("../../../src/routes/i/[token]/+server.ts");
    return Promise.resolve(GET(event as never)).catch(
      (sent: { status: number; location: string }) =>
        new Response(null, { status: sent.status, headers: { location: sent.location } }),
    );
  };
  const tracing = { record_span: ({ fn }: { fn: (span: unknown) => unknown }) => fn({}) };
  const response = await databaseAddress.run(database.url, () =>
    withRequest({ event, state: { tracing } }, () => handle({ event, resolve } as never)),
  );
  return {
    to: response.headers.get("location"),
    viewer: event.locals.viewer?.userId ?? null,
    waiting: event.locals.waiting?.userId ?? null,
    headers,
  };
}
async function person(waitingSince: Date | null) {
  const id = "guest-" + ++made;
  await db.user.create({
    data: {
      id,
      name: "Mia",
      email: id + "@example.test",
      waitingSince,
      sessions: { create: { id: id + "-s", token: id + "-s", expiresAt: new Date(Date.now() + 864e5) } },
    },
  });
  return id;
}

it("takes someone who waits for a visitor on every page, and leads the ways in to their own page", async () => {
  const id = await person(new Date());
  expect(await open(id, "/feed")).toMatchObject({ viewer: null, waiting: id, to: null });
  for (const path of ["/sign-in", "/sign-up", "/forgot-password"])
    expect((await open(id, path)).to, path).toBe("/waiting");
  // They can finish the last steps of making their account.
  expect((await open(id, "/sign-up?step=name")).to).toBeNull();
  // With the switch off they are in like anyone, and so is someone the Owner let in.
  inviteOnly = false;
  expect(await open(id, "/feed")).toMatchObject({ viewer: id, waiting: null });
  // They came in then, so turning the switch on again doesn't shut them out.
  inviteOnly = true;
  expect(await since(id)).toBeNull();
  expect(await open(id, "/feed")).toMatchObject({ viewer: id, waiting: null });
});

it("opens an invite link: to the card for a visitor, and straight in for someone who waits", async () => {
  const token = await link(2),
    at = (value: string) => ["/i/" + value, "/i/[token]", { token: value }] as const;
  const visitor = await open(null, ...at(token));
  expect(visitor.to).toBe("/sign-up?invite=" + token);
  expect(Object.fromEntries(visitor.headers)).toEqual({
    "cache-control": "private, no-store",
    "referrer-policy": "no-referrer",
  });
  // Opening it takes no place.
  expect(await used(token)).toBe(0);
  expect((await open(null, ...at("made-up"))).to).toBe("/sign-up?invite=old");
  const waits = await person(new Date()),
    member = await person(null);
  expect((await open(waits, ...at("made-up"))).to).toBe("/waiting");
  expect((await open(waits, ...at(token))).to).toBe("/feed");
  expect([await since(waits), await used(token)]).toEqual([null, 1]);
  expect((await open(member, ...at(token))).to).toBe("/feed");
  expect(await used(token)).toBe(1);
  inviteOnly = false;
  expect((await open(null, ...at(token))).to).toBe("/sign-up");
});
