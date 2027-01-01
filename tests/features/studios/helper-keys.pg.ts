// Keys that act for one maker with one role, in a real database: what each may do through the terminal's addresses, what ends one, and
// what GitHub sends by itself.
import { hashPassword } from "better-auth/crypto";
import { afterAll, beforeAll, expect, it, spyOn } from "bun:test";
import { GAMES, seed } from "../../../scripts/seed-preview.ts";
import { accountsOf, type TeamRole } from "../../../src/features/accounts/accounts.ts";
import { fakeGitHub, previewConnection, sampleRepo } from "../../../src/features/gamefiles/fake-github.ts";
import * as githubAdapter from "../../../src/features/gamefiles/github.ts";
import {
  gameFilesRepository,
  githubSendOf,
  sendFromGitHub,
  setGitHubSend,
} from "../../../src/features/gamefiles/gamefiles.ts";
import { applyDecision, createGames, gamesRepository, historyOf } from "../../../src/features/games/games.ts";
import { HISTORY_SINCE } from "../../../src/features/studios/gate.ts";
import {
  answerInvite,
  handOf,
  invite,
  leaveStudio,
  moveGame,
  setRole,
  startStudio,
} from "../../../src/features/studios/studios.ts";
import { systemClock } from "../../../src/lib/clock.ts";
import { databasePerRequest, type PrismaClient } from "../../../src/lib/server/db.ts";
import { POST as keysOnSite } from "../../../src/routes/api/keys/+server.ts";
import { GET as history, POST as undo } from "../../../src/routes/api/v1/history/+server.ts";
import { GET as list, POST as addGame } from "../../../src/routes/api/v1/games/+server.ts";
import { PATCH as answer } from "../../../src/routes/api/v1/games/[game]/+server.ts";
import { GET as numbers } from "../../../src/routes/api/v1/games/[game]/numbers/+server.ts";
import { POST as send } from "../../../src/routes/api/v1/games/[game]/send/+server.ts";
import { POST as takeOff } from "../../../src/routes/api/v1/games/[game]/take-off/+server.ts";
import { GET as keys, POST as changeKeys } from "../../../src/routes/api/v1/keys/+server.ts";
import { GET as me } from "../../../src/routes/api/v1/me/+server.ts";
import { DELETE as signOut } from "../../../src/routes/api/v1/me/key/+server.ts";
import { GET as money } from "../../../src/routes/api/v1/money/+server.ts";
import { GET as page } from "../../../src/routes/api/v1/page/+server.ts";
import { GET as studios, PUT as workFor } from "../../../src/routes/api/v1/studios/+server.ts";
import { asRequest } from "../../support/books.ts";
import type { PrismaClient as Seeded } from "../../support/generated/prisma/client.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

let database: TestDatabase, db: PrismaClient, fern: string;
const origin = "http://localhost:4173",
  { id, slug } = GAMES[0],
  clock = new TestClock(new Date().toISOString());
const rootFor = (production = false) => ({
  opensAt: null,
  auth: { production, secret: "ruken-synthetic-preview-accounts-only", baseURL: origin },
  files: new MemoryFileStore(),
  github: null,
  services: {},
});
const root = rootFor(),
  accounts = () => accountsOf(root as never);
const inside = (work: () => Promise<void>) => () => asRequest(db, work);

