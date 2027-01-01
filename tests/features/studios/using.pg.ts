// Using Ruken as a studio, through the site's own hook and the real addresses: who a press lands on, who may do it, and who it says did it.
import { afterAll, beforeAll, beforeEach, expect, it, mock } from "bun:test";
import { createHmac } from "node:crypto";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { address } from "../../support/worker.ts";
import { PUT as followMaker } from "../../../src/routes/api/makers/[handle]/follow/+server.ts";
import { PUT as followGame } from "../../../src/routes/api/games/[slug]/follow/+server.ts";
import { PUT as mark } from "../../../src/routes/api/games/[slug]/marks/[kind]/+server.ts";
import { GET as inbox } from "../../../src/routes/api/inbox/+server.ts";
import { POST as seen } from "../../../src/routes/api/inbox/seen/+server.ts";
import { GET as whom, PUT as useAs } from "../../../src/routes/api/studios/use/+server.ts";
import { GET as did } from "../../../src/routes/api/make/did/+server.ts";
import { PUT as workIn } from "../../../src/routes/api/studios/+server.ts";
import { load as personPage } from "../../../src/routes/[handle=at]/+page.server.ts";
import { leaveStudio, removeMember, setRole, sweepActs } from "../../../src/features/studios/studios.ts";
import { load as search } from "../../../src/routes/search/+page.server.ts";
import { load as feedPage } from "../../../src/routes/feed/+page.server.ts";
import { load as followed } from "../../../src/routes/feed/followed/+page.server.ts";
import { load as yourTurn } from "../../../src/routes/feed/your-turn/+page.server.ts";
import { GET as studioInbox } from "../../../src/routes/api/inbox/studio/+server.ts";
import { GET as moreFeed } from "../../../src/routes/api/feed/+server.ts";
import { followsPage } from "../../../src/features/profiles/profiles.ts";
import { feedOf } from "../../../src/features/feed/feed.ts";
import type { DidList } from "../../../src/features/studio/history/did-rows.ts";
import type { InboxPage } from "../../../src/features/inbox/inbox.browser.ts";

const origin = "http://localhost:4173",
  secret = "ruken-synthetic-preview-accounts-only";
const siteClient = "../../../src/lib/server/generated/prisma/client.ts",
  built = { ...(await import(siteClient)) };
let database: TestDatabase, db: TestDatabase["prisma"];
let layout: typeof import("../../../src/routes/+layout.server.ts").load;
let withRequest: <T>(store: object, work: () => T) => T;
let handle: typeof import("../../../src/hooks.server.ts").handle;
const inside = <T>(work: () => Promise<T>) => address.run(database.url, work);
/** Work that no request asks for, such as a job's or a neighbour's press. */
async function apart<T>(work: () => Promise<T>) {
  let said: T;
  const open = databasePerRequest(
    () => db as never,
    () => {},
  );
  await open({
    event: {},
    resolve: async () => {
      said = await work();
      return new Response();
    },
  } as never);
  return said!;
}

