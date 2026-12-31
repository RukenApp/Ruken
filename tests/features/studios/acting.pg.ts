// Who someone is at each address once they are on a studio's team: through the site's own hook, and with a computer's key.
import { afterAll, beforeAll, expect, it, mock } from "bun:test";
import { createHmac } from "node:crypto";
import { sha256 } from "../../../src/features/accounts/computer-keys.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { load as numbersPage } from "../../../src/routes/make/[game]/numbers/+page.server.ts";
import { Prisma } from "../../../src/lib/server/generated/prisma/client.ts";
import { GET as list } from "../../../src/routes/api/v1/games/+server.ts";
import { DELETE as throwAway, GET as read } from "../../../src/routes/api/v1/games/[game]/+server.ts";
import { GET as numbers } from "../../../src/routes/api/v1/games/[game]/numbers/+server.ts";
import { GET as studios, PUT as use } from "../../../src/routes/api/v1/studios/+server.ts";
import { GET as team, POST as change } from "../../../src/routes/api/v1/studios/team/+server.ts";
import { GET as invites, POST as answer } from "../../../src/routes/api/v1/studios/invites/+server.ts";
import { GET as github } from "../../../src/routes/api/v1/github/+server.ts";
import { POST as putBack } from "../../../src/routes/api/v1/games/[game]/put-back/+server.ts";
import { GET as changes, POST as answerChange } from "../../../src/routes/api/v1/studios/changes/+server.ts";
import { POST as send } from "../../../src/routes/api/v1/games/[game]/send/+server.ts";
import { booksIn } from "../../support/books.ts";
import { address } from "../../support/worker.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

const origin = "http://localhost:4173",
  secret = "ruken-synthetic-preview-accounts-only";
const siteClient = "../../../src/lib/server/generated/prisma/client.ts",
  built = { ...(await import(siteClient)) };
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
  const at = new Date(),
    adultOn = new Date("2020-01-01");
  for (const id of ["mia", "leo", "stranger"])
    await db.user.create({
      data: {
        id,
        name: id,
        email: id + "@example.test",
        adultOn,
        makerPage: { create: { handle: id, name: id, listed: true } },
        sessions: { create: { id: id + "-session", token: id, expiresAt: new Date(at.getTime() + 864e5) } },
        computerKeys: { create: { name: "Laptop", keyHash: sha256(keyOf(id)) } },
      },
    });
  await db.user.create({
    data: {
      id: "fern",
      name: "Fern",
      email: "studio-fern@studio.invalid",
      adultOn,
      makerPage: { create: { handle: "fern", name: "Fern", listed: true } },
      studio: { create: { startedAt: at } },
    },
  });
  await db.studioMember.createMany({
    data: [
      { userId: "mia", role: "owner" as const },
      { userId: "leo", role: "numbers" as const },
    ].map(row => ({ ...row, studioId: "fern", joinedAt: at, working: true })),
  });
  for (const [slug, makerUserId] of [
    ["moss-run", "fern"],
    ["leos-own", "leo"],
  ] as const)
    await db.game.create({ data: { publicId: slug.replace("-", "") + "abc", slug, makerUserId, name: slug } });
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
    url,
    route: { id },
    params: id.includes("[game]") ? { game } : {},
    isDataRequest: url.pathname.endsWith("/__data.json"),
    locals: {} as App.Locals,
    setHeaders() {},
    cookies: {
      get: (name: string) => jar.get(name),
      set() {},
      delete() {},
      parse: (line: string) => ({ name: line.split("=")[0] }),
    },
    request: new Request(url, {
      method,
      headers: {
        cookie: "rk_session=" + encodeURIComponent(jar.get("rk_session")!),
        ...(method !== "GET" && { origin }),
      },
    }),
  };
  const resolve = async () => {
    ran = event.locals;
    data = await load?.(event as never);
    return new Response("opened");
  };
  const tracing = { record_span: ({ fn }: { fn: (span: unknown) => unknown }) => fn({}) };
  const answered = await address
    .run(database.url, async () =>
      withRequest({ event, state: { tracing } }, () => handle({ event, resolve } as never)),
    )
    .catch((thrown: { status?: number; location?: string }) => {
      if (thrown.status !== 303) throw thrown;
      return thrown;
    });
  const to = answered instanceof Response ? answered.headers.get("location") : answered.location;
  return {
    status: answered.status,
    to,
    as: ran?.viewer?.userId,
    person: ran?.person?.userId,
    studio: ran?.studio?.id,
    data,
  };
}