type Call = { method?: string; body?: object; params?: object; search?: string; production?: boolean };
async function call(
  key: string,
  route: string,
  run: unknown,
  { method = "GET", body, params = {}, search = "", production = false }: Call = {},
) {
  const url = new URL(origin + route.replace("[game]", slug) + search),
    sent = body && JSON.stringify(body);
  const request = new Request(url, {
    method,
    body: sent,
    headers: {
      authorization: "Bearer " + key,
      ...(sent && { "content-type": "application/json", "content-length": String(sent.length) }),
    },
  });
  let response!: Response;
  await databasePerRequest(
    () => db,
    () => {},
    !production,
  )({
    event: {} as never,
    resolve: async () => {
      response = await (run as (event: never) => Promise<Response>)({
        url,
        request,
        route: { id: route },
        params: route.includes("[game]") ? { game: slug, ...params } : params,
        locals: { root: rootFor(production) },
      } as never);
      return new Response();
    },
  });
  const said = await response.text();
  return { status: response.status, said: said ? JSON.parse(said) : null };
}
async function make(userId: string, makerId: string, role: TeamRole, name = role + " key") {
  const made = await asRequest(db, () => accounts().makeHelperKey({ userId, makerId, role, name }));
  if (made.key === undefined) throw new Error(made.problem);
  return made.key;
}
const row = () => db.game.findUniqueOrThrow({ where: { id } });

beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  await seed(db as unknown as Seeded);
  for (const name of ["mia", "leo", "noa"])
    await db.user.create({
      data: {
        id: name,
        name,
        email: name + "@example.test",
        adultOn: new Date("2020-01-01"),
        makerPage: { create: { handle: name, name, listed: true } },
      },
    });
  await db.makerFollow.createMany({
    data: ["leo", "noa"]
      .flatMap(name => [
        ["mia", name],
        [name, "mia"],
      ])
      .map(([followerId, makerId]) => ({ followerId: followerId!, makerId: makerId!, followedAt: new Date() })),
  });
  await asRequest(db, async () => {
    const said = await startStudio("mia", "Pixel Fern", "pixelfernteam", undefined, clock);
    if (!("id" in said)) throw new Error(JSON.stringify(said));
    fern = said.id;
    await db.game.update({ where: { id }, data: { makerUserId: fern } });
    await createGames(gamesRepository(), clock).recordAgreement(fern);
    for (const [name, role] of [
      ["leo", "edit"],
      ["noa", "numbers"],
    ] as const) {
      await invite("mia", fern, name, role, clock);
      await answerInvite(name, fern, true, clock);
    }
  });
}, 60_000);
afterAll(async () => {
  await database?.stop();
});

it(
  "gives nobody a key that does more than they may, and keeps only its hash",
  inside(async () => {
    for (const [who, role] of [
      ["leo", "owner"],
      ["noa", "edit"],
      ["noa", "owner"],
    ] as const)
      expect(await accounts().makeHelperKey({ userId: who, makerId: fern, role, name: "Too much" })).toEqual({
        problem: "gone",
      });
    expect(
      await accounts().makeHelperKey({ userId: "leo", makerId: "mia", role: "numbers", name: "Not mine" }),
    ).toEqual({ problem: "gone" });
    expect(await accounts().makeHelperKey({ userId: "mia", makerId: fern, role: "edit", name: "  " })).toEqual({
      problem: "name",
    });
    expect(
      await accounts().makeHelperKey({ userId: "mia", makerId: fern, role: "edit", name: "x".repeat(61) }),
    ).toEqual({ problem: "long" });
    const key = await make("mia", fern, "edit", " Claude \n helper ");
    const kept = await db.helperKey.findFirstOrThrow({ where: { userId: "mia" } });
    expect(kept).toMatchObject({ name: "Claude helper", makerId: fern, lastUsedAt: null });
    expect(JSON.stringify(kept)).not.toContain(key);
    // Nobody else sees it, a studio's other people included.
    expect([
      (await accounts().helperKeysOf("mia", fern)).length,
      (await accounts().helperKeysOf("leo", fern)).length,
      (await accounts().helperKeysOf("mia", "mia")).length,
    ]).toEqual([1, 0, 0]);
    await accounts().removeHelperKey("leo", kept.id);
    expect((await call(key, "/api/v1/me", me)).status).toBe(200);
    await accounts().removeHelperKey("mia", kept.id);
    expect((await call(key, "/api/v1/me", me)).status).toBe(401);
  }),
);