beforeAll(async () => {
  mock.module("$app/env", () => ({ version: "test" }));
  const { PrismaClient } = await import("../../support/generated/prisma/client.ts");
  mock.module(siteClient, () => ({ ...built, PrismaClient }));
  ({ handle } = await import("../../../src/hooks.server.ts"));
  ({ load: layout } = await import("../../../src/routes/+layout.server.ts"));
  ({ with_request_store: withRequest } = await import("@sveltejs/kit/internal/server" as string));
  database = await startTestDatabase();
  db = database.prisma;
  const at = new Date(Date.now() - 864e5),
    adultOn = new Date("2020-01-01"),
    page = (id: string) => ({ create: { handle: id, name: id, listed: true } });
  // Mia owns Fern and Moss, Leo can edit Fern, Joan can see its numbers. Twackle and Rude are strangers to it.
  for (const id of ["mia", "leo", "joan", "twackle", "rude"])
    await db.user.create({
      data: { id, name: id, email: id + "@example.test", adultOn, makerPage: page(id) },
    });
  for (const id of ["fern", "moss"])
    await db.user.create({
      data: {
        id,
        name: id,
        email: `studio-${id}@studio.invalid`,
        adultOn,
        makerPage: page(id),
        studio: { create: { startedAt: at } },
      },
    });
  for (const [slug, makerUserId] of [
    ["floor-fifty", "fern"],
    ["moss-runner", "twackle"],
  ] as const) {
    const { id } = await db.game.create({
      data: {
        publicId: slug.replace("-", "").slice(0, 10),
        slug,
        makerUserId,
        name: slug,
        ageRating: "age_3",
        oneLine: "A game",
        playsOn: "computer_only",
        repoFullName: "maker/game",
        genres: ["racing"],
      },
    });
    const pull = await db.gamePull.create({
      data: {
        id: slug + "-pull",
        gameId: id,
        commitSha: "a".repeat(40),
        fileCount: 1,
        totalBytes: 1,
        connectHosts: [],
        pulledAt: at,
      },
    });
    await db.game.update({ where: { id }, data: { state: "live", livePullId: pull.id, releasedAt: at } });
  }
}, 60_000);
beforeEach(async () => {
  for (const table of [
    "studioAct",
    "moderationNotice",
    "gameChange",
    "makerFollow",
    "gameMark",
    "gameFollow",
    "personLimit",
    "inboxState",
    "commandReceipt",
  ] as const)
    await (db[table] as unknown as { deleteMany(): Promise<unknown> }).deleteMany();
  await db.session.deleteMany();
  await db.rateLimit.deleteMany();
  await db.studioMember.deleteMany();
  const joinedAt = new Date(Date.now() - 864e5);
  await db.studioMember.createMany({
    data: [
      { studioId: "fern", userId: "mia", role: "owner", joinedAt },
      { studioId: "moss", userId: "mia", role: "owner", joinedAt },
      { studioId: "fern", userId: "leo", role: "numbers", edits: true, joinedAt },
      { studioId: "fern", userId: "joan", role: "numbers", joinedAt },
    ],
  });
  // Mia has a phone and a computer. Everyone else has one phone.
  await db.session.createMany({
    data: ["mia", "mia-computer", "leo", "joan", "twackle", "rude"].map(token => ({
      id: token + "-session",
      token,
      userId: token.split("-")[0]!,
      expiresAt: new Date(Date.now() + 864e5),
    })),
  });
});
afterAll(async () => {
  mock.module(siteClient, () => built);
  await database?.stop();
});

type Handler = (event: never) => unknown;
type Press = {
  method?: string;
  params?: Record<string, string>;
  body?: object;
  query?: string;
  /** Which account the page that asks says it was opened as. */ as?: string;
  key?: string;
  from?: string;
};
/** One request of this device, through the hook and on to the address itself. */
async function ask(device: string, id: string, run: Handler | null, press: Press = {}) {
  const { method = "GET", params = {}, body, query = "", as, key, from = origin } = press;
  const url = new URL(origin + id.replaceAll(/\[(\w+)(?:=\w+)?\]/g, (_, name: string) => params[name]!) + query);
  const cookie = device + "." + createHmac("sha256", secret).update(device).digest("base64");
  let ran: App.Locals | undefined, data: unknown;
  const event = {
    url,
    route: { id },
    params,
    isDataRequest: false,
    locals: {} as App.Locals,
    setHeaders() {},
    depends() {},
    parent: async () => ({ languages: ["en"] }),
    cookies: {
      get: (name: string) => (name === "rk_session" ? cookie : undefined),
      set() {},
      delete() {},
      parse: (line: string) => ({ name: line.split("=")[0] }),
    },
    request: new Request(url, {
      method,
      ...(body && { body: JSON.stringify(body) }),
      headers: {
        cookie: "rk_session=" + encodeURIComponent(cookie),
        ...(method !== "GET" && { origin: from }),
        ...(body && { "content-type": "application/json" }),
        ...(as !== undefined && { "x-ruken-as": as }),
        ...(method === "PUT" && { "idempotency-key": key ?? crypto.randomUUID() }),
      },
    }),
  };
  const resolve = async () => {
    ran = event.locals;
    const answer = await run?.(event as never);
    if (answer instanceof Response) return answer;
    data = answer;
    return new Response("opened");
  };
  const tracing = { record_span: ({ fn }: { fn: (span: unknown) => unknown }) => fn({}) };
  const answer = await inside(async () =>
    withRequest({ event, state: { tracing } }, () => handle({ event, resolve } as never)),
  );
  return {
    status: answer.status,
    changed: answer.headers.get("x-ruken-as"),
    json: answer.headers.get("content-type")?.includes("json") ? await answer.json() : null,
    viewer: ran?.viewer?.userId,
    person: ran?.person?.userId,
    using: ran?.using?.id ?? null,
    locals: ran,
    data,
  };
}
const use = (device: string, studio: string | null) =>
  ask(device, "/api/studios/use", useAs, { method: "PUT", body: { studio } });
