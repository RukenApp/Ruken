import { beforeAll, afterAll, it, expect, spyOn } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { startTestDatabase, type TestDatabase } from "../features/accounts/database.ts";
import { databasePerRequest } from "../../src/lib/server/db.ts";
import { accountsOf, COMPUTER_WORDS } from "../../src/features/accounts/accounts.ts";
import { sha256 } from "../../src/features/accounts/computer-keys.ts";
import { POST as start } from "../../src/routes/api/v1/sign-in/start/+server.ts";
import { POST as finish } from "../../src/routes/api/v1/sign-in/finish/+server.ts";
import { GET as me } from "../../src/routes/api/v1/me/+server.ts";
import { DELETE as signOut } from "../../src/routes/api/v1/me/key/+server.ts";

import { createUser } from "../features/accounts/create-user.ts";
import { MemoryFileStore } from "../support/memory-file-store.ts";
import { TestClock } from "../support/test-clock.ts";
import { finishGitHub, startGitHub } from "../../src/features/gamefiles/gamefiles.ts";
import { createChecks } from "../../src/features/checks/checks.ts";
import { POST as review } from "../../src/routes/jobs/review/+server.ts";
import { POST as answers } from "../../src/routes/api/make/[game]/answers/+server.ts";
import { POST as pictures } from "../../src/routes/api/make/[game]/pictures/+server.ts";
import * as games from "../../src/routes/api/v1/games/+server.ts";
import * as game from "../../src/routes/api/v1/games/[game]/+server.ts";
import * as files from "../../src/routes/api/v1/games/[game]/files/+server.ts";
import { PUT as video } from "../../src/routes/api/v1/games/[game]/videos/[shape]/+server.ts";
import { DELETE as keep } from "../../src/routes/api/v1/games/[game]/waiting/[part]/+server.ts";
import { POST as send } from "../../src/routes/api/v1/games/[game]/send/+server.ts";
import { POST as update } from "../../src/routes/api/v1/games/[game]/new-version/+server.ts";
import { POST as off } from "../../src/routes/api/v1/games/[game]/take-off/+server.ts";
import { POST as back } from "../../src/routes/api/v1/games/[game]/put-back/+server.ts";
import * as agreement from "../../src/routes/api/v1/agreement/+server.ts";
import { GET as github } from "../../src/routes/api/v1/github/+server.ts";
import { GET as repos } from "../../src/routes/api/v1/github/repos/+server.ts";
import { GET as branches } from "../../src/routes/api/v1/github/repos/[owner]/[repo]/branches/+server.ts";

const tasks: (() => Promise<void>)[] = [];
let db: TestDatabase;
let userId: string;
const root = {
  auth: { production: false, secret: "test-secret", baseURL: "http://localhost" },
  files: new MemoryFileStore(), jobs: { secret: "example" },
  play: { siteOrigin: "https://example.test", gameAddressPattern: "https://{name}.games.test", pathHost: "", passSecret: "example" },
  runInBackground: (task: () => Promise<void>) => tasks.push(task),
  placeOf: () => ({ city: null, country: null }),
} as unknown as App.Locals["root"];
const routes = Object.entries({
  "POST /api/v1/sign-in/start": start, "POST /api/v1/sign-in/finish": finish,
  "GET /api/v1/games": games.GET, "POST /api/v1/games": games.POST,
  "GET /api/v1/games/:game": game.GET, "PATCH /api/v1/games/:game": game.PATCH, "DELETE /api/v1/games/:game": game.DELETE,
  "PATCH /api/v1/games/:game/files": files.PATCH, "DELETE /api/v1/games/:game/files": files.DELETE,
  "PUT /api/v1/games/:game/videos/:shape": video, "DELETE /api/v1/games/:game/waiting/:part": keep,
  "POST /api/v1/games/:game/send": send, "POST /api/v1/games/:game/new-version": update,
  "POST /api/v1/games/:game/take-off": off, "POST /api/v1/games/:game/put-back": back,
  "GET /api/v1/agreement": agreement.GET, "POST /api/v1/agreement": agreement.POST,
  "GET /api/v1/github": github, "GET /api/v1/github/repos": repos,
  "GET /api/v1/github/repos/:owner/:repo/branches": branches,
  "POST /jobs/review": review,
  "POST /api/make/:game/answers": answers, "POST /api/make/:game/pictures": pictures,
  "GET /api/v1/me": me, "DELETE /api/v1/me/key": signOut,
}).map(([route, handler]) => {
  const [method, pathname] = route.split(" ");
  return { method, pattern: new URLPattern({ pathname }), handler };
});