it("never lets a helper say whose game it is, even with an Owner's key", async () => {
  const key = await make("mia", fern, "owner"),
    { state, mineAt } = await row();
  await db.game.update({ where: { id }, data: { state: "draft", mineAt: null } });
  const G = "/api/v1/games/[game]/send";
  expect(await call(key, G, send, { method: "POST", body: { mine: true } })).toMatchObject({
    status: 403,
    said: { problem: expect.stringContaining("Only a person") },
  });
  expect(await row()).toMatchObject({ state: "draft", mineAt: null });
  await db.game.update({ where: { id }, data: { state, mineAt } });
});

it("lets a key that can edit change a game's page, say which key did it, and never send it", async () => {
  const key = await make("mia", fern, "edit", "Claude"),
    G = "/api/v1/games/[game]";
  expect((await call(key, "/api/v1/games", list)).said.games.map((one: { game: string }) => one.game)).toContain(slug);
  expect((await call(key, G, answer, { method: "PATCH", body: { about: "Written by a key." } })).status).toBe(200);
  expect(await row()).toMatchObject({ heldAnswers: { about: "Written by a key." }, pendingSince: null });
  expect(await db.gameChange.findFirstOrThrow({ orderBy: { id: "desc" } })).toMatchObject({
    what: "about",
    byId: "mia",
    helper: "Claude",
  });
  // Its person is an Owner, and it isn't.
  await call(key, G + "/send", send, { method: "POST", body: {} });
  expect((await row()).pendingSince).toBeNull();
  for (const [route, run, method] of [
    [G + "/take-off", takeOff, "POST"],
    ["/api/v1/games", addGame, "POST"],
    ["/api/v1/page", page, "GET"],
    ["/api/v1/money", money, "GET"],
    ["/api/v1/studios", workFor, "PUT"],
    ["/api/v1/keys", keys, "GET"],
  ] as const)
    expect(
      (await call(key, route, run, { method, ...(method !== "GET" && { body: { studio: "me", name: "New" } }) }))
        .status,
      route,
    ).toBe(403);
  const line = (await call(key, "/api/v1/history", history)).said.changes[0];
  expect(line).toMatchObject({
    title: `Your AI helper changed ${(await row()).name}'s About`,
    line: expect.stringMatching(/^Using "Claude"/),
  });
  expect((await call(key, "/api/v1/history", undo, { method: "POST", body: { undo: line.id } })).status).toBe(403);
  // An Owner's own key undoes it.
  const owners = await make("mia", fern, "owner");
  expect((await call(owners, "/api/v1/history", undo, { method: "POST", body: { undo: line.id } })).status).toBe(200);
  expect((await row()).heldAnswers).toBeNull();
  for (const bad of [0, 1.5, "1", 2 ** 31, null])
    expect((await call(owners, "/api/v1/history", undo, { method: "POST", body: { undo: bad } })).status).toBe(404);
});

it("lets a key that sees numbers read them and change nothing, and none of them reach another maker", async () => {
  const key = await make("leo", fern, "numbers"),
    own = await make("leo", "leo", "edit"),
    G = "/api/v1/games/[game]";
  expect((await call(key, G + "/numbers", numbers)).status).toBe(200);
  // Its person can edit there.
  expect((await call(key, G, answer, { method: "PATCH", body: { about: "No." } })).status).toBe(403);
  expect((await call(key, "/api/v1/history", history)).status).toBe(403);
  expect(
    (await call(key, "/api/v1/studios", studios)).said.studios.map((one: { handle: string }) => one.handle),
  ).not.toContain("leo");
  // One for their own games finds nothing of the studio.
  expect((await call(own, "/api/v1/games", list)).said.games).toEqual([]);
  expect((await call(own, G + "/numbers", numbers)).status).toBe(403);
  expect(
    (await call(own, "/api/v1/studios", studios)).said.studios.map((one: { handle: string }) => one.handle),
  ).toEqual(["leo"]);
});