const follow = (device: string, handle: string, on = true, press: Press = {}) =>
  ask(device, "/api/makers/[handle]/follow", followMaker, {
    method: "PUT",
    params: { handle },
    body: { on },
    ...press,
  });
const like = (device: string, slug: string, on = true, press: Press = {}, kind = "like") =>
  ask(device, "/api/games/[slug]/marks/[kind]", mark, {
    method: "PUT",
    params: { slug, kind },
    body: { on },
    ...press,
  });
const follows = () =>
  db.makerFollow
    .findMany({ select: { followerId: true, makerId: true } })
    .then(rows => rows.map(r => `${r.followerId}>${r.makerId}`).sort());
const acts = () =>
  db.studioAct.findMany({
    orderBy: { id: "asc" },
    select: { studioId: true, byId: true, what: true, on: true, makerId: true, gameId: true },
  });

it("follows back as the studio, and writes down who did it", async () => {
  expect((await use("mia", "fern")).json).toEqual({ done: true });
  expect(await follow("mia", "twackle", true, { as: "fern" })).toMatchObject({
    status: 200,
    json: { on: true },
    viewer: "fern",
    person: "mia",
  });
  expect(await follows()).toEqual(["fern>twackle"]);
  expect(await like("mia", "moss-runner", true, { as: "fern" })).toMatchObject({
    status: 200,
    json: { on: true, count: 1 },
  });
  expect(await like("mia", "moss-runner", true, { as: "fern" }, "save")).toMatchObject({ status: 200 });
  expect(
    await ask("mia", "/api/games/[slug]/follow", followGame, {
      method: "PUT",
      params: { slug: "moss-runner" },
      body: { on: true },
      as: "fern",
    }),
  ).toMatchObject({ status: 200 });
  expect(await follow("mia", "twackle", false, { as: "fern" })).toMatchObject({ status: 200, json: { on: false } });
  const game = (await db.game.findUniqueOrThrow({ where: { slug: "moss-runner" } })).id,
    did = { studioId: "fern", byId: "mia", makerId: null, gameId: game, on: true };
  expect(await acts()).toEqual([
    { ...did, what: "follow", makerId: "twackle", gameId: null },
    { ...did, what: "like" },
    { ...did, what: "save" },
    { ...did, what: "follow" },
    { ...did, what: "follow", makerId: "twackle", gameId: null, on: false },
  ]);
  // The same press again changes nothing, so nothing is written down.
  await like("mia", "moss-runner", true, { as: "fern" });
  expect(await acts()).toHaveLength(5);
  // The studio's like stands beside their own.
  await use("mia", null);
  expect(await like("mia", "moss-runner", true)).toMatchObject({ json: { on: true, count: 2 }, viewer: "mia" });
  expect(await acts()).toHaveLength(5);
});