beforeAll(async () => {
  db = await startTestDatabase();
  const user = await db.prisma.user.create({ data: {
    name: "Player", phoneNumber: "+13125550112", email: "player@test.ruken.invalid",
    makerPage: { create: { name: "Player", handle: "player.one", listed: false } },
  } });
  userId = user.id;
});
afterAll(async () => { await db?.stop(); });

async function dispatch(request: Request) {
  const url = new URL(request.url);
  const route = routes.find(r => r.method === request.method && r.pattern.test(request.url));
  if (!route) return new Response(null, { status: 404 });
  const { handler } = route;
  const params = route.pattern.exec(request.url)!.pathname.groups;
  if (params.game) params.game = decodeURIComponent(params.game);
  const viewer = url.pathname.startsWith("/api/make/") ? { userId } : null;
  const event = { request, url, params, locals: { root, viewer }, getClientAddress: () => "127.0.0.1" } as never;
  return databasePerRequest(() => db.prisma, () => {})({ event, resolve: async () => {
    const response = await handler(event);
    if (url.pathname.startsWith("/api/v1/")) expect(response.headers.get("cache-control")).toBe("no-store");
    for (const task of tasks.splice(0)) await task();
    return response;
  } });
}

it("runs the pinned CLI from sign-in through review, live changes, removal and sign-out", async () => {
  const dir = mkdtempSync(join(tmpdir(), "ruken-cli-"));
  const file = join(dir, "key");
  const service = accountsOf(root, db.prisma);
  const server = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch: dispatch });
  const origin = "http://localhost:" + server.port;
  async function cli(command: string, input = "") {
    const child = Bun.spawn(["node", "packages/ruken/bin.js", ...command.split(" ")], {
      env: { PATH: process.env.PATH, RUKEN_URL: origin, RUKEN_NO_BROWSER: "1", RUKEN_KEY_FILE: file, RUKEN_POLL_MS: "100" },
      stdin: new TextEncoder().encode(input + "\n"), stdout: "pipe", stderr: "pipe", timeout: 12000,
    });
    let out = "";
    let approved = false;
    try {
      for await (const chunk of child.stdout) {
        out += new TextDecoder().decode(chunk);
        if (command === "github connect" && !approved && out.includes("/make/github")) {
          await databasePerRequest(() => db.prisma, () => {})({ event: {} as never, resolve: async () => {
            const link = await startGitHub(root, userId, new URLSearchParams());
            expect(await finishGitHub(root, userId, new URL(link, origin).searchParams)).toBe("/make");
            return new Response();
          } });
          approved = true;
        }
        const code = /[A-Z]{4}-[A-Z]{4}/.exec(out)?.[0];
        if (code && !approved) {
          expect((await service.lookAtSignIn(code, "127.0.0.1")).found).toBe(true);
          expect(await service.answerSignIn({ code, userId, yes: true })).toBe("yes");
          approved = true;
        }
      }
      expect(await child.exited, command + " " + await new Response(child.stderr).text()).toBe(0);
      return out;
    } finally {
      if (child.exitCode === null) child.kill();
    }
  }
  try {
    expect(await cli("sign-in")).toContain("Signed in as @player.one. You can close the browser.");
    const key = readFileSync(file, "utf8").trim();
    expect(key).toMatch(/^rk_[a-z2-7]{52}$/);
    expect(await db.prisma.computerKey.count({ where: { userId, keyHash: sha256(key) } })).toBe(1);
    expect(await cli("whoami")).toContain("You're signed in as @player.one.");
    await makerJourney(cli, origin, key, dir);
    expect(await cli("sign-out")).toContain("Signed out. This computer can't use your Ruken any more.");
    expect(existsSync(file)).toBe(false);
    const response = await dispatch(new Request(origin + "/api/v1/me", { headers: { authorization: "Bearer " + key } }));
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ problem: COMPUTER_WORDS.signInAgain });
  } finally {
    await server.stop(true);
    rmSync(dir, { recursive: true, force: true });
  }
}, 60000);