it("shows a computer that may do everything its keys, and makes none there that does all an Owner may", async () => {
  const { sha256 } = await import("../../../src/features/accounts/computer-keys.ts"),
    computer = "rk_" + "mia".padEnd(52, "a"),
    K = "/api/v1/keys";
  await db.computerKey.create({ data: { userId: "mia", name: "Laptop", keyHash: sha256(computer) } });
  await db.studioMember.updateMany({ where: { userId: "mia" }, data: { working: true } });
  expect(
    (await call(computer, K, changeKeys, { method: "POST", body: { do: "make", name: "Build", role: "owner" } }))
      .status,
  ).toBe(400);
  const { status, said } = await call(computer, K, changeKeys, {
    method: "POST",
    body: { do: "make", name: "Build", role: "numbers" },
  });
  expect([status, said.key]).toEqual([200, expect.stringMatching(/^rk_[a-z2-7]{52}$/)]);
  expect((await call(computer, K, keys)).said.keys).toContainEqual({
    name: "Build",
    role: "Can see numbers",
    used: expect.stringContaining("not used yet"),
  });
  expect((await call(said.key, K, keys)).status).toBe(403);
  expect((await call(computer, K, changeKeys, { method: "POST", body: { do: "remove", name: "build" } })).status).toBe(
    200,
  );
  expect((await call(computer, K, changeKeys, { method: "POST", body: { do: "remove", name: "build" } })).status).toBe(
    404,
  );
  // Before its day there is none of this on ruken.io, and a key from a preview's time opens nothing.
  const key = await make("mia", fern, "owner", "Early"),
    dayBefore = spyOn(systemClock, "epochMs").mockReturnValue(Date.parse(HISTORY_SINCE!) - 1);
  expect((await call(computer, K, keys, { production: true })).status).toBe(404);
  expect((await call(computer, "/api/v1/history", history, { production: true })).status).toBe(404);
  expect((await call(key, "/api/v1/games", list, { production: true })).status).toBe(403);
  dayBefore.mockRestore();
  expect((await call(computer, K, keys, { production: true })).status).toBe(200);
  expect((await call(key, "/api/v1/games", list, { production: true })).status).toBe(200);
});

it(
  "signs a key out by itself, stops one that lay unused, and keeps at most 20",
  inside(async () => {
    const key = await make("noa", fern, "numbers", "Once");
    expect((await call(key, "/api/v1/me/key", signOut, { method: "DELETE" })).status).toBeLessThan(300);
    expect((await call(key, "/api/v1/me", me)).status).toBe(401);
    const old = await make("noa", fern, "numbers", "Old");
    await db.helperKey.updateMany({ where: { userId: "noa" }, data: { createdAt: new Date(Date.now() - 91 * 864e5) } });
    expect((await call(old, "/api/v1/me", me)).status).toBe(401);
    expect(await accounts().helperKeysOf("noa", fern)).toMatchObject([{ name: "Old", stopped: true }]);
    await db.helperKey.createMany({
      data: Array.from({ length: 19 }, (_, n) => ({
        userId: "noa",
        makerId: "noa",
        name: "K" + n,
        keyHash: "hash" + n,
        role: "numbers" as const,
        createdAt: new Date(),
      })),
    });
    expect(
      await accounts().makeHelperKey({ userId: "noa", makerId: fern, role: "numbers", name: "One more" }),
    ).toMatchObject({ problem: expect.stringMatching(/full|many/) });
  }),
);

it(
  "does what its person may do now: less when they may less, and nothing once they left",
  inside(async () => {
    const key = await make("leo", fern, "edit", "Leo's"),
      G = "/api/v1/games/[game]",
      change = () => call(key, G, answer, { method: "PATCH", body: { about: "By Leo's key." } });
    expect((await change()).status).toBe(200);
    await setRole("mia", fern, "leo", "numbers", clock);
    expect((await change()).status).toBe(403);
    await setRole("mia", fern, "leo", "edit", clock);
    await leaveStudio("leo", fern, null, clock);
    expect(await db.helperKey.count({ where: { userId: "leo", makerId: fern } })).toBe(0);
    expect((await call(key, "/api/v1/me", me)).status).toBe(401);
    // One for their own games stays.
    expect(await db.helperKey.count({ where: { userId: "leo", makerId: "leo" } })).toBe(1);
    await createGames(gamesRepository(undefined, undefined, handOf("mia", { role: "owner" })), clock).takeBackHeld(
      slug,
      fern,
    );
  }),
);