it("is kept for one phone or computer, and never for a new sign-in", async () => {
  await use("mia", "fern");
  expect(await ask("mia", "/feed", null)).toMatchObject({ viewer: "fern", person: "mia", using: "fern" });
  expect(await ask("mia-computer", "/feed", null)).toMatchObject({ viewer: "mia", using: null });
  await use("mia-computer", "moss");
  expect((await ask("mia", "/feed", null)).viewer).toBe("fern");
  expect((await ask("mia-computer", "/feed", null)).viewer).toBe("moss");
});

it("lets an Owner and someone who can edit use it, and nobody else", async () => {
  expect((await use("leo", "fern")).json).toEqual({ done: true });
  expect((await follow("leo", "twackle", true, { as: "fern" })).viewer).toBe("fern");
  for (const [device, studio] of [
    ["joan", "fern"],
    ["twackle", "fern"],
    ["leo", "moss"],
    ["mia", "twackle"],
    ["mia", "nobody"],
  ] as const) {
    expect((await use(device, studio)).json, device).toEqual({ problem: "gone" });
    expect((await ask(device, "/feed", null)).using, device).toBe(device === "leo" ? "fern" : null);
  }
  // A row that names a studio they may not use, however it came to be, opens nothing.
  await db.session.updateMany({ where: { userId: { in: ["joan", "twackle"] } }, data: { usingId: "fern" } });
  for (const device of ["joan", "twackle"])
    expect(await ask(device, "/feed", null), device).toMatchObject({ viewer: device, using: null });
  // Another site can't switch anyone.
  expect(
    (
      await ask("mia", "/api/studios/use", useAs, {
        method: "PUT",
        body: { studio: "fern" },
        from: "https://elsewhere.test",
      })
    ).status,
  ).toBe(403);
  for (const body of [{}, { studio: 1 }, { studio: "fern", more: 1 }])
    expect((await ask("mia", "/api/studios/use", useAs, { method: "PUT", body })).status).toBe(400);
});

it("does nothing when the page was opened as another account", async () => {
  await use("mia", "fern");
  for (const as of [undefined, "me", "moss", "mia", ""]) {
    expect(await follow("mia", "twackle", true, { as }), String(as)).toMatchObject({ status: 409, changed: "changed" });
    expect(await like("mia", "moss-runner", true, { as }), String(as)).toMatchObject({
      status: 409,
      changed: "changed",
    });
  }
  await use("mia", null);
  for (const as of ["fern", "mia"]) expect((await follow("mia", "twackle", true, { as })).status, as).toBe(409);
  expect(await follows()).toEqual([]);
  expect(await db.gameMark.count()).toBe(0);
  expect(await follow("mia", "twackle", true, { as: "me" })).toMatchObject({ status: 200, viewer: "mia" });
  // Someone who uses no studio can't be one by saying so.
  expect((await follow("twackle", "mia", true, { as: "fern" })).status).toBe(409);
});

it("ends at once for someone let go, made less, or who left, and takes their name off", async () => {
  for (const end of [
    () => removeMember("mia", "fern", "leo"),
    () => leaveStudio("leo", "fern", null),
    () => setRole("mia", "fern", "leo", "numbers"),
  ]) {
    await db.studioAct.deleteMany();
    await db.makerFollow.deleteMany();
    await db.studioMember.upsert({
      where: { studioId_userId: { studioId: "fern", userId: "leo" } },
      create: { studioId: "fern", userId: "leo", role: "numbers", edits: true, joinedAt: new Date() },
      update: { edits: true },
    });
    await use("leo", "fern");
    await follow("leo", "twackle", true, { as: "fern" });
    expect(await apart(end)).toEqual({ done: true });
    expect(await follow("leo", "rude", true, { as: "fern" })).toMatchObject({ status: 409 });
    expect(await ask("leo", "/feed", null)).toMatchObject({ viewer: "leo", using: null });
    expect(await follows()).toEqual(["fern>twackle"]);
    expect((await db.session.findUniqueOrThrow({ where: { id: "leo-session" } })).usingId).toBeNull();
    const [act] = await acts();
    // Someone who can still see numbers is still on the team, so their name stays.
    const stays = await db.studioMember.count({ where: { studioId: "fern", userId: "leo" } });
    expect(act!.byId).toBe(stays ? "leo" : null);
  }
});