it("pins start, pending, slow, declined, incorrect and expired answers", async () => {
  const service = accountsOf(root, db.prisma);
  const post = (path: string, body: unknown) => dispatch(new Request("http://localhost/api/v1/sign-in/" + path,
    { method: "POST", body: JSON.stringify(body) }));
  for (const scenario of ["waiting", "no", "wrong", "expired"]) {
    const started = await post("start", {});
    expect(started.status).toBe(200);
    const input = await started.json();
    expect(input.link).toBe("http://localhost/me/link?code=" + input.code);
    expect(input.secondsLeft).toBeGreaterThan(598);
    expect(input.wait).toBe(COMPUTER_WORDS.slowDown);
    if (scenario === "no") await service.answerSignIn({ code: input.code, userId, yes: false });
    if (scenario === "wrong") input.deviceSecret = "incorrect";
    if (scenario === "expired") await db.prisma.computerSignIn.update({ where: { code: input.code }, data: { expiresAt: new Date(0) } });
    const result = await post("finish", input);
    if (scenario === "waiting") {
      expect(result.status).toBe(202);
      expect(await result.json()).toEqual({ waiting: true });
      const again = await post("finish", input);
      expect(again.status).toBe(429);
      expect(await again.json()).toEqual({ problem: COMPUTER_WORDS.slowDown });
    } else {
      expect(result.status).toBe(scenario === "no" ? 403 : 404);
      expect(await result.json()).toEqual({ problem: scenario === "no" ? COMPUTER_WORDS.pressedNo :
        scenario === "expired" ? COMPUTER_WORDS.codeRanOut : COMPUTER_WORDS.wrongCode });
    }
  }
});