it("answers the site only for whoever may, from its own pages", async () => {
  const press = async (who: string | null, body: object, from = origin) => {
    const url = new URL(origin + "/api/keys"),
      sent = JSON.stringify(body);
    let response!: Response;
    await asRequest(db, async () => {
      response = await keysOnSite({
        url,
        request: new Request(url, {
          method: "POST",
          body: sent,
          headers: { origin: from, "content-type": "application/json", "content-length": String(sent.length) },
        }),
        locals: { root, person: who && { userId: who, sessionId: "here" } },
        getClientAddress: () => "192.0.2.9",
      } as never);
    });
    const said = await response.text();
    return { status: response.status, said: said ? JSON.parse(said) : null };
  };
  expect((await press("mia", { do: "github", as: fern, on: true }, "https://elsewhere.test")).status).toBe(403);
  expect((await press(null, { do: "github", as: fern, on: true })).status).toBe(401);
  expect((await press("noa", { do: "github", as: fern, on: true })).said).toEqual({ problem: "gone" });
  const password = "eight123",
    keys = () => db.helperKey.count({ where: { userId: "mia", name: "On site" } });
  await db.user.update({
    where: { id: "mia" },
    data: {
      emailVerified: true,
      accounts: { create: { accountId: "mia", providerId: "credential", password: await hashPassword(password) } },
    },
  });
  // A key outlives the visit, so an open screen isn't enough to make one.
  for (const wrong of [undefined, "", "notright"])
    expect(
      (await press("mia", { do: "make", as: fern, name: "On site", role: "owner", password: wrong })).said,
    ).toEqual({ problem: "wrongpw" });
  expect(await keys()).toBe(0);
  expect((await press("mia", { do: "make", as: fern, name: "On site", role: "owner", password })).said).toEqual({
    key: expect.stringMatching(/^rk_/),
  });
  expect((await press("mia", { do: "make", as: fern, name: "On site", role: "king" })).status).toBe(400);
  expect((await press("mia", { do: "github", as: fern, on: true })).said).toEqual({ done: true });
  await asRequest(db, async () => {
    expect(await githubSendOf(fern)).toMatchObject({ byId: "mia" });
  });
});

it(
  "sends new files from GitHub once, only while nothing else waits, and only while an Owner wants it",
  inside(async () => {
    const said = { sha: "c".repeat(40), at: new Date(clock.epochMs() - 864e5).toISOString() },
      open = Object.assign(async () => {}, {});
    const github = { ...fakeGitHub(), commitOf: async () => ({ ...said, title: "New" }) },
      adapter = spyOn(githubAdapter, "githubOf").mockResolvedValue(github);
    const run = () => {
      clock.advance(3_600_000);
      return sendFromGitHub(root as never, open as never, clock);
    };
    await gameFilesRepository().remember(fern, [previewConnection]);
    await db.game.updateMany({
      where: { makerUserId: fern, id: { not: id } },
      data: { repoFullName: null, zipName: "x.zip" },
    });
    await db.game.update({
      where: { id },
      data: { repoFullName: sampleRepo, repoBranch: null, zipName: null, heldAnswers: undefined },
    });
    await setGitHubSend(fern, "mia", new Date(clock.epochMs()));
    // What was there before that day waits for someone to send it.
    expect(await run()).toBe(0);
    expect((await row()).pendingSince).toBeNull();
    Object.assign(said, { sha: "d".repeat(40), at: new Date(clock.epochMs()).toISOString() });
    // Nor does it take along what a person hasn't sent.
    const games = createGames(gamesRepository(undefined, undefined, handOf("mia", { role: "owner" })), clock);
    await games.answers(slug, fern, { question: "about", about: "Not ready." });
    expect(await run()).toBe(0);
    await games.takeBackHeld(slug, fern);
    expect(await run()).toBe(1);
    const { pendingSince, pendingPullId, changedAt } = await row();
    expect(pendingSince).not.toBeNull();
    expect(await db.gameChange.findFirstOrThrow({ where: { what: "sent" }, orderBy: { id: "desc" } })).toMatchObject({
      byId: "mia",
      helper: "GitHub",
    });
    expect(await run()).toBe(0);
    // Sent back, it isn't sent again until there is something newer.
    await applyDecision(id, { decision: "accepted", state: "live", pullId: pendingPullId!, seen: changedAt }, clock);
    expect(await run()).toBe(0);
    await db.studioMember.updateMany({ where: { userId: "mia" }, data: { role: "numbers" } });
    Object.assign(said, { sha: "e".repeat(40), at: new Date(clock.epochMs()).toISOString() });
    expect(await run()).toBe(0);
    expect(await db.gitHubSend.count()).toBe(0);
    await db.studioMember.updateMany({ where: { userId: "mia" }, data: { role: "owner" } });
    expect(await run()).toBe(0);
    adapter.mockRestore();
  }),
);