it("lets nobody get round a block by being a studio", async () => {
  await db.personLimit.create({ data: { userId: "rude", otherId: "mia", kind: "block", madeAt: new Date() } });
  await use("mia", "fern");
  expect((await follow("mia", "rude", true, { as: "fern" })).status).toBe(404);
  expect(await follows()).toEqual([]);
  const open = () => ask("mia", "/[handle=at]", personPage, { params: { handle: "@rude" } });
  await expect(open()).rejects.toMatchObject({ status: 404 });
  // Someone else on the team may, and it can be undone by anyone who acts for it.
  await use("leo", "fern");
  expect((await follow("leo", "rude", true, { as: "fern" })).status).toBe(200);
  expect((await follow("mia", "rude", false, { as: "fern" })).status).toBe(200);
  expect(await follows()).toEqual([]);
});

it("counts a studio's presses as its person's too, so nobody does more by having studios", async () => {
  const full = (id: string) =>
    db.rateLimit.create({ data: { key: "api:actions:" + id, count: 300, lastRequest: BigInt(Date.now()) } });
  await use("mia", "fern");
  await like("mia", "moss-runner", true, { as: "fern" });
  expect(
    (await db.rateLimit.findMany({ where: { key: { startsWith: "api:actions:" } } })).map(row => row.key).sort(),
  ).toEqual(["api:actions:fern", "api:actions:mia"]);
  await db.rateLimit.deleteMany();
  await full("mia");
  expect((await like("mia", "moss-runner", false, { as: "fern" })).status).toBe(429);
  await db.rateLimit.deleteMany();
  await full("fern");
  expect((await like("mia", "moss-runner", false, { as: "fern" })).status).toBe(429);
  await use("mia", null);
  expect((await like("mia", "moss-runner")).status).toBe(200);
});

it("reposts nothing, and is only itself where it is named", async () => {
  await use("mia", "fern");
  expect((await like("mia", "moss-runner", true, { as: "fern" }, "repost")).status).toBe(404);
  for (const [id, method] of [
    ["/settings", "GET"],
    ["/play/[slug]", "GET"],
    ["/me/owned", "GET"],
    ["/studio/money", "GET"],
    ["/api/me", "DELETE"],
    ["/api/people/[handle]", "PUT"],
    ["/api/play/[slug]", "POST"],
    ["/api/games/[slug]/wishlist", "PUT"],
    ["/api/commands/[id]/undo", "POST"],
    ["/api/studios/use", "PUT"],
    ["/api/feed", "POST"],
  ] as const) {
    const params = { slug: "moss-runner", handle: "twackle", id: "x" };
    expect(await ask("mia", id, null, { method, params }), id).toMatchObject({
      status: 200,
      viewer: "mia",
      person: "mia",
    });
  }
});

it("reads the studio's inbox, whose Follow back says how it stands, and none of its Owner's news", async () => {
  for (const id of ["twackle", "rude", "leo"])
    await db.makerFollow.create({ data: { followerId: id, makerId: "fern", followedAt: new Date(Date.now() - 6e4) } });
  await db.makerFollow.create({ data: { followerId: "fern", makerId: "leo", followedAt: new Date() } });
  await db.personLimit.create({ data: { userId: "rude", otherId: "mia", kind: "block", madeAt: new Date() } });
  await db.moderationNotice.create({
    data: { userId: "fern", kind: "strike", reason: "scam", at: new Date(Date.now() - 6e4) },
  });
  await use("mia", "fern");
  const read = (press: Press = {}) => ask("mia", "/api/inbox", inbox, press);
  expect(await read()).toMatchObject({ status: 409, changed: "changed" });
  const { rows, asOf } = (await read({ as: "fern" })).json as InboxPage;
  expect(rows.map(({ name, kind, following }) => [name, kind, following]).sort()).toEqual([
    ["leo", "follower", true],
    ["rude", "follower", null],
    ["twackle", "follower", false],
  ]);
  const count = async (device: string) =>
    (await ask(device, "/feed", layout)).data as { inboxNew: number; using: unknown };
  expect(await count("mia")).toMatchObject({ inboxNew: 3, using: { id: "fern", name: "fern", photo: null } });
  // Seen by one of the team is seen by all of it, and never by the person.
  expect((await ask("mia", "/api/inbox/seen", seen, { method: "POST", body: { asOf }, as: "fern" })).status).toBe(204);
  expect((await db.inboxState.findMany()).map(row => row.userId)).toEqual(["fern"]);
  expect(await count("mia")).toMatchObject({ inboxNew: 0 });
  // The strike is its Owner's to read, as themselves.
  await use("mia", null);
  const own = (await read()).json as InboxPage;
  expect(own.rows.map(row => row.kind)).toEqual(["moderation"]);
});