it("opens the Studio's addresses as the studio for its Owner, and everything else as themselves", async () => {
  for (const [id, over] of [
    ["/make", {}],
    ["/make/new", {}],
    ["/make/page", {}],
    ["/make/[game]/store", {}],
    ["/api/make/[game]/state", { method: "POST" }],
    ["/make/[game]/numbers", { path: "/make/moss-run/numbers/__data.json" }],
  ] as const)
    expect(await visit("mia", id, over), id).toMatchObject({ status: 200, as: "fern", person: "mia", studio: "fern" });
  for (const id of ["/feed", "/inbox", "/settings", "/studio/money", "/make/github/callback"])
    expect(await visit("mia", id), id).toMatchObject({ status: 200, as: "mia", person: "mia", studio: undefined });
  // A stranger is only ever themselves, whatever they ask for.
  expect(await visit("stranger", "/make/[game]/store")).toMatchObject({ as: "stranger", studio: undefined });
});

it("saves for the one a page was opened for, whichever they work in by then", async () => {
  await db.user.create({
    data: {
      id: "moss",
      name: "Moss",
      email: "studio-moss@studio.invalid",
      makerPage: { create: { handle: "moss", name: "Moss", listed: true } },
      studio: { create: { startedAt: new Date() } },
    },
  });
  await db.studioMember.create({ data: { studioId: "moss", userId: "mia", role: "owner", joinedAt: new Date() } });
  const save = (who: string, id: string, as: string) => visit(who, id, { method: "POST", path: id + "?as=" + as });
  for (const id of ["/make/page", "/make/page/[room]", "/api/make/new", "/api/make/page/banner", "/make"]) {
    expect(await save("mia", id, "moss"), id).toMatchObject({ status: 200, as: "moss", person: "mia" });
    expect(await save("mia", id, "me"), id).toMatchObject({ status: 200, as: "mia" });
    // Theirs no more, or never. It is saved nowhere, and never to their own page.
    for (const who of ["mia", "stranger"]) expect((await save(who, id, "gone")).as, id).toBeUndefined();
    expect((await save("stranger", id, "moss")).as, id).toBeUndefined();
    expect(await save("stranger", id, "me"), id).toMatchObject({ status: 200, as: "stranger" });
  }
  // A game says whose it is by itself, and an address that isn't for making games asks nobody.
  expect(await visit("mia", "/make/[game]/store", { path: "/make/moss-run/store?as=moss" })).toMatchObject({
    as: "fern",
  });
  expect(await visit("stranger", "/feed", { path: "/feed?as=moss" })).toMatchObject({ status: 200, as: "stranger" });
  await db.studioMember.deleteMany({ where: { studioId: "moss" } });
});