it(
  "moves a game to a studio with its history, away from the keys for its maker's own games, and sends only files from after the move",
  inside(async () => {
    const said = { sha: "f".repeat(40), at: "" },
      G = "/api/v1/games/[game]",
      day = () => new Date(clock.epochMs()).toISOString(),
      open = Object.assign(async () => {}, {});
    const adapter = spyOn(githubAdapter, "githubOf").mockResolvedValue({
      ...fakeGitHub(),
      commitOf: async () => ({ ...said, title: "New" }),
    });
    const run = () => {
      clock.advance(3_600_000);
      return sendFromGitHub(root as never, open as never, clock);
    };
    await db.gameChange.deleteMany();
    await db.game.update({ where: { id }, data: { makerUserId: "mia" } });
    const own = await make("mia", "mia", "edit", "Night helper"),
      theirs = await make("mia", fern, "edit", "Fern helper");
    const change = (key: string, about: string) => call(key, G, answer, { method: "PATCH", body: { about } });
    expect([(await change(own, "Softer moss.")).status, (await change(theirs, "Not yet.")).status]).toEqual([200, 403]);
    // Both send what is new by themselves, the studio for longer than its new game is there.
    for (const maker of ["mia", fern]) await setGitHubSend(maker, "mia", new Date(clock.epochMs()));
    await db.gitHubSeen.create({ data: { gameId: id, commitSha: "0".repeat(40), at: new Date(clock.epochMs()) } });
    clock.advance(3_600_000);
    said.at = day();
    clock.advance(60_000);
    expect(await moveGame("mia", fern, slug, false, clock)).toEqual({ done: true });
    expect(await db.gitHubSeen.findMany()).toMatchObject([{ gameId: id, commitSha: "" }]);

    expect([(await change(own, "Still mine?")).status, (await change(theirs, "Softest moss.")).status]).toEqual([
      403, 200,
    ]);
    const { rows } = await historyOf(fern, { personId: "leo", edits: true });
    expect(rows.map(({ helper, by }) => [helper, by?.name])).toEqual([
      ["Fern helper", "mia"],
      ["Night helper", "mia"],
    ]);
    expect((await historyOf("mia", { personId: "mia", edits: false })).rows).toEqual([]);

    await createGames(gamesRepository(undefined, undefined, handOf("mia", { role: "owner" })), clock).takeBackHeld(
      slug,
      fern,
    );
    // What was on GitHub before the move waits for somebody to send it.
    expect([await run(), await run()]).toEqual([0, 0]);
    Object.assign(said, { sha: "1".repeat(40), at: day() });
    expect(await run()).toBe(1);
    adapter.mockRestore();
  }),
);