async function makerJourney(cli: (command: string, input?: string) => Promise<string>, origin: string, key: string, dir: string) {
  const slug = "moon-run";
  const saved = "Saved. See Moon Run with: npx ruken game moon-run\n";
  const state = async () => {
    const response = await dispatch(new Request(origin + "/api/v1/games/" + slug, { headers: { authorization: "Bearer " + key } }));
    expect(response.status).toBe(200);
    return response.json();
  };
  expect(await cli("new Moon Run")).toBe('Started Moon Run. Its address is moon-run. Next: npx ruken set moon-run line "<what it is, in one line>"\n');
  expect(await cli("games")).toBe("Moon Run (moon-run): Not finished. Go on from question 2.\n");
  expect(await cli("set moon-run line Run home")).toBe(saved);
  expect(await cli("set moon-run websites example.org")).toBe(saved);
  expect(await cli("set moon-run age 18 --marks gore")).toBe(saved);
  expect(await cli("set moon-run marks none")).toBe(saved);
  expect(await cli("set moon-run age 3")).toBe(saved);
  expect(await cli("github")).toBe("GitHub is not connected yet. Connect it with: npx ruken github connect\n");
  expect(await cli("github connect")).toBe(`Open ${origin}/make/github and follow GitHub's steps. I'll wait here.
Connected. Ruken can see 3 game folders on GitHub. See them with: npx ruken repos
`);
  expect(await cli("repos")).toBe(`preview-maker/sample-game (main branch: main)
preview-maker/star-quest (main branch: main)
preview-maker/unfinished (main branch: main)
`);
  expect(await cli("branches preview-maker/sample-game")).toBe("Branches of preview-maker/sample-game:\nmain\n");
  expect(await cli("files moon-run preview-maker/sample-game")).toBe(saved);
  expect((await state()).files).toEqual({ repo: "preview-maker/sample-game", branch: null, folder: "" });
  const defaultBranch = await dispatch(new Request(origin + "/api/v1/games/moon-run/files", { method: "PATCH",
    headers: { authorization: "Bearer " + key }, body: JSON.stringify({ repo: "preview-maker/sample-game" }) }));
  expect(defaultBranch.status).toBe(200);
  expect((await defaultBranch.json()).files.branch).toBeNull();
  const selection = await dispatch(new Request(origin + "/api/v1/games/moon-run/files", { method: "PATCH",
    headers: { authorization: "Bearer " + key }, body: JSON.stringify({ repo: "preview-maker/sample-game", branch: "main" }) }));
  expect(selection.status).toBe(200);
  const movie = readFileSync("src/stories/clips/tall.mp4");
  movie.writeUInt32BE(15000, movie.indexOf("mvhd") + 20);
  const file = join(dir, "run.mp4");
  writeFileSync(file, movie);
  for (const shape of ["upright", "wide", "upright"]) {
    expect(await cli(`video moon-run ${shape} ${file}`))
      .toBe(`Added. Moon Run's ${shape} video is in. See it with: npx ruken game moon-run\n`);
  }
  expect(await db.prisma.gameClip.count()).toBe(2);
  // The pinned CLI predates pictures and the new questions. Complete them through the maker's screen endpoints.
  const png = Buffer.from("89504e470d0a1a0a0000000d494844520000028000000300", "hex");
  for (let n = 0; n < 3; n++) {
    const response = await dispatch(new Request(origin + "/api/make/moon-run/pictures", { method: "POST",
      headers: { origin, "content-type": "image/png", "content-length": String(png.length) }, body: new Uint8Array(png) }));
    expect(await response.json()).toMatchObject({ position: n });
  }
  for (const answer of [
    { question: "about", about: "A race through space." }, { question: "kind", kind: ["racing"] },
    { question: "facts", playerModes: ["alone"], playsOffline: true },
    { question: "whats-in", contentAnswers: { fighting: "none", scary: "none", language: "none", drugs: "none",
      nudity: "none", gambling: "none", jokes: "none", lootBoxes: "none" } },
    { question: "when", release: null },
  ]) {
    const response = await dispatch(new Request(origin + "/api/make/moon-run/answers", {
      method: "POST", headers: { origin }, body: JSON.stringify(answer),
    }));
    expect(await response.json()).toEqual({ slug });
  }
  expect(await cli("agree moon-run", "yes")).toBe(`Ruken maker agreement, version 4
1. It's still your game. You keep it, and you can take it off Ruken any time.
2. We check every game and every change before players see it.
3. You keep 70% of each sale of an extra. Card fees and tax come off first.
4. You get paid when members play. Half of every membership goes into a pool, shared by how long members play each game.
5. Players can't get refunds on extras, so they must work as you say.
6. We can take a game off if it breaks the rules. We always tell you why.
Thank you. You have agreed. Now send it: npx ruken send moon-run
`);
  expect(await cli("send moon-run")).toBe("Sent. Moon Run waits for review. See it with: npx ruken game moon-run\n");
  expect(await cli("game moon-run")).toBe(`Moon Run (moon-run)
Where it is: Waiting for review
One line: Run home
Who it is for: 3+
Files: preview-maker/sample-game, branch main
Other websites: example.org
Upright video: added
Wide video: added
Every question is answered.
It is waiting for review.
`);
  await db.prisma.staffAssignment.create({ data: { userId: await createUser(db.prisma), role: "curator" } });
  async function staff(body: object) {
    const response = await dispatch(new Request(origin + "/jobs/review", { method: "POST",
      headers: { authorization: "Bearer example" }, body: JSON.stringify({ game: slug, ...body }) }));
    expect(response.status, await response.clone().text()).toBe(200);
    return response.json();
  }
  const { seen } = await staff({ do: "look" });
  expect((await staff({ do: "accept", seen })).says).toContain("Moon Run gets in on Friday");
  const { goesOutOn } = await db.prisma.gameReview.findFirstOrThrow();
  const clock = new TestClock(new Date(+goesOutOn! + 86400000).toISOString());
  await databasePerRequest(() => db.prisma, () => {})({ event: {} as never, resolve: async () => {
    await createChecks(root, clock).sendOutDecisionDays();
    return new Response();
  } });
  expect((await state()).state).toBe("live");
  expect(await cli("video moon-run upright " + file))
    .toBe("Sent. Moon Run's new upright video waits for review. See it with: npx ruken game moon-run\n");
  expect((await state()).videos.upright.waitsForReview).toBe(true);
  expect(await cli("keep-old moon-run upright")).toBe("Kept the old one. Players of Moon Run still see what they saw.\n");
  expect((await state()).videos.upright.waitsForReview).toBe(false);
  expect(await cli("set moon-run line Race home")).toBe(saved);
  expect(await cli("update moon-run")).toBe("Sent. Moon Run's new version waits for review. See it with: npx ruken game moon-run\n");
  expect(await state()).toMatchObject({ words: "Live. Your update is waiting for review", oneLine: "Run home" });
  expect(await cli("player-count moon-run on")).toBe("Done. Moon Run shows its player count.\n");
  expect((await state()).playerCount).toBe(true);
  expect(await cli("player-count moon-run off")).toBe("Done. Moon Run no longer shows its player count.\n");
  expect((await state()).playerCount).toBe(false);
  const takeOff = "Moon Run is off Ruken. Put it back with: npx ruken put-back moon-run\n";
  expect(await cli("take-off moon-run", slug)).toBe(takeOff);
  expect(await cli("put-back moon-run")).toBe("Put back. Moon Run waits for review. See it with: npx ruken game moon-run\n");
  expect((await state()).state).toBe("live");
  expect(await cli("take-off moon-run", slug)).toBe(takeOff);
  expect(await cli("delete-files moon-run", slug)).toBe("Deleted the files Moon Run left behind.\n");
  // The encoder has published the facts in storage, but the database has not recorded them yet.
  const { id: gameId } = await db.prisma.game.findUniqueOrThrow({ where: { slug } });
  await db.prisma.gameClip.updateMany({ where: { gameId }, data: { encodedAt: null, ladder: [] } });
  expect(await cli("put-back moon-run")).toBe("Put back. Moon Run waits for review. See it with: npx ruken game moon-run\n");
  expect((await state()).state).toBe("waiting");
  expect(await db.prisma.gameClip.count({ where: { gameId, encodedAt: { not: null } } })).toBe(2);
  const again = await staff({ do: "look" });
  expect((await staff({ do: "accept", seen: again.seen })).says).toBe("Moon Run is live.");
  expect(await cli("take-off moon-run", slug)).toBe(takeOff);
  expect(await cli("throw-away moon-run", slug)).toBe("Moon Run is thrown away.\n");
  expect(await cli("games")).toBe('You have no games yet. Start one with: npx ruken new "<name>"\n');
}