it("lets someone who sees numbers read those, and leads every other address back", async () => {
  for (const id of ["/make", "/make/[game]", "/make/[game]/numbers", "/make/[game]/reviews"])
    expect(await visit("leo", id), id).toMatchObject({ status: 200, as: "fern", person: "leo" });
  for (const [id, to] of [
    ["/make/new", "/make"],
    ["/make/page", "/make"],
    ["/make/inbox", "/make"],
    ["/make/[game]/store", "/make/moss-run"],
    ["/make/[game]/[question=question]", "/make/moss-run"],
  ] as const) {
    expect(
      await visit("leo", id, { path: id.replace("[game]", "moss-run").replace("[question=question]", "name") }),
      id,
    ).toMatchObject({ status: 303, to, as: undefined });
    expect(
      await visit("leo", id, {
        path: id.replace("[game]", "moss-run").replace("[question=question]", "name") + "/__data.json",
      }),
      id,
    ).toMatchObject({ status: 303, to, as: undefined });
  }
  // A form on a page they may read, and every API that changes something.
  expect(await visit("leo", "/make/[game]/numbers", { method: "POST" })).toMatchObject({ status: 303, as: undefined });
  for (const [id, method] of [
    ["/api/make/[game]/state", "POST"],
    ["/api/make/[game]/reviews", "PUT"],
    ["/api/inbox/studio", "GET"],
  ] as const)
    expect(await visit("leo", id, { method }), id).toMatchObject({ status: 403, as: undefined });
});

it("leaves someone's own games to them while they work in a studio", async () => {
  expect(await visit("leo", "/make/[game]/store", { game: "leos-own" })).toMatchObject({ status: 200, as: "leo" });
  expect(await visit("leo", "/make/github", { path: "/make/github?game=leos-own" })).toMatchObject({
    status: 200,
    as: "leo",
  });
  // GitHub sends them back without the game. What it was for is sealed in what comes back.
  expect(await visit("leo", "/make/github/callback")).toMatchObject({ status: 200, as: "leo", person: "leo" });
});

it("never gives what a game earned to someone who sees numbers or can edit", async () => {
  const books = booksIn(db),
    id = await books.game("fern"),
    at = new Date(Date.now() - 864e5),
    period = at.toISOString().slice(0, 7);
  const sale = await books.sale(id, "fern", at.toISOString());
  await db.ledgerPeriod.createMany({ data: [{ period }], skipDuplicates: true });
  await db.moneyIn.create({
    data: {
      kind: "extra",
      sourceId: sale,
      paymentId: "in-" + sale,
      gameId: id,
      makerUserId: "fern",
      period,
      cents: 499,
      taxCents: 0,
      feeCents: 44,
      makersCents: 319,
      rukenCents: 136,
      rules: 1,
      at,
    },
  });
  const load = numbersPage as never,
    owner = await visit("mia", "/make/[game]/numbers", { game: id, load }),
    looker = await visit("leo", "/make/[game]/numbers", { game: id, load });
  expect(owner.data).toMatchObject({ looks: false, earned: { cents: 319 }, made: { extras: [{ cents: 319 }] } });
  expect(looker.data).toMatchObject({ looks: true, earned: null, made: null });
  const leo = { studioId_userId: { studioId: "fern", userId: "leo" } };
  await db.studioMember.update({ where: leo, data: { edits: true } });
  expect((await visit("leo", "/make/[game]/numbers", { game: id, load })).data).toMatchObject({
    looks: true,
    earned: null,
    made: null,
  });
  await db.studioMember.update({ where: leo, data: { edits: false } });
});