it("lets only an Owner mark the Studio inbox seen, whichever account is in use", async () => {
  await use("leo", "fern");
  const asOf = new Date().toISOString();
  const said = (device: string) =>
    ask(device, "/api/inbox/seen", seen, { method: "POST", body: { asOf, studio: "fern" }, as: "fern" });
  expect((await said("leo")).status).toBe(403);
  await use("mia", "fern");
  expect((await said("mia")).status).toBe(204);
});

it("shows its page as its own, which only an Owner may change", async () => {
  const open = async (device: string) => {
    const { data } = await ask(device, "/[handle=at]", personPage, { params: { handle: "@fern" } });
    return data as { profile: { own: boolean; edits: boolean }; own?: { home: unknown }; keep: string };
  };
  await use("mia", "fern");
  await use("leo", "fern");
  expect(await open("mia")).toMatchObject({
    profile: { own: true, edits: true },
    own: { home: null },
    keep: "?as=fern",
  });
  expect(await open("leo")).toMatchObject({ profile: { own: true, edits: false }, own: { home: null } });
  await use("leo", null);
  expect(await open("leo")).toMatchObject({ profile: { own: false, edits: false } });
});

it("keeps the Studio and the rest of Ruken on one studio", async () => {
  await use("mia", "fern");
  const pick = (studio: string | null) => ask("mia", "/api/studios", workIn, { method: "PUT", body: { studio } });
  expect((await pick("moss")).json).toEqual({ done: true });
  expect((await ask("mia", "/feed", null)).using).toBe("moss");
  expect((await pick(null)).json).toEqual({ done: true });
  expect((await ask("mia", "/feed", null)).using).toBeNull();
  // Someone who uses none is still themselves, whichever they work in.
  await pick("fern");
  expect((await ask("mia", "/feed", null)).using).toBeNull();
});

it("forgets what the team did after a year", async () => {
  await use("mia", "fern");
  await follow("mia", "twackle", true, { as: "fern" });
  const day = 864e5;
  await apart(() => sweepActs(new Date(Date.now() + 364 * day), 365));
  expect(await acts()).toHaveLength(1);
  await apart(() => sweepActs(new Date(Date.now() + 366 * day), 365));
  expect(await acts()).toHaveLength(0);
});

it("offers themselves and the studios they own or can edit, each with what is new in its inbox", async () => {
  await follow("twackle", "fern");
  const offered = async (device: string) => {
    const { status, json } = await ask(device, "/api/studios/use", whom);
    expect(status).toBe(200);
    return (json as { accounts: { id: string | null; role: string | null; now: boolean; news: number }[] }).accounts;
  };
  await use("mia", "fern");
  expect(await offered("mia")).toMatchObject([
    { id: null, now: false, news: 0 },
    { id: "fern", role: "owner", now: true, news: 1 },
    { id: "moss", role: "owner", now: false, news: 0 },
  ]);
  expect(await offered("leo")).toMatchObject([
    { id: null, now: true },
    { id: "fern", role: "edit", now: false, news: 1 },
  ]);
  // Someone who only sees numbers has nobody to switch to.
  expect(await offered("joan")).toMatchObject([{ id: null, now: true }]);
});