async function computer(owner: string) {
  const key = "rk_" + Array.from(crypto.getRandomValues(new Uint8Array(52)), n => "abcdefghijklmnopqrstuvwxyz234567"[n % 32]).join("");
  await db.prisma.computerKey.create({ data: { userId: owner, name: "Laptop", keyHash: sha256(key) } });
  return "Bearer " + key;
}

const apiUrl = "http://localhost/api/v1/";
async function refusal(request: Request, status: number, problem: string) {
  const result = await dispatch(request);
  expect(result.status).toBe(status);
  expect(await result.json()).toEqual({ problem });
}

it("checks the key and ownership before parsing changes, then enforces one answer and bounded uploads", async () => {
  const games = apiUrl + "games";
  const owner = await createUser(db.prisma);
  const authorization = await computer(owner);
  const cookie = "session=ignored";
  for (const key of ["", "Bearer rk_" + "a".repeat(52)]) {
    await refusal(new Request(games, { headers: { authorization: key, cookie } }), 401, "Sign in again: npx ruken sign-in");
  }
  const created = await dispatch(new Request(games, { method: "POST", headers: { authorization }, body: '{"name":"Ice Cave"}' }));
  expect(created.status).toBe(201);
  const empty = { added: false, bytes: null, waitsForReview: false };
  expect(await created.json()).toMatchObject({
    game: "ice-cave", name: "Ice Cave", words: "Not sent yet", state: "draft", reason: null, oneLine: null,
    ageRating: null, rating: null, heldRating: null, contentMarks: [], heldAgeRating: null, heldContentMarks: [],
    playerCount: expect.any(Boolean), files: { repo: null, branch: null, folder: "" }, websites: [], pullProblem: null,
    videos: { upright: empty, wide: empty }, waitsForReview: false, next: "line", toFix: [],
  });
  const url = games + "/ice-cave";
  for (const slug of ["ice-cave%00", "%00", "ice--cave", "ICE", "a".repeat(41)]) {
    for (const method of ["GET", "PATCH"]) {
      await refusal(new Request(games + "/" + slug, { method, headers: { authorization } }), 404, "We can't find that game.");
    }
  }
  const other = await computer(await createUser(db.prisma));
  for (const method of ["GET", "PATCH", "DELETE"]) {
    await refusal(new Request(url, { method, headers: { authorization: other } }), 404, "We can't find that game.");
  }
  await refusal(new Request(url, { method: "PATCH", headers: { authorization },
    body: '{"oneLine":"Cold","name":"New Cave"}' }), 400, "Change one thing at a time.");
  expect((await db.prisma.game.findUniqueOrThrow({ where: { slug: "ice-cave" } })).oneLine).toBeNull();
  for (const [length, status, message] of [
    ["no", 411, "Send the video again."], ["-1", 411, "Send the video again."],
    [null, 411, "Send the video again."], ["30000001", 413, "A video can be up to 30 MB."],
  ] as const) {
    const request = new Request(url + "/videos/wide", { method: "PUT", headers: { authorization }, body: "unread" });
    if (length) request.headers.set("content-length", length);
    else request.headers.delete("content-length");
    await refusal(request, status, message);
    expect(request.bodyUsed).toBe(false);
  }
  await refusal(new Request(apiUrl + "github/repos/other/game/branches", { headers: { authorization } }),
    404, "We can't find that repository.");
});

