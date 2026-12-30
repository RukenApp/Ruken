// No new address can be a reserved one, through any handler that writes one. The API and CLI are in tests/api/v1-cli.pg.ts.
import { afterAll, beforeAll, expect, it } from "bun:test";
import { RESERVED_HANDLES, validHandle } from "../../../src/features/accounts/accounts.ts";
import { repository } from "../../../src/features/accounts/repository.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { createOffLooker } from "../../../src/lib/server/looker.ts";
import { POST as signUp } from "../../../src/routes/api/accounts/getting-in/+server.ts";
import { POST as settings } from "../../../src/routes/api/accounts/settings/+server.ts";
import { actions } from "../../../src/routes/make/page/[room]/+page.server.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { TestClock } from "../../support/test-clock.ts";
import { createUser } from "./create-user.ts";
import { startTestDatabase, type TestDatabase } from "./database.ts";

const origin = "http://localhost:5173";
const root = {
  auth: { baseURL: origin, secret: "test-secret-long-enough-for-better-auth", production: false },
  files: new MemoryFileStore(),
  looker: createOffLooker(),
  runInBackground: () => {},
} as unknown as App.Locals["root"];
let database: TestDatabase;
beforeAll(async () => {
  database = await startTestDatabase();
});
afterAll(async () => {
  await database?.stop();
});

const db = () => database.prisma;
const pageOf = (userId: string) =>
  db().makerPage.findUnique({ where: { userId }, select: { handle: true, name: true } });
const nameOf = async (id: string) => (await db().user.findUniqueOrThrow({ where: { id } })).name;
const triesFor = (handle: string) => [1, 2, 3].map(n => handle + n);

/** A person, with a page already at `handle` when one is given, as someone who took it before it was reserved. */
async function person(handle?: string) {
  const userId = await createUser(db());
  if (handle) await db().makerPage.create({ data: { userId, name: "Person", handle } });
  return userId;
}

async function event(userId: string, path: string, body: string | URLSearchParams, params = {}) {
  const url = new URL(path, origin);
  const viewer = { userId, handle: (await pageOf(userId))?.handle ?? null, ageBand: "adult" };
  return {
    url,
    params,
    locals: { root, viewer, choiceOf: viewer && "someone" },
    cookies: { get: () => undefined },
    getClientAddress: () => "192.0.2.1",
    request: new Request(url, { method: "POST", headers: { origin }, body }),
  } as never;
}
const inRequest = <T>(run: () => Promise<T>) =>
  new Promise<T>((done, fail) => {
    void databasePerRequest(
      () => db(),
      () => {},
    )({
      event: {} as never,
      resolve: async () => {
        await run().then(done, fail);
        return new Response();
      },
    });
  });
async function send(handler: typeof signUp | typeof settings, userId: string, values: object) {
  const call = await event(userId, "/api/accounts/any", JSON.stringify(values));
  return inRequest(async () => (await handler(call)).json());
}
const editAddress = async (userId: string, value: string) => {
  const call = await event(userId, "/make/page/address", new URLSearchParams({ value }), { room: "address" });
  return inRequest(async () => {
    try {
      return await actions.default!(call);
    } catch (thrown) {
      return thrown;
    }
  });
};

it("answers taken for a reserved address at sign-up, and saves nothing", async () => {
  const id = await person();
  for (const handle of ["held", "staff", "people"]) {
    expect(await send(signUp, id, { step: "name", name: "Fern", handle }), handle).toEqual({
      outcome: "taken",
      suggestions: triesFor(handle),
    });
    expect(await pageOf(id)).toBeNull();
    expect(await nameOf(id)).toBe("Person");
  }
  expect(await send(signUp, id, { step: "name", name: "Fern", handle: "fern.two" })).toMatchObject({
    outcome: "saved",
  });
  expect(await pageOf(id)).toEqual({ handle: "fern.two", name: "Fern" });
});

it("answers taken for a reserved address in Settings, when checking and when saving", async () => {
  const id = await person("fern.one");
  for (const handle of ["held", "staff", "people"]) {
    const taken = { outcome: "taken", suggestions: triesFor(handle) };
    expect(await send(settings, id, { step: "available", handle }), handle).toEqual(taken);
    expect(await send(settings, id, { step: "name", name: "Fern", handle }), handle).toEqual(taken);
    expect(await pageOf(id)).toEqual({ handle: "fern.one", name: "Person" });
    expect(await nameOf(id)).toBe("Person");
  }
});