it("tells the Owners and the people who can edit what the team did, in one list by when, and nobody else", async () => {
  const game = await db.game.findUniqueOrThrow({ where: { slug: "floor-fifty" } }),
    minute = (n: number) => new Date(Date.now() - n * 60_000);
  // 50 of each, turn about, so both run over the page.
  for (let n = 0; n < 50; n++) {
    await db.studioAct.create({
      data: { studioId: "fern", byId: "leo", what: "like", on: true, gameId: game.id, at: minute(200 - 2 * n) },
    });
    await db.gameChange.create({
      data: { gameId: game.id, what: "one_line", before: "a", after: "b", byId: "mia", at: minute(199 - 2 * n) },
    });
  }
  const read = (device: string, query = "") => ask(device, "/api/make/did", did, { query: "?as=fern" + query });
  for (const device of ["mia", "leo"]) {
    const seen: string[] = [];
    let at = Infinity,
      next: string | null = "";
    for (let page = 0; next !== null; page++) {
      const { status, json } = await read(device, next && "&before=" + next);
      expect(status, device).toBe(200);
      const list = json as DidList;
      expect(page).toBeLessThan(3);
      for (const { at: when, act, change } of list.rows) {
        expect(+new Date(when)).toBeLessThan(at);
        at = +new Date(when);
        seen.push(act ? "a" + act.id : "c" + change!.id);
        expect((act ?? change)!.by).toMatchObject({ me: device === (act ? "leo" : "mia") });
      }
      next = list.more;
    }
    expect(new Set(seen).size).toBe(100);
    expect(seen).toHaveLength(100);
  }
  for (const device of ["joan", "twackle"]) expect((await read(device)).json, device).toBeNull();
  for (const before of ["", "1", "start", "0.0", "1.x"])
    expect((await read("mia", "&before=" + before)).status).toBe(400);
  // Someone let go loses it at once, and their name comes off.
  await db.studioMember.deleteMany({ where: { userId: "leo" } });
  expect((await read("leo")).json).toBeNull();
});

it("keeps whoever they blocked or muted, or who blocked them, out of search and the feed as a studio too", async () => {
  type Page = {
    found?: { games: { slug: string }[]; makers: { handle: string }[] };
    browse?: { games: { slug: string }[] };
  };
  const slugs = (value: unknown) =>
    [...JSON.stringify(value ?? null).matchAll(/"slug":"([^"]+)"/g)].map(([, slug]) => slug);
  let next: string | null = null;
  // The feed shows only games with a clip.
  for (const { id, publicId } of await db.game.findMany())
    for (const shape of ["upright", "wide"] as const)
      await db.gameClip.create({
        data: {
          gameId: id,
          shape,
          key: `clips/${publicId}/${shape}-${"a".repeat(16)}.mp4`,
          contentType: "video/mp4",
          bytes: 1,
          ladder: [360],
          width: 360,
          height: 640,
          durationMs: 15_000,
          encodedAt: new Date(),
        },
      });
  const seenBy = async () => {
    const find = async (q: string) => (await ask("mia", "/search", search, { query: "?q=" + q })).data as Page;
    const other = await db.user.findUniqueOrThrow({ where: { id: "leo" }, include: { makerPage: true } });
    const { first } = (await ask("mia", "/feed", feedPage)).data as { first: { next: string | null } };
    next ??= first.next;
    const viewer = { userId: "fern", personId: "mia", ageBand: "adult" } as never;
    return {
      maker: (await find("twackle")).found!.makers.map(({ handle }) => handle),
      game: slugs((await find("moss")).found!.games),
      browse: slugs(((await ask("mia", "/search", search)).data as Page).browse),
      feed: slugs(first),
      more: slugs((await ask("mia", "/api/feed", moreFeed, { query: "?after=" + next })).json),
      behind: slugs(
        await apart(() => feedOf(rootOf(), undefined, "mia").pageForSlug("floor-fifty", undefined, "fern", "adult")),
      ),
      followers: (await apart(() => followsPage(other.makerPage!.handle, viewer, "followers")))!.people.map(
        p => p.handle,
      ),
    };
  };
  const rootOf = () => root as never;
  const root = (await ask("mia", "/feed", null)).locals!.root;
  await db.makerFollow.create({ data: { followerId: "twackle", makerId: "leo", followedAt: new Date() } });
  await use("mia", "fern");
  const all = await seenBy();
  for (const [where, found] of Object.entries(all))
    expect(found, where).toContain(where === "maker" || where === "followers" ? "twackle" : "moss-runner");
  for (const [userId, otherId, kind] of [
    ["twackle", "mia", "block"],
    ["mia", "twackle", "block"],
    ["mia", "twackle", "mute"],
    ["twackle", "fern", "block"],
  ] as const) {
    await db.personLimit.deleteMany();
    await db.personLimit.create({ data: { userId, otherId, kind, madeAt: new Date() } });
    for (const [where, found] of Object.entries(await seenBy())) {
      // A search for a game still finds what someone muted made, for everyone.
      if (kind === "mute" && where === "game") continue;
      expect(found, `${userId} ${kind}s ${otherId}: ${where}`).not.toContain("twackle");
      expect(found, `${userId} ${kind}s ${otherId}: ${where}`).not.toContain("moss-runner");
    }
  }
});