it("shares both limits across a maker's keys, including rejected uploads, independently of other makers", async () => {
  const maker = await createUser(db.prisma);
  const keys = [await computer(maker), await computer(maker)];
  const headers = (n: number) => ({ authorization: keys[n % 2]! });
  const url = apiUrl + "games";
  const created = await dispatch(new Request(url, { method: "POST", headers: headers(0), body: '{"name":"Tiny Star"}' }));
  expect(created.status).toBe(201);
  const upload = (n: number) => new Request(url + "/tiny-star/videos/wide", { method: "PUT",
    headers: { ...headers(n), "content-type": "video/mp4", "content-length": "1" }, body: "x" });
  for (let n = 1; n <= 30; n++) expect((await dispatch(upload(n))).status).toBe(400);
  const blocked = upload(31);
  const wait = "Wait a minute and try again.";
  await refusal(blocked, 429, wait);
  expect(blocked.bodyUsed).toBe(false);
  for (let n = 33; n <= 120; n++) {
    expect((await dispatch(new Request(apiUrl + "agreement", { headers: headers(n) }))).status).toBe(200);
  }
  await refusal(new Request(url, { headers: headers(121) }), 429, wait);
  await refusal(new Request(apiUrl + "github", { headers: headers(122) }), 429, wait);
  const another = await computer(await createUser(db.prisma));
  expect((await dispatch(new Request(url, { headers: { authorization: another } }))).status).toBe(200);
}, 60000);