it("shows a computer's key the team, and lets it change that as far as the site does, but for making an Owner", async () => {
  const inside = databasePerRequest(
    () => db as never,
    () => {},
  );
  const call = async (who: string, id: string, run: unknown, method = "GET", body?: object, production = false) => {
    const url = new URL(origin + id),
      headers = {
        authorization: "Bearer " + keyOf(who),
        "content-type": "application/json",
        ...(body && { "content-length": String(JSON.stringify(body).length) }),
      };
    const root = { opensAt: null, auth: { production, secret, baseURL: origin }, files: {}, services: {} };
    const event = {
      url,
      request: new Request(url, { method, headers, body: body && JSON.stringify(body) }),
      route: { id },
      params: {},
      locals: { root },
    };
    const response = await inside({
      event: {} as never,
      resolve: async () => (run as (event: never) => Promise<Response>)(event as never),
    });
    return [response.status, await response.json()] as const;
  };
  const S = "/api/v1/studios",
    T = S + "/team",
    I = S + "/invites",
    names = (rows: { handle: string }[]) => rows.map(({ handle }) => handle);
  expect(await call("mia", S, studios)).toMatchObject([
    200,
    {
      studios: [
        { handle: "mia", now: false },
        { handle: "fern", role: "owner", now: true },
      ],
    },
  ]);
  expect((await call("mia", T, team))[1]).toMatchObject({ studio: "Fern", asked: [] });
  expect(await call("stranger", T, team)).toMatchObject([409, { problem: expect.stringContaining("your own studio") }]);
  // Whoever sees numbers sees the team too, and changes nothing.
  expect((await call("leo", T, team))[0]).toBe(200);
  expect((await call("leo", T, change, "POST", { do: "invite", who: "stranger" }))[0]).toBe(403);
  expect((await call("mia", T, change, "POST", { do: "invite", who: "@stranger", role: "owner" }))[0]).toBe(400);
  const [status, said] = await call("mia", T, change, "POST", { do: "invite", who: "@stranger" });
  expect([status, said.asked]).toEqual([200, [{ handle: "stranger", name: "stranger", role: "numbers" }]]);
  expect(await call("stranger", I, invites)).toEqual([
    200,
    { invites: [{ handle: "fern", studio: "Fern", by: "mia", role: "numbers" }] },
  ]);
  expect((await call("stranger", I, answer, "POST", { studio: "nobody", yes: true }))[0]).toBe(404);
  expect(await call("stranger", I, answer, "POST", { studio: "fern", yes: true })).toEqual([200, { invites: [] }]);
  expect(await call("stranger", S, use, "PUT", { studio: "me" })).toMatchObject([
    200,
    {
      studios: [
        { handle: "stranger", now: true },
        { handle: "fern", now: false },
      ],
    },
  ]);
  expect((await call("stranger", S, use, "PUT", { studio: "leo" }))[0]).toBe(404);
  expect(names((await call("mia", T, change, "POST", { do: "remove", who: "stranger" }))[1].people)).toEqual([
    "mia",
    "leo",
  ]);
  for (const body of [{ do: "remove", who: "mia" }, { do: "owner", who: "leo" }, {}])
    expect((await call("mia", T, change, "POST", body))[0]).toBe(409);
});