it("has no friends, and shows nobody's friends' feed", async () => {
  await db.makerFollow.create({ data: { followerId: "twackle", makerId: "fern", followedAt: new Date() } });
  await db.user.update({ where: { id: "twackle" }, data: { adultOn: new Date(Date.now() + 400 * 864e5) } });
  try {
    await use("mia", "fern");
    await follow("mia", "twackle", true, { as: "fern" });
    const { data } = await ask("mia", "/[handle=at]", personPage, { params: { handle: "@twackle" } });
    expect((data as { profile: object }).profile).toMatchObject({ relation: "none", privacy: "friends" });
    for (const [id, run] of [
      ["/feed/followed", followed],
      ["/feed/your-turn", yourTurn],
    ] as const)
      await expect(ask("mia", id, run)).rejects.toMatchObject({ status: 303, location: "/feed" });
  } finally {
    await db.user.update({ where: { id: "twackle" }, data: { adultOn: new Date("2020-01-01") } });
  }
});

it("counts reading the inbox on the person first, so one of the team never uses up the studio's reads", async () => {
  await use("mia", "fern");
  await use("leo", "fern");
  const read = (device: string) => ask(device, "/api/inbox", inbox, { as: "fern" });
  await read("mia");
  const row = await db.rateLimit.findMany({ where: { key: { startsWith: "api:inbox:read:" } } });
  expect(row.map(({ key }) => key).toSorted()).toEqual(["api:inbox:read:fern", "api:inbox:read:mia"]);
  await db.rateLimit.updateMany({ where: { key: "api:inbox:read:mia" }, data: { count: 120 } });
  expect((await read("mia")).status).toBe(429);
  expect((await read("leo")).status).toBe(200);
  expect((await db.rateLimit.findUniqueOrThrow({ where: { key: "api:inbox:read:fern" } })).count).toBe(2);
  // The Studio's own inbox counts the same way.
  const work = (device: string) => ask(device, "/api/inbox/studio", studioInbox, { query: "?as=fern" });
  expect((await work("mia")).status).toBe(429);
  expect((await work("leo")).status).toBe(200);
  expect((await db.rateLimit.findUniqueOrThrow({ where: { key: "api:inbox:read:fern" } })).count).toBe(3);
});

it("says in the download which studio each phone or computer uses", async () => {
  await use("mia", "fern");
  const { detailsOf } = await import("../../../src/features/accounts/store/details.ts");
  const { sessions } = (await apart(() => detailsOf(db as never, "mia"))) as never as {
    sessions: { using: { user: { makerPage: { handle: string } } } | null }[];
  };
  expect(sessions.map(({ using }) => using?.user.makerPage.handle ?? null).toSorted()).toEqual(["fern", null]);
});