it("answers a reserved address exactly as one somebody else has", async () => {
  await person("oak");
  const id = await person("elm");
  for (const [handler, step] of [
    [signUp, "name"],
    [settings, "name"],
    [settings, "available"],
  ] as const) {
    const [reserved, owned] = await Promise.all(
      ["staff", "oak"].map(handle => send(handler, id, { step, name: "Elm", handle })),
    );
    expect(reserved).toEqual({ ...owned, suggestions: triesFor("staff") });
    expect(owned).toEqual({ outcome: "taken", suggestions: triesFor("oak") });
  }
  expect(await editAddress(id, "staff")).toMatchObject({
    status: 400,
    data: { problem: "That one is taken. Pick another.", suggestions: triesFor("staff") },
  });
  expect(await pageOf(id)).toEqual({ handle: "elm", name: "Person" });
});

it("saves no reserved address in any letter case", async () => {
  const id = await person("birch");
  for (const handle of ["Staff", "STAFF", "sTaFf"]) {
    // An address has no capitals, so these two refuse the letters. The page editor makes them small first.
    expect(await send(signUp, id, { step: "name", name: "Birch", handle })).toMatchObject({ outcome: "badaddr" });
    for (const step of ["available", "name"])
      expect(await send(settings, id, { step, name: "Birch", handle })).toMatchObject({ outcome: "badaddr" });
    expect(await editAddress(id, ` ${handle} `)).toMatchObject({
      status: 400,
      data: { suggestions: triesFor("staff") },
    });
  }
  expect(await pageOf(id)).toEqual({ handle: "birch", name: "Person" });
});

it("refuses every reserved address that has the shape of one", async () => {
  const id = await person("cedar");
  const rows = repository(db(), new TestClock("2026-12-22T12:00:00Z"));
  for (const handle of RESERVED_HANDLES) {
    if (!validHandle(handle)) continue;
    expect((await rows.saveName(id, "Cedar", handle)).status, handle).toBe("taken");
    expect(await rows.available(id, handle), handle).toHaveLength(3);
  }
  expect(await pageOf(id)).toEqual({ handle: "cedar", name: "Person" });
});

it("lets someone who already has a reserved address keep it, save it again and change their name", async () => {
  const id = await person("staff");
  expect(await send(settings, id, { step: "available", handle: "staff" })).toEqual({
    outcome: "free",
    suggestions: [],
  });
  expect(await send(settings, id, { step: "name", name: "Rowan", handle: "staff" })).toEqual({ outcome: "saved" });
  expect(await pageOf(id)).toEqual({ handle: "staff", name: "Rowan" });
  expect(await nameOf(id)).toBe("Rowan");
  expect(await send(signUp, id, { step: "name", name: "Ash", handle: "staff" })).toEqual({ outcome: "saved" });
  expect(await pageOf(id)).toEqual({ handle: "staff", name: "Ash" });
  expect(await editAddress(id, "Staff")).toMatchObject({ status: 303, location: "/make/page" });
  expect(await pageOf(id)).toEqual({ handle: "staff", name: "Ash" });

  // Holding one reserved address opens no other, and nobody else gets theirs.
  expect(await send(settings, id, { step: "name", name: "Rowan", handle: "held" })).toMatchObject({ outcome: "taken" });
  expect(await editAddress(id, "held")).toMatchObject({ status: 400 });
  const other = await person("maple");
  expect(await send(settings, other, { step: "name", name: "Maple", handle: "staff" })).toMatchObject({
    outcome: "taken",
  });
  expect(await editAddress(other, "staff")).toMatchObject({ status: 400 });
  expect(await pageOf(id)).toEqual({ handle: "staff", name: "Ash" });

  // Once they leave it, it is as closed to them as to anyone.
  expect(await send(settings, id, { step: "name", name: "Ash", handle: "ash.tree" })).toEqual({ outcome: "saved" });
  expect(await send(settings, id, { step: "name", name: "Ash", handle: "staff" })).toMatchObject({ outcome: "taken" });
  expect(await pageOf(id)).toEqual({ handle: "ash.tree", name: "Ash" });
});

it("keeps a reserved address that has a dash in it", async () => {
  const id = await person("your-turn");
  expect(await send(settings, id, { step: "available", handle: "your-turn" })).toEqual({
    outcome: "free",
    suggestions: [],
  });
  expect(await send(settings, id, { step: "name", name: "Hazel", handle: "your-turn" })).toEqual({ outcome: "saved" });
  expect(await pageOf(id)).toEqual({ handle: "your-turn", name: "Hazel" });
});