it("lets an Owner's key answer what someone who can edit changed, and never that person's own", async () => {
  const at = new Date();
  for (const id of ["ada", "eli"])
    await db.user.create({
      data: {
        id,
        name: id,
        email: id + "@example.test",
        adultOn: new Date("2020-01-01"),
        makerPage: { create: { handle: id, name: id, listed: true } },
        computerKeys: { create: { name: "Laptop", keyHash: sha256(keyOf(id)) } },
      },
    });
  await db.user.create({
    data: {
      id: "reed",
      name: "Reed",
      email: "studio-reed@studio.invalid",
      makerPage: { create: { handle: "reed", name: "Reed", listed: true } },
      studio: { create: { startedAt: at } },
    },
  });
  await db.studioMember.createMany({
    data: [
      { userId: "ada", role: "owner" as const, edits: false },
      { userId: "eli", role: "numbers" as const, edits: true },
    ].map(row => ({ ...row, studioId: "reed", joinedAt: at, working: true })),
  });
  const game = await db.game.create({
    data: {
      publicId: "reedrunabc",
      slug: "reed-run",
      makerUserId: "reed",
      name: "Reed Run",
      oneLine: "Run.",
      playsOn: "phone_and_computer",
      repoFullName: "acme/game",
      ageRating: "age_3",
      about: "Reeds.",
    },
  });
  const pull = await db.gamePull.create({
    data: {
      id: "reed-pull",
      gameId: game.id,
      commitSha: "a".repeat(40),
      fileCount: 1,
      totalBytes: 10n,
      connectHosts: [],
      pulledAt: at,
    },
  });
  await db.game.update({
    where: { id: game.id },
    data: { state: "live", livePullId: pull.id, changedAt: at, heldAnswers: { about: "Reeds in the wind." } },
  });
  await db.gameEdit.create({ data: { gameId: game.id, part: "about", byId: "eli", at } });
  await db.ownerAsk.create({ data: { gameId: game.id, byId: "eli", at } });
  const root = { opensAt: null, auth: { production: false, secret, baseURL: origin }, files: {}, services: {} },
    inside = databasePerRequest(
      () => db as never,
      () => {},
    );
  const call = async (who: string, id: string, run: unknown, body?: object, params = {}) => {
    const sent = body && JSON.stringify(body),
      headers = {
        authorization: "Bearer " + keyOf(who),
        ...(sent && { "content-type": "application/json", "content-length": String(sent.length) }),
      };
    const url = new URL(origin + id),
      request = new Request(url, { method: sent ? "POST" : "GET", headers, body: sent });
    const response = await inside({
      event: {} as never,
      resolve: async () =>
        (run as (event: never) => Promise<Response>)({
          url,
          request,
          route: { id: url.pathname.replace("reed-run", "[game]") },
          params,
          locals: { root },
        } as never),
    });
    return [response.status, await response.json()] as const;
  };
  const C = "/api/v1/studios/changes",
    one = C + "?game=reed-run";
  expect(await call("ada", C, changes)).toMatchObject([
    200,
    { changes: [{ title: "eli changed Reed Run's page", game: "reed-run", achievement: null, back: null }] },
  ]);
  expect(await call("eli", C, changes)).toMatchObject([200, { changes: [] }]);
  expect((await call("leo", C, changes))[0]).toBe(403);
  expect((await call("mia", one, changes))[0]).toBe(404);
  expect(await call("ada", one, changes)).toEqual([
    200,
    {
      title: "eli changed Reed Run's page",
      seen: at.toISOString(),
      lines: [{ label: expect.any(String), before: "Reeds.", after: "Reeds in the wind." }],
    },
  ]);
  // Their own yes is worth nothing, by either way there is to send it.
  for (const body of [
    { do: "ok", game: "reed-run", seen: at.toISOString() },
    { do: "send-back", game: "reed-run", words: "No" },
  ])
    expect((await call("eli", C, answerChange, body))[0]).toBe(403);
  await call("eli", "/api/v1/games/reed-run/send", send, {}, { game: "reed-run" });
  expect((await db.game.findUniqueOrThrow({ where: { id: game.id } })).pendingSince).toBeNull();
  // Before the first time, an Owner is asked whose game it is, with the question for the command line to ask.
  const { heldAnswers } = await db.game.findUniqueOrThrow({ where: { id: game.id } });
  await db.game.update({
    where: { id: game.id },
    data: { state: "draft", heldAnswers: Prisma.DbNull, mineAt: null },
  });
  expect(await call("ada", C, answerChange, { do: "ok", game: "reed-run", seen: at.toISOString() })).toMatchObject([
    400,
    { problem: expect.stringContaining("say you made this game"), mine: { ask: expect.stringContaining("?") } },
  ]);
  expect((await db.game.findUniqueOrThrow({ where: { id: game.id } })).mineAt).toBeNull();
  await db.game.update({ where: { id: game.id }, data: { state: "live", heldAnswers: heldAnswers! } });
  // A yes is to what was read, and to nothing newer.
  expect((await call("ada", C, answerChange, { do: "ok", game: "reed-run", seen: new Date(0).toISOString() }))[0]).toBe(
    409,
  );
  for (const body of [
    { do: "ok", game: "reed-run" },
    { do: "nod", game: "reed-run" },
    { do: "send-back", game: "reed-run", words: "No", language: 7 },
    { do: "send-back", game: "reed-run" },
  ])
    expect((await call("ada", C, answerChange, body))[0]).toBe(400);
  expect(
    (await call("ada", C, answerChange, { do: "send-back", game: "reed-run", words: "Say why it's windy." }))[0],
  ).toBe(200);
  // Nobody asks now, and what is new in it can still be read.
  expect(await call("ada", one, changes)).toMatchObject([
    200,
    { title: "What's new in Reed Run", lines: [{ after: "Reeds in the wind." }] },
  ]);
  expect(await call("eli", C, changes)).toMatchObject([200, { changes: [{ back: "Say why it's windy." }] }]);
  // Nor does putting it back after it was off, whose files come from GitHub, take unread words along.
  await db.game.update({
    where: { id: game.id },
    data: {
      state: "taken_off",
      heldAnswers: Prisma.DbNull,
      about: "Reeds in the wind.",
      changedAt: at,
      repoFullName: "acme/reed",
    },
  });
  await db.gameEdit.createMany({ data: [{ gameId: game.id, part: "about", byId: "eli", at }], skipDuplicates: true });
  expect(await call("ada", "/api/v1/games/reed-run/put-back", putBack, {}, { game: "reed-run" })).toMatchObject([
    409,
    { problem: expect.stringContaining("Look at what's new on the game in Studio") },
  ]);
  expect((await db.game.findUniqueOrThrow({ where: { id: game.id } })).state).toBe("taken_off");
});