it("bounds streamed JSON by actual bytes even without a trustworthy content length", async () => {
  const authorization = await computer(await createUser(db.prisma));
  const body = new TextEncoder().encode(JSON.stringify({ name: "Snow Ball", padding: "é".repeat(10_000) }));
  for (const length of [null, "10", "-1"]) {
    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(body.subarray(0, 10_000));
        controller.enqueue(body.subarray(10_000));
        controller.close();
      },
    });
    const request = new Request(apiUrl + "games", { method: "POST", headers: { authorization }, body: stream });
    if (length) request.headers.set("content-length", length);
    else request.headers.delete("content-length");
    await refusal(request, 400, "Say the game's name.");
    if (length === "-1") expect(request.bodyUsed).toBe(false);
  }
});

it("deletes only committed pulls after clearing the game, preserving files on database failure", async () => {
  const makerUserId = await createUser(db.prisma);
  const authorization = await computer(makerUserId);
  const { id: gameId, publicId } = await db.prisma.game.create({ data: {
    makerUserId, name: "Lost City", slug: "lost-city", publicId: "lostcityxx", state: "taken_off",
    oneLine: "Find the gate.", playsOn: "computer_only", repoFullName: "maker/city", ageRating: "age_3",
  } });
  const prefix = `files/${publicId}/`;
  const ids = ["old", "live", "pending"];
  for (const id of ids) {
    await db.prisma.gamePull.create({ data: { id, gameId, commitSha: "a".repeat(40), fileCount: 1,
      totalBytes: 1, pulledAt: new Date(), connectHosts: [] } });
    await root.files.put(prefix + id + "/index.html", new Uint8Array([1]));
  }
  const where = { id: gameId };
  const before = await db.prisma.game.update({ where, data: { livePullId: "live", pendingPullId: "pending" } });
  const remove = () => dispatch(new Request(apiUrl + "games/lost-city/files", { method: "DELETE", headers: { authorization } }));
  await db.prisma.$executeRaw`ALTER TABLE "Game" ADD CONSTRAINT keep_live CHECK (slug <> 'lost-city' OR "livePullId" IS NOT NULL)`;
  try {
    expect((await remove()).status).toBe(500);
    expect(await db.prisma.game.findUniqueOrThrow({ where })).toEqual(before);
    expect(await root.files.list(prefix)).toHaveLength(ids.length);
  } finally {
    await db.prisma.$executeRaw`ALTER TABLE "Game" DROP CONSTRAINT keep_live`;
  }

  const deleteAll = root.files.deleteAll.bind(root.files);
  const next = prefix + "next/index.html";
  const cleanup = spyOn(root.files, "deleteAll").mockImplementation(async folder => {
    expect(await db.prisma.game.findUniqueOrThrow({ where })).toMatchObject({
      livePullId: null, pendingPullId: null, changedAt: expect.any(Date), pullProblem: "Add your game's files first.",
    });
    await root.files.put(next, new Uint8Array([2]));
    return deleteAll(folder);
  });
  try {
    expect((await remove()).status).toBe(200);
    expect(await root.files.list(prefix)).toEqual([next]);
  } finally {
    cleanup.mockRestore();
  }
});