it("holds a computer's key to the same", async () => {
  type Handler = (event: never) => Response | Promise<Response>;
  const root = { opensAt: null, auth: { production: false, secret, baseURL: origin }, files: {}, services: {} };
  const inside = databasePerRequest(
    () => db as never,
    () => {},
  );
  const call = async (who: string, id: string, run: unknown, method = "GET", game = "moss-run") => {
    const url = new URL(origin + id.replace("[game]", game)),
      request = new Request(url, { method, headers: { authorization: "Bearer " + keyOf(who) } });
    const response = await inside({
      event: {} as never,
      resolve: async () =>
        (run as Handler)({
          url,
          request,
          route: { id },
          params: id.includes("[game]") ? { game } : {},
          locals: { root },
        } as never),
    });
    return { status: response.status, body: await response.text() };
  };
  const one = "/api/v1/games/[game]",
    rows = one + "/numbers";
  expect(JSON.parse((await call("mia", "/api/v1/games", list)).body)).toMatchObject({
    games: expect.arrayContaining([expect.objectContaining({ game: "moss-run" })]),
  });
  expect((await call("mia", one, read)).status).toBe(200);
  expect(JSON.parse((await call("leo", "/api/v1/games", list)).body)).toMatchObject({
    games: expect.arrayContaining([expect.objectContaining({ game: "moss-run" })]),
  });
  expect((await call("leo", rows, numbers)).status).toBe(200);
  // The whole of a game holds drafts and what Ruken said about it, which the pages don't show them either.
  for (const [run, method] of [
    [read, "GET"],
    [throwAway, "DELETE"],
  ] as const) {
    const { status, body } = await call("leo", one, run, method);
    expect([status, body]).toEqual([403, expect.stringContaining("only see numbers")]);
  }
  expect((await call("leo", one, read, "GET", "leos-own")).status).toBe(200);
  // Which GitHub is connected is about their own.
  expect((await call("leo", "/api/v1/github", github)).status).not.toBe(403);
  expect((await call("stranger", rows, numbers)).status).toBe(404);
  // Made less, and then let go, each holds from the next request on.
  await db.studioMember.update({
    where: { studioId_userId: { studioId: "fern", userId: "mia" } },
    data: { role: "numbers" },
  });
  expect((await call("mia", one, throwAway, "DELETE")).status).toBe(403);
  await db.studioMember.deleteMany({ where: { userId: "mia" } });
  expect((await call("mia", rows, numbers)).status).toBe(404);
  expect(await visit("mia", "/make/[game]/numbers")).toMatchObject({ as: "mia", studio: undefined });
});
