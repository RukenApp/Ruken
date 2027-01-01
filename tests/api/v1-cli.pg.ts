import { zipOf } from "../support/zip.ts";
import { beforeAll, afterAll, it, expect, spyOn } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { startTestDatabase, type TestDatabase } from "../features/accounts/database.ts";
import { databasePerRequest } from "../../src/lib/server/db.ts";
import { accountsOf, COMPUTER_WORDS, standing } from "../../src/features/accounts/accounts.ts";
import { sha256 } from "../../src/features/accounts/computer-keys.ts";
import { POST as start } from "../../src/routes/api/v1/sign-in/start/+server.ts";
import { POST as finish } from "../../src/routes/api/v1/sign-in/finish/+server.ts";
import { GET as me } from "../../src/routes/api/v1/me/+server.ts";
import { DELETE as signOut } from "../../src/routes/api/v1/me/key/+server.ts";

import { createUser } from "../features/accounts/create-user.ts";
import { pressBy } from "../support/press.ts";
import { sendGame } from "../support/send-game.ts";
import * as githubAdapter from "../../src/features/gamefiles/github.ts";
import { fakeGitHub } from "../../src/features/gamefiles/fake-github.ts";
import { COVERED_SINCE } from "../../src/features/kit/kit.ts";
import { MemoryFileStore } from "../support/memory-file-store.ts";
import { TestClock } from "../support/test-clock.ts";
import { createFakeLinkChecker } from "../../src/lib/server/link-check.ts";
import { createOffTranslator } from "../../src/lib/server/translator.ts";
import { createOffLooker } from "../../src/lib/server/looker.ts";
import { createFakePictureChecker } from "../../src/lib/server/picture-check.ts";
import { holdingPictures } from "../support/holding-pictures.ts";
import { chunk, PLACE, pngFile } from "../support/picture-files.ts";
import { finishGitHub, startGitHub } from "../../src/features/gamefiles/gamefiles.ts";
import { checksRepository, createChecks, type ListingCall } from "../../src/features/checks/checks.ts";
import { systemClock } from "../../src/lib/clock.ts";
import { CONTENT, undoTakeDown } from "../../src/features/games/games.ts";
import { POST as review } from "../../src/routes/jobs/review/+server.ts";
import * as games from "../../src/routes/api/v1/games/+server.ts";
import * as game from "../../src/routes/api/v1/games/[game]/+server.ts";
import * as files from "../../src/routes/api/v1/games/[game]/files/+server.ts";
import { PUT as video } from "../../src/routes/api/v1/games/[game]/videos/[shape]/+server.ts";
import { DELETE as keep } from "../../src/routes/api/v1/games/[game]/waiting/[part]/+server.ts";
import { POST as send } from "../../src/routes/api/v1/games/[game]/send/+server.ts";
import { POST as update } from "../../src/routes/api/v1/games/[game]/new-version/+server.ts";
import { POST as off } from "../../src/routes/api/v1/games/[game]/take-off/+server.ts";
import { POST as back } from "../../src/routes/api/v1/games/[game]/put-back/+server.ts";
import { POST as appeal } from "../../src/routes/api/v1/games/[game]/appeal/+server.ts";
import * as agreement from "../../src/routes/api/v1/agreement/+server.ts";
import { GET as github } from "../../src/routes/api/v1/github/+server.ts";
import { GET as repos } from "../../src/routes/api/v1/github/repos/+server.ts";
import { GET as branches } from "../../src/routes/api/v1/github/repos/[owner]/[repo]/branches/+server.ts";

import * as clips from "../../src/routes/api/v1/games/[game]/clips/[shape]/+server.ts";
import * as clip from "../../src/routes/api/v1/games/[game]/clips/[shape]/[n]/+server.ts";
import * as pictures from "../../src/routes/api/v1/games/[game]/pictures/+server.ts";
import * as picture from "../../src/routes/api/v1/games/[game]/pictures/[n]/+server.ts";
import * as posts from "../../src/routes/api/v1/games/[game]/updates/+server.ts";
import * as post from "../../src/routes/api/v1/games/[game]/updates/[id]/+server.ts";
import * as look from "../../src/routes/api/v1/games/[game]/look/+server.ts";
import * as banner from "../../src/routes/api/v1/games/[game]/look/banner/+server.ts";
import * as numbers from "../../src/routes/api/v1/games/[game]/numbers/+server.ts";
import * as testers from "../../src/routes/api/v1/games/[game]/playtesters/+server.ts";
import * as invite from "../../src/routes/api/v1/games/[game]/playtesters/link/+server.ts";
import * as tryLink from "../../src/routes/api/v1/games/[game]/try/+server.ts";
import * as tester from "../../src/routes/api/v1/games/[game]/playtesters/[handle]/+server.ts";
import * as page from "../../src/routes/api/v1/page/+server.ts";
import * as colours from "../../src/routes/api/v1/page/colours/+server.ts";
import * as pageBanner from "../../src/routes/api/v1/page/banner/+server.ts";
import * as photo from "../../src/routes/api/v1/page/photo/+server.ts";
import * as links from "../../src/routes/api/v1/page/links/+server.ts";
import * as link from "../../src/routes/api/v1/page/links/[id]/+server.ts";

import { GET as reviews } from "../../src/routes/api/v1/games/[game]/reviews/+server.ts";
import { PUT as answerReview } from "../../src/routes/api/v1/games/[game]/reviews/[review]/answer/+server.ts";
import { PUT as reportReview } from "../../src/routes/api/v1/games/[game]/reviews/[review]/report/+server.ts";
import { GET as talks } from "../../src/routes/api/v1/games/[game]/talks/+server.ts";
import { POST as startTalk } from "../../src/routes/api/v1/games/[game]/talks/+server.ts";
import { PUT as pinTalk } from "../../src/routes/api/v1/games/[game]/talks/[talk]/pin/+server.ts";
import { PUT as closeTalk } from "../../src/routes/api/v1/games/[game]/talks/[talk]/closed/+server.ts";
import { PUT as reportTalk } from "../../src/routes/api/v1/games/[game]/talks/[talk]/report/+server.ts";

import * as extras from "../../src/routes/api/v1/games/[game]/extras/+server.ts";
import * as extra from "../../src/routes/api/v1/games/[game]/extras/[code]/+server.ts";
import { PUT as extraPicture } from "../../src/routes/api/v1/games/[game]/extras/[code]/picture/+server.ts";
import { POST as extraState } from "../../src/routes/api/v1/games/[game]/extras/[code]/state/+server.ts";
import * as achievements from "../../src/routes/api/v1/games/[game]/achievements/+server.ts";
import * as achievement from "../../src/routes/api/v1/games/[game]/achievements/[code]/+server.ts";
import * as signals from "../../src/routes/api/v1/games/[game]/signals/+server.ts";
import { DELETE as stopSignal } from "../../src/routes/api/v1/games/[game]/signals/[kind]/[code]/+server.ts";
import * as languages from "../../src/routes/api/v1/games/[game]/languages/+server.ts";
import * as language from "../../src/routes/api/v1/games/[game]/languages/[language=language]/+server.ts";
import { POST as languageAction } from "../../src/routes/api/v1/games/[game]/languages/[language=language]/[action]/+server.ts";
import { POST as achievementState } from "../../src/routes/api/v1/games/[game]/achievements/[code]/state/+server.ts";

import { POST as startZip } from "../../src/routes/api/v1/games/[game]/zip/+server.ts";
import * as zipUpload from "../../src/routes/api/v1/games/[game]/zip/[upload]/+server.ts";
import { PUT as zipPart } from "../../src/routes/api/v1/games/[game]/zip/[upload]/[piece=piece]/+server.ts";
import * as versions from "../../src/routes/api/v1/games/[game]/versions/+server.ts";
import * as picks from "../../src/routes/api/v1/games/[game]/picks/+server.ts";
import * as pick from "../../src/routes/api/v1/games/[game]/picks/[pick]/+server.ts";
import { POST as sendPick } from "../../src/routes/api/v1/games/[game]/picks/[pick]/send/+server.ts";
import { MAKER_AGREEMENT_VERSION } from "../../src/features/games/agreement.ts";

/**
 * The tool under test. Makers keep the version they installed, so before a change to what /api/v1 answers, run this file with the newest one on npm
 * too: `npm pack @ruken/cli`, unpack it, and name its bin.js in RUKEN_BIN.
 */
const BIN = Bun.env.RUKEN_BIN ?? "packages/ruken/bin.js";
/** 0.2.0 can't ask whose game it is and sends its maker to ruken.io/make, so there the answer is given beside the tool. */
const answeredOnSite = async () => {
  if (Bun.env.RUKEN_BIN) await db.prisma.game.updateMany({ where: { mineAt: null }, data: { mineAt: new Date() } });
};

const tasks: (() => Promise<void>)[] = [];
let db: TestDatabase;
let userId: string;
const root = {
  opensAt: null,
  auth: { production: false, secret: "test-secret", baseURL: "http://localhost" },
  files: new MemoryFileStore(),
  jobs: { secret: "example" },
  pictures: createFakePictureChecker(),
  links: createFakeLinkChecker(),
  looker: createOffLooker(),
  translator: createOffTranslator(),
  play: {
    siteOrigin: "https://example.test",
    gameAddressPattern: "https://{name}.games.test",
    pathHost: "",
    passSecret: "example",
  },
  runInBackground: (task: () => Promise<void>) => tasks.push(task),
  placeOf: () => ({ city: null, country: null }),
} as unknown as App.Locals["root"];
const routes = Object.entries({
  "POST /api/v1/sign-in/start": start,
  "POST /api/v1/sign-in/finish": finish,
  "GET /api/v1/games": games.GET,
  "POST /api/v1/games": games.POST,
  "GET /api/v1/games/:game": game.GET,
  "PATCH /api/v1/games/:game": game.PATCH,
  "DELETE /api/v1/games/:game": game.DELETE,
  "PATCH /api/v1/games/:game/files": files.PATCH,
  "DELETE /api/v1/games/:game/files": files.DELETE,
  "POST /api/v1/games/:game/zip": startZip,
  "PUT /api/v1/games/:game/zip/:upload/:piece": zipPart,
  "POST /api/v1/games/:game/zip/:upload": zipUpload.POST,
  "DELETE /api/v1/games/:game/zip/:upload": zipUpload.DELETE,
  "GET /api/v1/games/:game/versions": versions.GET,
  "POST /api/v1/games/:game/versions": versions.POST,
  "GET /api/v1/games/:game/picks": picks.GET,
  "POST /api/v1/games/:game/picks": picks.POST,
  "PATCH /api/v1/games/:game/picks/:pick": pick.PATCH,
  "DELETE /api/v1/games/:game/picks/:pick": pick.DELETE,
  "POST /api/v1/games/:game/picks/:pick/send": sendPick,
  "PUT /api/v1/games/:game/videos/:shape": video,
  "DELETE /api/v1/games/:game/waiting/:part": keep,
  "POST /api/v1/games/:game/send": send,
  "POST /api/v1/games/:game/new-version": update,
  "POST /api/v1/games/:game/take-off": off,
  "POST /api/v1/games/:game/put-back": back,
  "POST /api/v1/games/:game/appeal": appeal,
  "GET /api/v1/agreement": agreement.GET,
  "POST /api/v1/agreement": agreement.POST,
  "GET /api/v1/github": github,
  "GET /api/v1/github/repos": repos,
  "GET /api/v1/github/repos/:owner/:repo/branches": branches,
  "GET /api/v1/games/:game/clips/:shape": clips.GET,
  "POST /api/v1/games/:game/clips/:shape": clips.POST,
  "DELETE /api/v1/games/:game/clips/:shape/:n": clip.DELETE,
  "GET /api/v1/games/:game/pictures": pictures.GET,
  "POST /api/v1/games/:game/pictures": pictures.POST,
  "DELETE /api/v1/games/:game/pictures/:n": picture.DELETE,
  "GET /api/v1/games/:game/updates": posts.GET,
  "POST /api/v1/games/:game/updates": posts.POST,
  "PATCH /api/v1/games/:game/updates/:id": post.PATCH,
  "DELETE /api/v1/games/:game/updates/:id": post.DELETE,
  "GET /api/v1/games/:game/look": look.GET,
  "PATCH /api/v1/games/:game/look": look.PATCH,
  "PUT /api/v1/games/:game/look/banner": banner.PUT,
  "DELETE /api/v1/games/:game/look/banner": banner.DELETE,
  "GET /api/v1/games/:game/numbers": numbers.GET,
  "POST /api/v1/games/:game/try": tryLink.POST,
  "GET /api/v1/games/:game/playtesters": testers.GET,
  "PATCH /api/v1/games/:game/playtesters": testers.PATCH,
  "POST /api/v1/games/:game/playtesters/link": invite.POST,
  "POST /api/v1/games/:game/playtesters/:handle": tester.POST,
  "DELETE /api/v1/games/:game/playtesters/:handle": tester.DELETE,
  "GET /api/v1/page": page.GET,
  "PUT /api/v1/page": page.PUT,
  "PATCH /api/v1/page": page.PATCH,
  "DELETE /api/v1/page": page.DELETE,
  "GET /api/v1/page/colours": colours.GET,
  "PUT /api/v1/page/banner": pageBanner.PUT,
  "DELETE /api/v1/page/banner": pageBanner.DELETE,
  "PUT /api/v1/page/photo": photo.PUT,
  "DELETE /api/v1/page/photo": photo.DELETE,
  "GET /api/v1/page/links": links.GET,
  "POST /api/v1/page/links": links.POST,
  "PATCH /api/v1/page/links/:id": link.PATCH,
  "DELETE /api/v1/page/links/:id": link.DELETE,
  "GET /api/v1/games/:game/reviews": reviews,
  "PUT /api/v1/games/:game/reviews/:review/answer": answerReview,
  "PUT /api/v1/games/:game/reviews/:review/report": reportReview,
  "GET /api/v1/games/:game/talks": talks,
  "POST /api/v1/games/:game/talks": startTalk,
  "PUT /api/v1/games/:game/talks/:talk/pin": pinTalk,
  "PUT /api/v1/games/:game/talks/:talk/closed": closeTalk,
  "PUT /api/v1/games/:game/talks/:talk/report": reportTalk,
  "GET /api/v1/games/:game/extras": extras.GET,
  "POST /api/v1/games/:game/extras": extras.POST,
  "PATCH /api/v1/games/:game/extras/:code": extra.PATCH,
  "DELETE /api/v1/games/:game/extras/:code": extra.DELETE,
  "PUT /api/v1/games/:game/extras/:code/picture": extraPicture,
  "POST /api/v1/games/:game/extras/:code/state": extraState,
  "GET /api/v1/games/:game/achievements": achievements.GET,
  "POST /api/v1/games/:game/achievements": achievements.POST,
  "PATCH /api/v1/games/:game/achievements/:code": achievement.PATCH,
  "DELETE /api/v1/games/:game/achievements/:code": achievement.DELETE,
  "POST /api/v1/games/:game/achievements/:code/state": achievementState,
  "GET /api/v1/games/:game/languages": languages.GET,
  "POST /api/v1/games/:game/languages": languages.POST,
  "PATCH /api/v1/games/:game/languages/:language": language.PATCH,
  "DELETE /api/v1/games/:game/languages/:language": language.DELETE,
  "POST /api/v1/games/:game/languages/:language/:action": languageAction,
  "GET /api/v1/games/:game/signals": signals.GET,
  "POST /api/v1/games/:game/signals": signals.POST,
  "DELETE /api/v1/games/:game/signals/:kind/:code": stopSignal,
  "POST /jobs/review": review,
  "GET /api/v1/games/:game/files": files.GET,
  "GET /api/v1/me": me,
  "DELETE /api/v1/me/key": signOut,
}).map(([route, handler]) => {
  const [method, pathname] = route.split(" ");
  return { method, pattern: new URLPattern({ pathname }), handler };
});

beforeAll(async () => {
  db = await startTestDatabase();
  const user = await db.prisma.user.create({
    data: {
      name: "Player",
      phoneNumber: "+13125550112",
      email: "player@test.ruken.invalid",
      makerPage: { create: { name: "Player", handle: "player.one", listed: false } },
    },
  });
  userId = user.id;
});
afterAll(async () => {
  await db?.stop();
});

async function dispatch(request: Request) {
  const url = new URL(request.url);
  const route = routes.find(r => r.method === request.method && r.pattern.test(request.url));
  if (!route) return new Response(null, { status: 404 });
  const { handler } = route;
  const params = route.pattern.exec(request.url)!.pathname.groups;
  for (const [key, value] of Object.entries(params)) if (value) params[key] = decodeURIComponent(value);
  const viewer = null;
  const event = { request, url, params, locals: { root, viewer }, getClientAddress: () => "127.0.0.1" } as never;
  return databasePerRequest(
    () => db.prisma,
    () => {},
  )({
    event,
    resolve: async () => {
      const response = await handler(event);
      if (url.pathname.startsWith("/api/v1/")) expect(response.headers.get("cache-control")).toBe("no-store");
      for (const task of tasks.splice(0)) await task();
      return response;
    },
  });
}

function jsonRequest(url: string, method: string, data: object, authorization = "") {
  const body = JSON.stringify(data);
  return new Request(url, {
    method,
    body,
    headers: { authorization, "content-type": "application/json", "content-length": String(Buffer.byteLength(body)) },
  });
}

it("runs the CLI from sign-in through review, live changes, removal and sign-out", async () => {
  const dir = mkdtempSync(join(tmpdir(), "ruken-cli-"));
  const file = join(dir, "key");
  const service = accountsOf(root, db.prisma);
  const server = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch: dispatch });
  const origin = "http://localhost:" + server.port;
  async function cli(command: string, input = "", exit = 0) {
    const child = Bun.spawn(["node", BIN, ...command.split(" ")], {
      env: {
        PATH: process.env.PATH,
        RUKEN_URL: origin,
        RUKEN_NO_BROWSER: "1",
        RUKEN_KEY_FILE: file,
        RUKEN_POLL_MS: "100",
      },
      stdin: new TextEncoder().encode(input + "\n"),
      stdout: "pipe",
      stderr: "pipe",
      timeout: 12000,
    });
    let out = "";
    let approved = false;
    try {
      for await (const chunk of child.stdout) {
        out += new TextDecoder().decode(chunk);
        if (command === "github connect" && !approved && out.includes("/make/github")) {
          await databasePerRequest(
            () => db.prisma,
            () => {},
          )({
            event: {} as never,
            resolve: async () => {
              const link = await startGitHub(root, userId, new URLSearchParams());
              expect(await finishGitHub(root, [userId], new URL(link, origin).searchParams)).toBe("/make");
              return new Response();
            },
          });
          approved = true;
        }
        const code = /[A-Z]{4}-[A-Z]{4}/.exec(out)?.[0];
        if (code && !approved) {
          expect((await service.lookAtSignIn(code, "127.0.0.1")).found).toBe(true);
          expect(await service.answerSignIn({ code, userId, yes: true })).toBe("yes");
          approved = true;
        }
      }
      const wrong = await new Response(child.stderr).text();
      expect(await child.exited, command + " " + wrong).toBe(exit);
      return exit ? wrong : out;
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
    const response = await dispatch(
      new Request(origin + "/api/v1/me", { headers: { authorization: "Bearer " + key } }),
    );
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ problem: COMPUTER_WORDS.signInAgain });
  } finally {
    await server.stop(true);
    rmSync(dir, { recursive: true, force: true });
  }
}, 60000);

it("says a new picture is being checked, and answers the page's old fields as before", async () => {
  const owner = await createUser(db.prisma);
  await db.prisma.makerPage.create({ data: { userId: owner, handle: "held-maker", name: "Held Maker" } });
  const authorization = await computer(owner);
  const dir = mkdtempSync(join(tmpdir(), "ruken-held-"));
  const picture = join(dir, "moon.png");
  writeFileSync(picture, pngFile({ width: 1280, height: 768, before: [chunk("tEXt", PLACE)] }));
  writeFileSync(join(dir, "key"), authorization.slice("Bearer ".length));
  const server = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch: dispatch });
  const origin = "http://localhost:" + server.port;
  async function cli(...command: string[]) {
    const child = Bun.spawn(["node", BIN, ...command], {
      env: { PATH: process.env.PATH, RUKEN_URL: origin, RUKEN_KEY_FILE: join(dir, "key") },
      stdout: "pipe",
      stderr: "pipe",
      timeout: 12000,
    });
    const out = await new Response(child.stdout).text();
    expect(await child.exited, command + " " + (await new Response(child.stderr).text())).toBe(0);
    return out;
  }
  const read = async () => (await dispatch(new Request(apiUrl + "page", { headers: { authorization } }))).json();
  try {
    expect(await cli("page", "photo", picture)).toContain("Photo: added");
    expect(await picturesWith("photos/", PLACE)).toEqual([]);
    const before = await read();
    expect(before).toMatchObject({
      photo: expect.stringMatching(/^\/media\/photos\//),
      photoCheck: "none",
      banner: null,
      bannerCheck: "none",
    });
    root.pictures = holdingPictures;
    expect(await cli("page", "photo", picture)).toContain("Photo: being checked");
    expect(await cli("page", "banner", picture)).toContain("Banner: being checked");
    expect(await picturesWith("pages/banners/", PLACE)).toEqual([]);
    expect(await cli("page")).toContain("Photo: being checked");
    expect(await read()).toEqual({ ...before, photoCheck: "held", bannerCheck: "held" });
    await db.prisma.mediaCheck.updateMany({
      where: { ownerId: owner, state: "held" },
      data: { state: "refused", why: "other", decidedById: "checker" },
    });
    expect(await read()).toEqual({ ...before, photoCheck: "refused", bannerCheck: "refused" });
    expect(await cli("page")).toContain("Photo: added");
    const added = await cli("links", "add", "Shop", "https://bit.ly/fern");
    expect(added).toEndWith(" · Shop · https://bit.ly/fern · link · being checked\n");
    expect((await read()).links).toEqual([
      {
        id: added.split(" ")[0],
        title: "Shop",
        url: "https://bit.ly/fern",
        kind: "link",
        hidden: false,
        check: "held",
      },
    ]);
    expect(await cli("links", "add", "Home", "https://example.org")).toEndWith(
      " · Home · https://example.org/ · link\n",
    );
    expect((await read()).links[1]).toMatchObject({ title: "Home", check: "none" });
  } finally {
    root.pictures = createFakePictureChecker();
    await server.stop(true);
    rmSync(dir, { recursive: true, force: true });
  }
}, 60000);

it("pins start, pending, slow, declined, incorrect and expired answers", async () => {
  const service = accountsOf(root, db.prisma);
  const post = (path: string, body: unknown) =>
    dispatch(jsonRequest("http://localhost/api/v1/sign-in/" + path, "POST", body as object));
  for (const scenario of ["waiting", "no", "wrong", "expired"]) {
    const started = await post("start", {});
    expect(started.status).toBe(200);
    const input = await started.json();
    expect(input.link).toBe("http://localhost/me/link");
    expect(input.secondsLeft).toBeGreaterThan(598);
    expect(input.wait).toBe(COMPUTER_WORDS.slowDown);
    if (scenario === "no") await service.answerSignIn({ code: input.code, userId, yes: false });
    if (scenario === "wrong") input.deviceSecret = "incorrect";
    if (scenario === "expired")
      await db.prisma.computerSignIn.update({ where: { code: input.code }, data: { expiresAt: new Date(0) } });
    const result = await post("finish", input);
    if (scenario === "waiting") {
      expect(result.status).toBe(202);
      expect(await result.json()).toEqual({ waiting: true });
      const again = await post("finish", input);
      expect(again.status).toBe(429);
      expect(await again.json()).toEqual({ problem: COMPUTER_WORDS.slowDown });
    } else {
      expect(result.status).toBe(scenario === "no" ? 403 : 404);
      expect(await result.json()).toEqual({
        problem:
          scenario === "no"
            ? COMPUTER_WORDS.pressedNo
            : scenario === "expired"
              ? COMPUTER_WORDS.codeRanOut
              : COMPUTER_WORDS.wrongCode,
      });
    }
  }
});

const fields = {
  about: "A race through space.",
  kind: "racing",
  plays: "touch",
  players: "alone",
  servers: "none",
  languages: "en",
  offline: "yes",
  alsoTrue: "one_hand",
  madeWith: "godot",
  release: "now",
};
const content = {
  fighting: "none",
  scary: "none",
  language: "none",
  drugs: "none",
  nudity: "none",
  gambling: "none",
  jokes: "none",
  lootBoxes: "none",
};
const png = pngFile({ width: 1280, height: 768 });
/** The stored pictures that still hold these words, of at least one that is stored. */
async function picturesWith(folder: string, words: string) {
  const { files } = root,
    keys = await files.list(folder),
    found: string[] = [];
  expect(keys, folder).not.toEqual([]);
  for (const key of keys)
    if (Buffer.from(await new Response((await files.get(key))!.body).arrayBuffer()).includes(words)) found.push(key);
  return found;
}

async function makerJourney(
  cli: (command: string, input?: string, exit?: number) => Promise<string>,
  origin: string,
  key: string,
  dir: string,
) {
  const slug = "moon-run";
  const saved = "Saved. See Moon Run with: npx @ruken/cli game moon-run\n";
  const state = async () => {
    const response = await dispatch(
      new Request(origin + "/api/v1/games/" + slug, { headers: { authorization: "Bearer " + key } }),
    );
    expect(response.status).toBe(200);
    return response.json();
  };
  expect(await cli("new Moon Run")).toBe(
    'Started Moon Run. Its address is moon-run. Next: npx @ruken/cli set moon-run line "<what it is, in one line>"\n',
  );
  expect(await cli("games")).toBe("Moon Run (moon-run): Not finished. Go on from question 2.\n");
  expect(await cli("set moon-run line Run home")).toBe(saved);
  expect(await cli("set moon-run websites example.org")).toBe(saved);
  expect(await cli("set moon-run age 18 --marks gore")).toBe(saved);
  expect(await cli("set moon-run marks none")).toBe(saved);
  expect(await cli("set moon-run age 3")).toBe(saved);
  expect(await cli("github")).toBe("GitHub is not connected yet. Connect it with: npx @ruken/cli github connect\n");
  expect(await cli("github connect")).toBe(`Open ${origin}/make/github and follow GitHub's steps. I'll wait here.
Connected. Ruken can see 3 game folders on GitHub. See them with: npx @ruken/cli repos
`);
  expect(await cli("repos")).toBe(`preview-maker/sample-game (main branch: main)
preview-maker/star-quest (main branch: main)
preview-maker/unfinished (main branch: main)
`);
  expect(await cli("branches preview-maker/sample-game")).toBe("Branches of preview-maker/sample-game:\nmain\n");
  expect(await cli("files moon-run preview-maker/sample-game")).toBe(saved);
  expect((await state()).files).toEqual({ repo: "preview-maker/sample-game", zip: null, branch: null, folder: "" });
  // The files can come from this computer instead, and GitHub takes their place again.
  const zip = join(dir, "moon.zip");
  writeFileSync(zip, await zipOf([{ path: "moon/index.html", content: "<h1>Moon</h1>", deflate: true }]));
  expect(await cli("files moon-run " + zip)).toBe("Sent. It starts. See Moon Run with: npx @ruken/cli game moon-run\n");
  expect((await state()).files).toEqual({ repo: null, zip: "moon.zip", branch: null, folder: "" });
  expect(await cli("game moon-run")).toContain("Files: moon.zip\n");
  expect(await cli("files list moon-run")).toBe("index.html (13 bytes)\n1 files, 13 bytes. Unlisted websites: none.\n");
  expect(await cli("versions moon-run")).toBe("You haven't sent a version yet.\n");
  expect(await cli("files moon-run preview-maker/sample-game")).toBe(saved);
  const defaultBranch = await dispatch(
    jsonRequest(
      origin + "/api/v1/games/moon-run/files",
      "PATCH",
      { repo: "preview-maker/sample-game" },
      "Bearer " + key,
    ),
  );
  expect(defaultBranch.status).toBe(200);
  expect((await defaultBranch.json()).files.branch).toBeNull();
  const selection = await dispatch(
    jsonRequest(
      origin + "/api/v1/games/moon-run/files",
      "PATCH",
      { repo: "preview-maker/sample-game", branch: "main" },
      "Bearer " + key,
    ),
  );
  expect(selection.status).toBe(200);
  const movie = readFileSync("src/stories/clips/tall.mp4");
  movie.writeUInt32BE(15000, movie.indexOf("mvhd") + 20);
  const file = join(dir, "run.mp4");
  writeFileSync(file, movie);
  for (const shape of ["upright", "wide", "upright"]) {
    expect(await cli(`video moon-run ${shape} ${file}`)).toBe(
      `Added. Moon Run's ${shape} video is in. See it with: npx @ruken/cli game moon-run\n`,
    );
  }
  expect(await db.prisma.gameClip.count()).toBe(2);
  expect(await cli("clips add moon-run upright " + file)).toContain("position 1");
  expect(await cli("clips moon-run upright")).toContain("bytes");
  expect(await cli("clips remove moon-run upright 1")).toBe("Removed.\n");
  const picture = join(dir, "moon.png");
  writeFileSync(picture, png);
  for (let n = 0; n < 4; n++) expect(await cli("pictures add moon-run " + picture)).toContain("position " + n);
  expect(await cli("pictures remove moon-run 3")).toBe("Removed.\n");
  expect(await cli("pictures moon-run")).toContain("bytes");
  expect(await cli("files list moon-run")).toContain("index.html");
  for (const [field, value] of Object.entries(fields)) {
    expect(await cli("set moon-run " + field + " " + value)).toBe(saved);
  }
  expect(await cli("set moon-run content " + JSON.stringify(content) + " --note Peaceful")).toBe(
    saved + "Who it is for: 3+\n",
  );
  expect(await state()).toMatchObject({
    note: "Peaceful",
    content,
    players: ["alone"],
    offline: true,
    plays: ["gamepad", "touch"],
    madeWith: "godot",
    kind: ["racing"],
    releaseAnswered: true,
  });
  const postsUrl = origin + "/api/v1/games/moon-run/updates";
  const savePost = (tellFollowers: unknown, id?: string) =>
    dispatch(
      jsonRequest(
        postsUrl + (id ? "/" + id : ""),
        id ? "PATCH" : "POST",
        { title: "News", body: "Welcome", tellFollowers },
        "Bearer " + key,
      ),
    );
  expect((await savePost("false")).status).toBe(400);
  const added = await (await savePost(true)).json();
  expect(added.tellFollowers).toBe(true);
  const listed = await dispatch(new Request(postsUrl, { headers: { authorization: "Bearer " + key } }));
  expect((await listed.json()).updates).toContainEqual(added);
  expect((await savePost(0, added.id)).status).toBe(400);
  expect(await (await savePost(false, added.id)).json()).toMatchObject({ tellFollowers: false });
  expect(await cli("post delete moon-run " + added.id)).toContain("Removed");
  const postId = (await cli("post moon-run News Welcome")).split(" ")[2]!.split(".")[0];
  expect(await cli("post change moon-run " + postId + " News Updated")).toContain("Saved post");
  expect(await cli("post moon-run")).toContain("Updated");
  expect(await cli("post delete moon-run " + postId)).toContain("Removed");
  expect((await cli("agree moon-run", "yes")).replace(/ +$/gm, "")).toBe(`Ruken maker agreement, version 5
1. It's still your game. You keep it, and you can take it off Ruken any time.
2. You let Ruken keep your game, run it for players, and show its name, pictures and clips on Ruken and in posts about Ruken. This is free, works everywhere, and ends when you take the game off. Posts already out can stay.
3. You promise you made everything in your game, or may use it: the code, art, music, names and people's faces. If that isn't true and someone makes a claim against Ruken because of it, you help us fix it and pay what it fairly costs us.
4. If someone says your game copies theirs, we may take it down while we look. We tell you, and you can answer.
5. We check every game and every change before players see it.
6. You keep 70% of each sale of an extra. Card fees and tax come off first.
7. You get paid when members play. Half of every membership goes into a pool, shared by how long members play each game.
8. Nothing is sold on Ruken yet, so nothing is paid yet. We ask you to agree again before the first sale.
9. Players can't get refunds on extras, so they must work as you say.
10. We can take a game off if it breaks the rules. We always tell you why.
Thank you. You have agreed. Now send it: npx @ruken/cli send moon-run
`);
  // Ruken asks once whose game it is, and anything but a yes sends nothing.
  await cli("send moon-run", "no", 1);
  expect(await db.prisma.game.findUniqueOrThrow({ where: { slug: "moon-run" } })).toMatchObject({
    state: "draft",
    mineAt: null,
  });
  await answeredOnSite();
  expect(await cli("send moon-run", "yes")).toBe(
    "Sent. Moon Run waits for review. See it with: npx @ruken/cli game moon-run\n",
  );
  expect((await db.prisma.game.findUniqueOrThrow({ where: { slug: "moon-run" } })).mineAt).toEqual(expect.any(Date));
  expect(await cli("game moon-run")).toBe(`Moon Run (moon-run)
Where it is: Waiting for review
One line: Run home
Who it is for: 3+
Files: preview-maker/sample-game, branch main
Other websites: example.org
Made with: godot
Plays with: gamepad, touch
Who can play: alone
Languages: en
Works offline: yes
Upright video: added
Wide video: added
Every question is answered.
It is waiting for review.
`);
  await db.prisma.staffAssignment.create({ data: { userId: await createUser(db.prisma), role: "curator" } });
  async function staff(body: object) {
    const response = await dispatch(
      new Request(origin + "/jobs/review", {
        method: "POST",
        headers: { authorization: "Bearer example" },
        body: JSON.stringify({ game: slug, ...body }),
      }),
    );
    expect(response.status, await response.clone().text()).toBe(200);
    return response.json();
  }
  const { seen } = await staff({ do: "look" });
  expect((await staff({ do: "accept", seen })).says).toContain("Moon Run gets in on Friday");
  const { goesOutOn } = await db.prisma.gameReview.findFirstOrThrow();
  const clock = new TestClock(new Date(+goesOutOn! + 86400000).toISOString());
  await databasePerRequest(
    () => db.prisma,
    () => {},
  )({
    event: {} as never,
    resolve: async () => {
      await createChecks(root, clock).sendOutDecisionDays();
      return new Response();
    },
  });
  expect((await state()).state).toBe("live");
  expect(await cli("numbers moon-run 28")).toBeTruthy();
  expect(await cli("look set moon-run 0 old")).toContain("Saved");
  expect(await cli("look moon-run")).toContain("font old");
  expect(await cli("playtesters on moon-run")).toContain("on");
  for (const handle of ["rose", "lily"]) {
    const player = await createUser(db.prisma);
    await db.prisma.makerPage.create({ data: { userId: player, handle, name: handle } });
    await db.prisma.playtester.create({
      data: {
        game: { connect: { slug } },
        user: { connect: { id: player } },
        state: "asked",
        via: "ask",
        askedAt: new Date(),
      },
    });
  }
  expect(await cli("playtesters moon-run")).toContain("@rose");
  expect(await cli("playtesters yes moon-run rose")).toContain("Playing\n@rose");
  expect(await cli("playtesters no moon-run lily")).not.toContain("@lily");
  expect(await cli("playtesters remove moon-run rose")).not.toContain("@rose");
  const invite = await cli("playtesters invite moon-run");
  expect(invite).toContain(origin + "/p/");
  expect(await cli("playtesters invite moon-run --new")).not.toBe(invite);
  expect(await cli("playtesters off moon-run")).toContain("off");
  const tried = await cli("try moon-run");
  expect(tried).toMatch(new RegExp("^" + origin + "/try/[a-z2-7]{10}\\nIt works until \\w+ \\d+, \\d{4}\\."));
  expect(await cli("try moon-run")).toBe(tried);
  expect(await cli("page set name Moon Maker")).toContain("Moon Maker");
  // Another address is another Bring a fan link, for someone who makes games. Nothing else says so.
  const moved = "Your Bring a fan link changes with your address.";
  expect(await cli("page set about Small games")).not.toContain(moved);
  expect(await cli("page set address player.two")).toContain(moved);
  expect(await cli("page set address player.one")).toContain(moved);
  // A key gets 120 calls in a minute, and a person takes longer over all this than the test does.
  const aMinuteLater = () => db.prisma.rateLimit.deleteMany({ where: { key: "api:v1:" + userId } });
  await aMinuteLater();
  expect(await cli("page colours")).toContain("#");
  expect(await cli("page photo " + picture)).toContain("Photo: added");
  expect(await cli("page photo remove")).toContain("Photo: none");
  expect(await cli("page banner " + picture)).toContain("Banner: added");
  expect(await cli("page banner off")).toContain("Banner: none");
  expect(await cli("page set --sections reviews,links")).toContain("Sections: reviews, links");
  expect(await cli("page set --sections none")).toContain("Sections: none");
  expect(await cli("page put-back")).toContain("listed");
  expect(await cli("page take-down", "player.one")).toContain("off Ruken");
  const linkId = (await cli("links add Home https://example.org")).split(" ")[0]!;
  expect(await cli("links set " + linkId + " More https://example.org")).toContain("More");
  await cli("links add Site https://example.com");
  expect((await cli("links down " + linkId)).split("\n")[1]).toContain("More");
  expect((await cli("links up " + linkId)).split("\n")[0]).toContain("More");
  const second = (await cli("links")).split("\n")[1]!.split(" ")[0];
  await cli("links remove " + second);
  expect(await cli("links hide " + linkId)).toContain("hidden");
  expect(await cli("links show " + linkId)).not.toContain("hidden");
  expect(await cli("links remove " + linkId)).toContain("No links");
  expect(await cli("video moon-run upright " + file)).toBe(
    "Sent. Moon Run's new upright video waits for review. See it with: npx @ruken/cli game moon-run\n",
  );
  expect((await state()).videos.upright.waitsForReview).toBe(true);
  expect(await cli("keep-old moon-run upright")).toBe(
    "Kept the old one. Players of Moon Run still see what they saw.\n",
  );
  expect((await state()).videos.upright.waitsForReview).toBe(false);
  expect(await cli("set moon-run line Race home")).toBe(saved);
  const closed = "Sending games is closed for a bit.",
    before = await state();
  await db.prisma.staffSwitch.create({
    data: { name: "new_games", off: true, why: "Too much at once", byId: userId, at: new Date() },
  });
  // `send_new_version` asks at the same address as the CLI.
  expect(await cli("update moon-run", "", 1)).toContain(closed);
  for (const address of ["send", "new-version"]) {
    const refused = await dispatch(
      jsonRequest(origin + "/api/v1/games/" + slug + "/" + address, "POST", {}, "Bearer " + key),
    );
    expect([refused.status, await refused.json()]).toEqual([409, { problem: closed }]);
  }
  const put = (picture: Uint8Array) =>
    dispatch(
      new Request(origin + "/api/v1/games/" + slug + "/look/banner", {
        method: "PUT",
        body: picture as BodyInit,
        headers: { authorization: "Bearer " + key, "content-length": String(picture.length) },
      }),
    );
  const noPicture = await put(readFileSync(picture));
  expect([noPicture.status, await noPicture.json()]).toEqual([409, { problem: closed }]);
  expect(await state()).toEqual(before);
  const turn = (off: boolean) => db.prisma.staffSwitch.update({ where: { name: "new_games" }, data: { off } });
  await turn(false);
  const { id: movedId } = await db.prisma.game.findUniqueOrThrow({ where: { slug } }),
    pulls = () => db.prisma.gamePull.count({ where: { gameId: movedId } });
  const row = () => db.prisma.game.findUniqueOrThrow({ where: { id: movedId } }),
    copies = await pulls();
  const newCommit = () =>
    spyOn(githubAdapter, "githubOf").mockResolvedValue({
      ...fakeGitHub(),
      commitOf: async () => ({ sha: "b".repeat(40), title: "New", at: "2026-12-02T17:00:00Z" }),
    });
  // A game from before Ruken asked what it is made with needs that for new files, and hears so before any are copied.
  await db.prisma.game.update({ where: { id: movedId }, data: { madeWith: null } });
  expect(await cli("game moon-run")).toContain("Made with: not answered\nPlays with: gamepad, touch\n");
  let newer = newCommit();
  try {
    expect(await cli("update moon-run", "", 1)).toContain(
      "Next: npx @ruken/cli set moon-run madeWith custom_web, godot",
    );
  } finally {
    newer.mockRestore();
  }
  expect(await pulls()).toBe(copies);
  await cli("set moon-run madeWith godot");
  // With nothing newer on GitHub only what changed goes, with the files players have.
  const onlyChanges =
    "Sent. What you changed in Moon Run waits for review, with the files it already has. See it with: npx @ruken/cli game moon-run\n";
  expect(await cli("update moon-run")).toBe(onlyChanges);
  const once = await row();
  expect(once).toMatchObject({
    pendingSince: expect.any(Date),
    pendingPullId: once.livePullId,
    heldAnswers: { one_line: "Race home", files: { madeWith: "godot" } },
  });
  // Pressed again after the answer got lost, it isn't sent twice.
  expect(await cli("update moon-run")).toBe(onlyChanges);
  expect([await row(), await pulls()]).toEqual([once, copies]);
  // Newer files on GitHub go along, and take the place of what waited.
  newer = newCommit();
  try {
    expect(await cli("update moon-run")).toBe(
      "Sent. Moon Run's new version waits for review. See it with: npx @ruken/cli game moon-run\n",
    );
  } finally {
    newer.mockRestore();
  }
  expect(await pulls()).toBe(copies + 1);
  await db.prisma.game.update({ where: { id: movedId }, data: { madeWith: "godot" } });
  // Sent back for its banner alone, a new one sends it again with the files that wait.
  await db.prisma.game.update({ where: { id: movedId }, data: { pendingSince: null, toFix: ["page_look"] } });
  expect((await put(readFileSync(picture))).status).toBe(200);
  expect(await row()).toMatchObject({ pendingSince: expect.any(Date), toFix: [] });
  // What waits stays as it is too: new files would go to a person in its place.
  await turn(true);
  const waiting = await state();
  expect(await cli("files moon-run preview-maker/sample-game", "", 1)).toContain(closed);
  const websites = await dispatch(
    jsonRequest(origin + "/api/v1/games/" + slug, "PATCH", { websites: ["api.example.com"] }, "Bearer " + key),
  );
  expect([websites.status, await websites.json()]).toMatchObject([409, { problem: closed }]);
  expect(await state()).toEqual(waiting);
  await turn(false);
  expect(await state()).toMatchObject({ words: "Live. Your update is waiting for review", oneLine: "Run home" });
  expect(await cli("player-count moon-run on")).toBe("Done. Moon Run shows its player count.\n");
  expect((await state()).playerCount).toBe(true);
  expect(await cli("player-count moon-run off")).toBe("Done. Moon Run no longer shows its player count.\n");
  expect((await state()).playerCount).toBe(false);
  const takeOff = "Moon Run is off Ruken. Put it back with: npx @ruken/cli put-back moon-run\n";
  expect(await cli("versions moon-run")).toMatch(
    /^1\.1 · .* · waiting for review · today · .*\n1\.0 · .* · players have this · .*\n$/,
  );
  expect(await cli("versions use moon-run 1.1", "", 1)).toContain("can't have that version again without a check");
  expect(await cli("versions use moon-run 1.0")).toBe("Players have 1.0 again.\n");
  expect(await cli("take-off moon-run", slug)).toBe(takeOff);
  expect(await cli("put-back moon-run")).toBe(
    "Put back. Moon Run waits for review. See it with: npx @ruken/cli game moon-run\n",
  );
  expect((await state()).state).toBe("live");
  expect(await cli("take-off moon-run", slug)).toBe(takeOff);
  expect(await cli("delete-files moon-run", slug)).toBe("Deleted the files Moon Run left behind.\n");
  // The encoder has published the facts in storage, but the database has not recorded them yet.
  const { id: gameId } = await db.prisma.game.findUniqueOrThrow({ where: { slug } });
  await db.prisma.gameClip.updateMany({ where: { gameId }, data: { encodedAt: null, ladder: [] } });
  expect(await cli("put-back moon-run")).toBe(
    "Put back. Moon Run waits for review. See it with: npx @ruken/cli game moon-run\n",
  );
  expect((await state()).state).toBe("waiting");
  expect(await db.prisma.gameClip.count({ where: { gameId, encodedAt: { not: null } } })).toBe(2);
  const again = await staff({ do: "look" });
  expect((await staff({ do: "accept", seen: again.seen })).says).toBe("Moon Run is live.");
  await aMinuteLater();
  const askAgain = (body: object) =>
    dispatch(jsonRequest(origin + "/api/v1/games/" + slug + "/appeal", "POST", body, "Bearer " + key));
  expect((await askAgain({ words: "Nobody took it down." })).status).toBe(409);
  await staff({ do: "take-down", reason: "It copies another game." });
  for (const body of [{}, { words: " " }, { words: 7 }]) expect((await askAgain(body)).status).toBe(400);
  expect(await cli("look-again moon-run I drew it all myself.")).toBe(
    "We'll look at Moon Run again. We'll tell you in your Studio inbox.\n",
  );
  expect(
    await db.prisma.appeal.findMany({ select: { userId: true, subjectKind: true, words: true, decision: true } }),
  ).toEqual([{ userId, subjectKind: "game", words: "I drew it all myself.", decision: null }]);
  const twice = await askAgain({ words: "Please." });
  expect([twice.status, await twice.json()]).toEqual([
    409,
    { problem: "You can ask us to look again once each time we send a game back or take it down." },
  ]);
  await databasePerRequest(
    () => db.prisma,
    () => {},
  )({
    event: {} as never,
    resolve: async () => {
      expect(await undoTakeDown(gameId, true)).toBe(true);
      return new Response();
    },
  });
  expect((await state()).state).toBe("live");
  expect(await cli("take-off moon-run", slug)).toBe(takeOff);
  expect(await cli("throw-away moon-run", slug)).toBe("Moon Run is thrown away.\n");
  expect(await cli("games")).toBe('You have no games yet. Start one with: npx @ruken/cli new "<name>"\n');
}

async function computer(owner: string) {
  const key =
    "rk_" +
    Array.from(crypto.getRandomValues(new Uint8Array(52)), n => "abcdefghijklmnopqrstuvwxyz234567"[n % 32]).join("");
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
    await refusal(
      new Request(games, { headers: { authorization: key, cookie } }),
      401,
      "Sign in again: npx @ruken/cli sign-in",
    );
  }
  const created = await dispatch(jsonRequest(games, "POST", { name: "Ice Cave" }, authorization));
  expect(created.status).toBe(201);
  const empty = { added: false, bytes: null, waitsForReview: false };
  expect(await created.json()).toMatchObject({
    game: "ice-cave",
    name: "Ice Cave",
    words: "Not sent yet",
    state: "draft",
    reason: null,
    oneLine: null,
    ageRating: null,
    rating: null,
    heldRating: null,
    contentMarks: [],
    heldAgeRating: null,
    heldContentMarks: [],
    playerCount: expect.any(Boolean),
    files: { repo: null, branch: null, folder: "" },
    websites: [],
    pullProblem: null,
    videos: { upright: empty, wide: empty },
    waitsForReview: false,
    next: "line",
    toFix: [],
  });
  const url = games + "/ice-cave";
  for (const slug of ["ice-cave%00", "%00", "ice--cave", "ICE", "a".repeat(41)]) {
    for (const method of ["GET", "PATCH"]) {
      await refusal(
        new Request(games + "/" + slug, { method, headers: { authorization } }),
        404,
        "We can't find that game.",
      );
    }
  }
  const other = await computer(await createUser(db.prisma));
  for (const method of ["GET", "PATCH", "DELETE"]) {
    await refusal(new Request(url, { method, headers: { authorization: other } }), 404, "We can't find that game.");
  }
  await refusal(
    jsonRequest(url, "PATCH", { oneLine: "Cold", name: "New Cave" }, authorization),
    400,
    "Change one thing at a time.",
  );
  expect((await db.prisma.game.findUniqueOrThrow({ where: { slug: "ice-cave" } })).oneLine).toBeNull();
  for (const [length, status, message] of [
    ["no", 411, "Send the video again."],
    ["-1", 411, "Send the video again."],
    [null, 411, "Send the video again."],
    ["30000001", 413, "A video can be up to 30 MB."],
  ] as const) {
    const request = new Request(url + "/videos/wide", { method: "PUT", headers: { authorization }, body: "unread" });
    if (length) request.headers.set("content-length", length);
    else request.headers.delete("content-length");
    await refusal(request, status, message);
    expect(request.bodyUsed).toBe(false);
  }
  await refusal(
    new Request(apiUrl + "github/repos/other/game/branches", { headers: { authorization } }),
    404,
    "We can't find that repository.",
  );
});

it("shares both limits across a maker's keys, including rejected uploads, independently of other makers", async () => {
  const maker = await createUser(db.prisma);
  const keys = [await computer(maker), await computer(maker)];
  const headers = (n: number) => ({ authorization: keys[n % 2]! });
  const url = apiUrl + "games";
  const created = await dispatch(jsonRequest(url, "POST", { name: "Tiny Star" }, headers(0).authorization));
  expect(created.status).toBe(201);
  const upload = (n: number) =>
    new Request(url + "/tiny-star/videos/wide", {
      method: "PUT",
      headers: { ...headers(n), "content-type": "video/mp4", "content-length": "1" },
      body: "x",
    });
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
    if (length === "10") await refusal(request, 413, "That answer is too long.");
    else {
      expect((await dispatch(request)).status).toBe(411);
      expect(request.bodyUsed).toBe(false);
    }
  }
});

it("deletes only committed pulls after clearing the game, preserving files on database failure", async () => {
  const makerUserId = await createUser(db.prisma);
  const authorization = await computer(makerUserId);
  const { id: gameId, publicId } = await db.prisma.game.create({
    data: {
      makerUserId,
      name: "Lost City",
      slug: "lost-city",
      publicId: "lostcityxx",
      state: "taken_off",
      oneLine: "Find the gate.",
      playsOn: "computer_only",
      repoFullName: "maker/city",
      ageRating: "age_3",
    },
  });
  const prefix = `files/${publicId}/`;
  const ids = ["old", "live", "pending"];
  for (const id of ids) {
    await db.prisma.gamePull.create({
      data: {
        id,
        gameId,
        commitSha: "a".repeat(40),
        fileCount: 1,
        totalBytes: 1,
        pulledAt: new Date(),
        connectHosts: [],
      },
    });
    await root.files.put(prefix + id + "/index.html", new Uint8Array([1]));
  }
  const where = { id: gameId };
  const before = await db.prisma.game.update({ where, data: { livePullId: "live", pendingPullId: "pending" } });
  const remove = () =>
    dispatch(new Request(apiUrl + "games/lost-city/files", { method: "DELETE", headers: { authorization } }));
  await db.prisma
    .$executeRaw`ALTER TABLE "Game" ADD CONSTRAINT keep_live CHECK (slug <> 'lost-city' OR "livePullId" IS NOT NULL)`;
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
      livePullId: null,
      pendingPullId: null,
      changedAt: expect.any(Date),
      pullProblem: "Add your game's files first.",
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

it("runs npx @ruken/cli mcp over stdio from draft to live, keeping personal actions in the terminal", async () => {
  const dir = mkdtempSync(join(tmpdir(), "ruken-mcp-"));
  const owner = await createUser(db.prisma);
  const key = (await computer(owner)).slice(7);
  const keyFile = join(dir, "key");
  writeFileSync(join(dir, "package.json"), '{"name":"maker","private":true}');
  // npm makes the `ruken` command the way each system runs one: a symlink, or a .cmd file on Windows.
  execFileSync(
    "npm",
    ["install", "--offline", "--no-audit", "--no-fund", "--no-package-lock", resolve("packages/ruken")],
    {
      cwd: dir,
      stdio: "pipe",
      env: { ...process.env, npm_config_cache: join(dir, "cache") },
    },
  );
  writeFileSync(keyFile, key);
  const server = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch: dispatch });
  const origin = "http://localhost:" + server.port;
  const env = {
    PATH: process.env.PATH,
    RUKEN_URL: origin,
    RUKEN_NO_BROWSER: "1",
    RUKEN_KEY_FILE: keyFile,
    npm_config_offline: "true",
    npm_config_cache: join(dir, "cache"),
  };
  const child = Bun.spawn(["npx", "--no-install", "@ruken/cli", "mcp"], {
    cwd: dir,
    env,
    stdin: "pipe",
    stdout: "pipe",
    stderr: "pipe",
    timeout: 45000,
  });
  const stderr = new Response(child.stderr).text();
  const reader = child.stdout.getReader();
  const decoder = new TextDecoder();
  const secret = "file-content-must-not-appear";
  let id = 0;
  async function rpc(method: string, params: object = {}) {
    child.stdin.write(JSON.stringify({ jsonrpc: "2.0", id: ++id, method, params }) + "\n");
    await child.stdin.flush();
    let line = "";
    while (!line.endsWith("\n")) {
      const part = await reader.read();
      if (part.done) throw new Error("MCP closed early");
      line += decoder.decode(part.value, { stream: true });
    }
    expect(line).not.toContain(key);
    expect(line).not.toContain(secret);
    const reply = JSON.parse(line);
    expect(reply.id).toBe(id);
    return reply.result;
  }
  async function call(name: string, args: object, error = false) {
    const result = await rpc("tools/call", { name, arguments: args });
    expect(result.isError, name + " " + result.content[0].text).toBe(error);
    return result.content[0].text as string;
  }
  async function terminal(command: string, input: string) {
    const process = Bun.spawn(["node", BIN, command, "sun-run"], {
      env,
      stdin: new TextEncoder().encode(input + "\n"),
      stdout: "pipe",
      stderr: "pipe",
    });
    expect(await process.exited).toBe(0);
    return new Response(process.stdout).text();
  }
  const game = "sun-run";
  try {
    expect((await rpc("initialize", { protocolVersion: "2025-06-18" })).capabilities).toHaveProperty("tools");
    child.stdin.write('{"jsonrpc":"2.0","method":"notifications/initialized"}\n');
    const names = (await rpc("tools/list")).tools.map((tool: { name: string }) => tool.name);
    for (const [name, command] of [
      ["agree", "agree"],
      ["throw_away", "throw-away"],
      ["take_page_down", "page take-down"],
    ] as const) {
      expect(names).not.toContain(name);
      expect(await call(name, { game }, true)).toContain("npx @ruken/cli " + command);
    }
    for (const name of ["take_off", "delete_left_files"]) {
      expect(await call(name, { game }, true)).toContain("confirm");
      expect(await call(name, { game, confirm: "other" }, true)).toContain("confirm");
    }
    expect(await call("start_game", { name: "Sun Run" })).toContain("Started Sun Run");
    expect(await call("list_games", {})).toContain(game);
    expect(await call("send_for_review", { game }, true)).toContain("npx @ruken/cli agree");
    for (const [question, value] of Object.entries({ ...fields, line: "Race home", address: game, content })) {
      const answer = await call("set_answer", { game, question, value });
      expect(answer).toContain(question === "content" ? "3+" : "Saved.");
    }
    await databasePerRequest(
      () => db.prisma,
      () => {},
    )({
      event: {} as never,
      resolve: async () => {
        const link = await startGitHub(root, owner, new URLSearchParams());
        expect(await finishGitHub(root, [owner], new URL(link, origin).searchParams)).toBe("/make");
        return new Response();
      },
    });
    expect(await call("github_status", {})).toContain("3 game folders");
    expect(await call("set_files", { game, repo: "preview-maker/sample-game" })).toContain("Saved.");
    expect(await call("list_files", { game })).toContain("index.html");
    const movie = readFileSync("src/stories/clips/tall.mp4");
    movie.writeUInt32BE(15000, movie.indexOf("mvhd") + 20);
    const file = join(dir, "game.mp4");
    writeFileSync(file, movie);
    expect(await call("add_clip", { game, shape: "upright", file })).toContain("position 0");
    const photo = join(dir, "game.png");
    writeFileSync(photo, Buffer.concat([png, Buffer.from(secret)]));
    for (let n = 0; n < 3; n++) expect(await call("add_picture", { game, file: photo })).toContain("position " + n);
    expect(await call("list_pictures", { game })).toContain("bytes");
    expect(await picturesWith("pictures/", secret)).toEqual([]);
    expect(await terminal("agree", "yes")).toContain("You have agreed");
    // A helper can't say whose game it is.
    expect(await call("send_for_review", { game }, true)).toContain("Only you can say yes, in a terminal");
    await answeredOnSite();
    expect(await terminal("send", "yes")).toContain("waits for review");
    const waiting = await call("show_game", { game });
    expect(waiting).toContain("Waiting for review");
    expect(waiting).toContain("Every question is answered.");
    await db.prisma.staffAssignment.create({ data: { userId: await createUser(db.prisma), role: "curator" } });
    const review = async (body: object) => {
      const response = await dispatch(
        jsonRequest(origin + "/jobs/review", "POST", { game, ...body }, "Bearer example"),
      );
      expect(response.status).toBe(200);
      return response.json();
    };
    const { seen } = await review({ do: "look" });
    await review({ do: "accept", seen });
    const { goesOutOn } = await db.prisma.gameReview.findFirstOrThrow({ where: { game: { slug: game } } });
    const clock = new TestClock(new Date(+goesOutOn! + 86400000).toISOString());
    await databasePerRequest(
      () => db.prisma,
      () => {},
    )({
      event: {} as never,
      resolve: async () => {
        await createChecks(root, clock).sendOutDecisionDays();
        return new Response();
      },
    });
    expect(await call("show_game", { game })).toContain("Live");
    await socialCommands(game, key, env, call);
    await db.prisma.makerPage.create({ data: { userId: owner, handle: "sun-maker", name: "Sun Maker" } });
    expect(await call("set_banner", { file: photo })).toContain("Banner: added");
    expect(await call("set_banner", { file: "off" })).toContain("Banner: none");
    root.pictures = holdingPictures;
    expect(await call("set_banner", { file: photo })).toContain("Banner: being checked");
    expect(await call("set_banner", { file: "off" })).toContain("Banner: none");
    root.pictures = createFakePictureChecker();
    for (const args of [{}, { field: "name" }, { value: "Sun" }])
      expect(await call("set_page", args, true)).toContain("Check the tool's arguments.");
    expect(await call("set_page", { sections: ["reviews", "links"] })).toContain("Sections: reviews, links");
    expect(await call("set_page", { sections: [] })).toContain("Sections: none");
    expect(await call("set_banner", { game, file: photo })).toContain("check");
    expect(await picturesWith("pictures/", secret)).toEqual([]);
    expect(await call("set_banner", { game, file: "remove" })).toContain("Saved");
    await call("set_answer", { game, question: "about", value: "A new race." });
    expect(await call("send_new_version", { game })).toContain("What you changed in Sun Run waits");
    expect(await call("set_player_count", { game, on: false })).toContain("no longer shows");
    expect(await call("take_off", { game, confirm: game })).toContain("off Ruken");
    expect(await call("put_back", { game })).toContain("Put back.");
    await call("take_off", { game, confirm: game });
    expect(await call("delete_left_files", { game, confirm: game })).toContain("Deleted");
    expect(await terminal("throw-away", game)).toContain("thrown away");
    await child.stdin.end();
    expect(await child.exited).toBe(0);
    const errors = await stderr;
    expect(errors).not.toContain(key);
    expect(errors).not.toContain(secret);
  } finally {
    if (child.exitCode === null) child.kill();
    await server.stop(true);
    rmSync(dir, { recursive: true, force: true });
  }
}, 60000);

it("rejects malformed path segments before key lookup and bounds every raw upload", async () => {
  const owner = await createUser(db.prisma);
  const authorization = await computer(owner);
  const headers = { authorization };
  await db.prisma.makerPage.create({ data: { userId: owner, name: "River", handle: "river" } });
  await dispatch(jsonRequest(apiUrl + "games", "POST", { name: "River Boat" }, authorization));
  const base = "games/river-boat/";
  for (const [method, path] of [
    ["GET", "games/boat%00/reviews"],
    ["PUT", base + "reviews/bad/answer"],
    ["PUT", base + "talks/bad/report"],
    ["POST", base + "help/bad/messages"],
    ["POST", base + "help/" + "a".repeat(24) + "/messages/bad/report"],
    ["GET", "games/boat%00"],
    ["DELETE", base + "playtesters/person%00"],
    ["GET", base + "clips/wide%00"],
    ["DELETE", base + "clips/upright/5"],
    ["DELETE", base + "pictures/0%00"],
    ["DELETE", base + "pictures/01"],
    ["DELETE", base + "updates/bad%00"],
    ["PATCH", "page/links/invalid"],
    ["DELETE", "page/links/link%00"],
  ] as const) {
    // No key. If the request reaches authentication it would be a 401.
    expect((await dispatch(new Request(apiUrl + path, { method }))).status).toBe(404);
  }
  for (const [method, path] of [
    ["PATCH", "extras/Frog"],
    ["DELETE", "extras/" + "a".repeat(41)],
    ["PUT", "extras/frog%00/picture"],
    ["POST", "extras/a--b/state"],
    ["PATCH", "achievements/Frog"],
    ["DELETE", "achievements/frog%00"],
    ["POST", "achievements/a--b/state"],
    ["DELETE", "signals/stat/Frog"],
  ] as const)
    await refusal(
      new Request(apiUrl + base + path, { method }),
      404,
      "A code has small letters, numbers and dashes, up to 40.",
    );
  for (const [method, path, limit] of [
    ["POST", base + "clips/wide", 30_000_000],
    ["POST", base + "pictures", 5_000_000],
    ["PUT", base + "look/banner", 5_000_000],
    ["PUT", base + "extras/frog/picture", 5_000_000],
    ["POST", base + "extras", 20_000],
    ["POST", base + "achievements", 20_000],
    ["PATCH", base + "achievements/frog", 20_000],
    ["POST", base + "signals", 20_000],
    ["PUT", "page/photo", 5_000_000],
    ["PUT", "page/banner", 5_000_000],
    ["PATCH", base.slice(0, -1), 20_000],
    ["POST", "page/links", 20_000],
  ] as const) {
    for (const length of [null, "-2", String(limit + 1)]) {
      const request = new Request(apiUrl + path, { method, headers, body: "unread" });
      if (length) request.headers.set("content-length", length);
      else request.headers.delete("content-length");
      expect((await dispatch(request)).status, path).toBe(length === String(limit + 1) ? 413 : 411);
      expect(request.bodyUsed).toBe(false);
    }
  }
  const overflow = new Request(apiUrl + base + "pictures", {
    method: "POST",
    body: "too long",
    headers: { authorization, "content-length": "2" },
  });
  expect((await dispatch(overflow)).status).toBe(413);
  expect(
    (
      await dispatch(
        jsonRequest(
          apiUrl + base.slice(0, -1),
          "PATCH",
          { content, note: "Hello", about: "Another change" },
          authorization,
        ),
      )
    ).status,
  ).toBe(400);
  const other = await computer(await createUser(db.prisma));
  for (const route of [
    "page",
    base + "pictures",
    base + "files",
    base + "numbers",
    base + "look",
    base + "playtesters",
    base + "extras",
    base + "achievements",
    base + "signals",
  ])
    expect((await dispatch(new Request(apiUrl + route, { headers: { authorization: other } }))).status).toBe(404);
});

it("refuses a reserved page address from the API and the CLI, and keeps one the maker already has", async () => {
  const taken = { problem: "That one is taken. Pick another.", suggestions: ["staff1", "staff2", "staff3"] };
  const owner = await createUser(db.prisma),
    holder = await createUser(db.prisma);
  await db.prisma.makerPage.create({ data: { userId: owner, name: "Willow", handle: "willow" } });
  await db.prisma.makerPage.create({ data: { userId: holder, name: "Held", handle: "held" } });
  const [authorization, holderKey] = [await computer(owner), await computer(holder)];
  const save = (handle: string, key: string) => dispatch(jsonRequest(apiUrl + "page", "PATCH", { handle }, key));
  const handleOf = async (userId: string) =>
    (await db.prisma.makerPage.findUniqueOrThrow({ where: { userId } })).handle;
  for (const handle of ["staff", "Staff", " STAFF "]) {
    const answer = await save(handle, authorization);
    expect(answer.status).toBe(400);
    expect(await answer.json()).toEqual(taken);
  }
  expect(await handleOf(owner)).toBe("willow");
  for (const handle of ["held", "HELD"]) {
    const answer = await save(handle, holderKey);
    expect(answer.status).toBe(200);
    const saved = await answer.json();
    expect(saved).toMatchObject({ handle: "held" });
    // They make no games, so nobody joins from a link of theirs.
    expect(saved).not.toHaveProperty("note");
  }
  expect((await save("staff", holderKey)).status).toBe(400);
  expect(await handleOf(holder)).toBe("held");

  const server = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch: dispatch });
  try {
    const child = Bun.spawn(["node", BIN, "page", "set", "address", "People"], {
      env: {
        PATH: process.env.PATH,
        RUKEN_URL: "http://localhost:" + server.port,
        RUKEN_KEY: authorization.slice("Bearer ".length),
      },
      stdout: "pipe",
      stderr: "pipe",
      timeout: 12000,
    });
    expect(await child.exited).toBe(1);
    expect(await new Response(child.stderr).text()).toContain(taken.problem);
    expect(await handleOf(owner)).toBe("willow");
  } finally {
    await server.stop(true);
  }
}, 30000);

const whole = { oneLine: "Jump.", playsOn: "computer_only", repoFullName: "maker/pond", ageRating: "age_3" };
/** A person at Ruken answers what waits, on the version they looked at. They play what they let in. */
async function answerListing(id: string, call: ListingCall) {
  const checker = await createUser(db.prisma);
  await db.prisma.staffAssignment.create({ data: { userId: checker, role: "curator" } });
  const checks = createChecks(root, systemClock, checksRepository(systemClock, db.prisma));
  if (call.decision === "accepted") await checks.lookListing(pressBy(checker), id, call.version);
  await checks.decideListing(pressBy(checker), id, call);
}
const accept = (id: string, version: number) => answerListing(id, { version, decision: "accepted" });
const sendBack = (id: string, version: number, note: string) =>
  answerListing(id, { version, decision: "sent_back", reasons: ["something_else"], note });
const asked = "We'll tell you in your Studio inbox when it's checked.\n";

it("makes an extra from the terminal and sends it until it is on sale, and only for the maker's own game", async () => {
  const owner = await createUser(db.prisma),
    authorization = await computer(owner),
    url = apiUrl + "games/lily-pond/extras";
  await dispatch(jsonRequest(apiUrl + "games", "POST", { name: "Lily Pond" }, authorization));
  const dir = mkdtempSync(join(tmpdir(), "ruken-extras-")),
    file = join(dir, "frog.png");
  writeFileSync(file, pngFile({ before: [chunk("tEXt", PLACE)] }));
  const server = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch: dispatch });
  async function cli(exit: number, ...command: string[]) {
    const child = Bun.spawn(["node", BIN, "extras", ...command], {
      env: {
        PATH: process.env.PATH,
        RUKEN_URL: "http://localhost:" + server.port,
        RUKEN_KEY: authorization.slice("Bearer ".length),
      },
      stdout: "pipe",
      stderr: "pipe",
      timeout: 12000,
    });
    const [code, out, err] = await Promise.all([
      child.exited,
      new Response(child.stdout).text(),
      new Response(child.stderr).text(),
    ]);
    expect(code, err).toBe(exit);
    return exit ? err : out;
  }
  const levels = "Frog Island · Something to keep · $2.99 · You get about $1.82",
    says = "\n  Twelve new levels.";
  try {
    expect(await cli(0, "lily-pond")).toBe("Nothing in the store yet.\n");
    expect(await cli(0, "add", "lily-pond", "Frog Island", "--says", "Twelve new levels.", "--price", "2.99")).toBe(
      `frog-island · ${levels} · No picture · Not finished${says}\n`,
    );
    expect(await cli(1, "add", "lily-pond", "Frog Island")).toContain(
      "Your game already uses that code. Pick another name or code.",
    );
    expect(await cli(1, "add", "lily-pond", "カエルの島")).toContain("Give it a code yourself, like frog-island.");
    expect(await cli(1, "add", "lily-pond", "カエルの島", "--code", "Kaeru")).toContain(
      "A code has small letters, numbers and dashes, up to 40.",
    );
    expect(await cli(0, "add", "lily-pond", "カエルの島", "--code", "kaeru")).toContain("kaeru · カエルの島 · ");
    expect(await cli(0, "change", "lily-pond", "kaeru", "--code", "kaeru-island")).toContain(
      "kaeru-island · カエルの島 · ",
    );
    // One that isn't what its name makes stays. One that is follows the next name, though it was typed, and the answer says so.
    expect(await cli(0, "change", "lily-pond", "kaeru-island", "--name", "Frog Hat")).not.toContain("Its code changed");
    expect(await cli(0, "change", "lily-pond", "kaeru-island", "--code", "frog-hat")).toContain(
      "\nIts code changed from kaeru-island to frog-hat.\n",
    );
    expect(await cli(0, "change", "lily-pond", "frog-hat", "--name", "Frog Cap")).toContain(
      "\nIts code changed from frog-hat to frog-cap.\n",
    );
    expect(await cli(0, "change", "lily-pond", "frog-cap", "--code", "kaeru-island")).toContain(
      "kaeru-island · Frog Cap · ",
    );
    expect(await cli(0, "remove", "lily-pond", "kaeru-island")).toContain("Deleted.");
    expect(await cli(1, "add", "lily-pond", "Hats", "--price", "3")).toContain(
      "Pick one of these prices: $0.99, $1.99",
    );
    expect(await cli(0, "picture", "lily-pond", "frog-island", file)).toContain("Has a picture");
    const { publicId, id: gameId } = await db.prisma.game.findUniqueOrThrow({ where: { slug: "lily-pond" } });
    expect(await picturesWith(`pictures/${publicId}/`, PLACE)).toEqual([]);
    expect(await cli(1, "take-off", "lily-pond", "frog-island")).toContain("This isn't here.");
    expect(await cli(1, "send", "lily-pond", "frog-island")).toContain("Send your game for a check first.");
    await sendGame(db.prisma, gameId, new Date(), whole);
    const waits = async () => (await db.prisma.extraDraft.findFirstOrThrow({ where: { gameId, state: "waiting" } })).id;
    expect(await cli(0, "send", "lily-pond", "frog-island")).toBe(
      `frog-island · ${levels} · Has a picture · Waiting for a check${says}\n${asked}`,
    );
    await accept(await waits(), 1);
    expect(await cli(0, "lily-pond")).toBe(`frog-island · ${levels} · Has a picture · In the store${says}\n`);
    expect(await cli(0, "change", "lily-pond", "frog-island", "--price", "4.99")).toBe(
      `frog-island · ${levels} · Has a picture · In the store${says}\n` +
        `  Your change: Frog Island · Something to keep · $4.99 · You get about $3.18 · Has a picture · Not finished${says}\n`,
    );
    expect(await cli(0, "remove", "lily-pond", "frog-island")).toBe("Deleted. What's in the store stays.\n");
    expect(await cli(1, "remove", "lily-pond", "frog-island")).toContain(
      "There's no change to delete. Use take-off to take this extra out of the store.",
    );
    expect(await cli(0, "take-off", "lily-pond", "frog-island")).toContain("Out of the store");
    expect(await cli(0, "put-back", "lily-pond", "frog-island")).toContain("In the store");
    expect(await cli(1, "send", "lily-pond", "frog-island")).toContain("There's no change to send. Change it first.");
    // A new price is on sale once it is checked, and not before.
    await cli(0, "change", "lily-pond", "frog-island", "--price", "4.99");
    expect(await cli(0, "send", "lily-pond", "frog-island")).toMatch(
      /\$2\.99 .* In the store\n[^]*Your change: .*\$4\.99 .* Waiting for a check\n/,
    );
    // One that came back says why in the list, until it is sent again.
    await sendBack(await waits(), 2, "Twelve levels aren't worth that much.");
    expect(await cli(0, "lily-pond")).toMatch(
      /Your change: .* Sent back\n.*\n {2}Why we sent it back: Twelve levels aren't worth that much\.\n$/,
    );
    await cli(0, "send", "lily-pond", "frog-island");
    expect(await cli(0, "lily-pond")).not.toContain("Why we sent it back");
    await accept(await waits(), 3);
    const now = `frog-island · Frog Island · Something to keep · $4.99 · You get about $3.18 · Has a picture · In the store${says}\n`;
    expect(await cli(0, "lily-pond")).toBe(now);
    // Why no player sees it stands above what is in it, as in the Store room.
    const closed = async () => (await (await dispatch(new Request(url, { headers: { authorization } }))).json()).closed;
    expect(await closed()).toBeNull();
    await db.prisma.gameStoreOff.create({ data: { gameId, why: "Too many reports", byId: owner, at: new Date() } });
    expect(await closed()).toBe("Your store is off while we look at reports.");
    expect(await cli(0, "lily-pond")).toBe("Your store is off while we look at reports.\n" + now);
    // None of these is why, once Ruken took the game down.
    const { state } = await db.prisma.game.findUniqueOrThrow({ where: { id: gameId } });
    await db.prisma.game.update({ where: { id: gameId }, data: { state: "taken_down" } });
    expect(await closed()).toBeNull();
    await db.prisma.game.update({ where: { id: gameId }, data: { state } });
    await db.prisma.gameStoreOff.delete({ where: { gameId } });
    Object.assign(root.auth, { production: true });
    try {
      expect(await closed()).toBe("Players will see your store when buying opens.");
    } finally {
      Object.assign(root.auth, { production: false });
    }
  } finally {
    await server.stop(true);
    rmSync(dir, { recursive: true, force: true });
  }
  const failed = "That didn't work. Try again.";
  for (const action of ["sell", undefined])
    await refusal(jsonRequest(url + "/frog-island/state", "POST", { action }, authorization), 400, failed);
  await refusal(jsonRequest(url, "POST", { kind: "keep" }, authorization), 400, "Give it a name of 1 to 40 letters.");
  await refusal(jsonRequest(url + "/frog-island", "PATCH", {}, authorization), 400, failed);
  const other = await computer(await createUser(db.prisma)),
    bytes = pngFile();
  for (const request of [
    new Request(url, { headers: { authorization: other } }),
    jsonRequest(url, "POST", { name: "Hats" }, other),
    jsonRequest(url + "/frog-island", "PATCH", { name: "Hats" }, other),
    jsonRequest(url + "/frog-island", "DELETE", {}, other),
    ...["take-off", "send"].map(action => jsonRequest(url + "/frog-island/state", "POST", { action }, other)),
    new Request(url + "/frog-island/picture", {
      method: "PUT",
      body: bytes as BodyInit,
      headers: { authorization: other, "content-length": String(bytes.length) },
    }),
  ])
    await refusal(request, 404, "We can't find that game.");
  const answer = await dispatch(new Request(url, { headers: { authorization } }));
  expect((await answer.json()).extras).toMatchObject([{ code: "frog-island", state: "in_store", change: null }]);
}, 60000);

it("adds a stat and an event from the terminal, and stops one only when its code is typed", async () => {
  const authorization = await computer(await createUser(db.prisma)),
    url = apiUrl + "games/lap-land/signals";
  await dispatch(jsonRequest(apiUrl + "games", "POST", { name: "Lap Land" }, authorization));
  const server = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch: dispatch });
  let typed = "";
  async function cli(exit: number, ...command: string[]) {
    const child = Bun.spawn(["node", BIN, "kit", ...command], {
      env: {
        PATH: process.env.PATH,
        RUKEN_URL: "http://localhost:" + server.port,
        RUKEN_KEY: authorization.slice("Bearer ".length),
      },
      stdin: new TextEncoder().encode(typed),
      stdout: "pipe",
      stderr: "pipe",
      timeout: 12000,
    });
    const [code, out, err] = await Promise.all([
      child.exited,
      new Response(child.stdout).text(),
      new Response(child.stderr).text(),
    ]);
    expect(code, err).toBe(exit);
    return exit ? err : out;
  }
  const { id: gameId } = await db.prisma.game.findUniqueOrThrow({ where: { slug: "lap-land" } });
  const best = "best-time · Best time · A best score or time · Lower is better",
    lap = "best-time · Best time · Something that happens";
  try {
    // Production keeps none until Privacy covers them, so it adds none.
    if (COVERED_SINCE === null) {
      Object.assign(root.auth, { production: true });
      try {
        expect(await cli(1, "add", "lap-land", "event", "Lap done")).toBe("You can't add stats and events yet.\n");
      } finally {
        Object.assign(root.auth, { production: false });
      }
    }
    expect(await cli(0, "lap-land")).toBe("No stats or events yet.\n");
    expect(await cli(0, "add", "lap-land", "stat", "Best time", "--better", "lower")).toBe(best + "\n");
    expect(await cli(0, "add", "lap-land", "event", "Best time")).toBe(lap + "\n");
    expect(await cli(1, "add", "lap-land", "event", "Best time")).toBe(
      "Your game already uses that code. Pick another name or code.\n",
    );
    expect(await cli(1, "add", "lap-land", "event", "カエル")).toContain("Give it a code yourself, like frog-island.");
    expect(await cli(1, "add", "lap-land", "stat", "Laps", "--better", "faster")).toBe(
      "That didn't work. Try again.\n",
    );
    for (const wrong of [["score", "Laps"], ["event", "Laps", "--better", "lower"], ["stat"]])
      expect(await cli(1, "add", "lap-land", ...wrong)).toContain("kit add <game>");
    for (typed of ["", "yes\n"])
      expect(await cli(1, "stop", "lap-land", "stat", "best-time")).toContain(
        "That wasn't its code, so nothing was changed.",
      );
    typed = "best-time\n";
    expect(await cli(1, "stop", "lap-land", "stat", "best-tim")).toBe(
      "Your game has no stat or event of that kind with that code, so nothing was changed.\n",
    );
    expect(await cli(0, "lap-land")).toBe(best + "\n" + lap + "\n");
    expect(await cli(0, "stop", "lap-land", "stat", "best-time")).toBe(best + " · Stopped\n");
    // Once more asks nothing. The event with the same code goes on.
    typed = "";
    expect(await cli(0, "stop", "lap-land", "stat", "best-time")).toBe(best + " · Stopped\n");
    expect(await cli(0, "lap-land")).toBe(best + " · Stopped\n" + lap + "\n");
    expect(await cli(0, "add", "lap-land", "stat", "Best time", "--better", "lower")).toBe(best + "\n");
  } finally {
    await server.stop(true);
  }
  await refusal(jsonRequest(url + "/score/best-time", "DELETE", {}, authorization), 404, "This isn't here.");
  await refusal(jsonRequest(url + "/stat/nothing", "DELETE", {}, authorization), 404, "This isn't here.");
  const other = await computer(await createUser(db.prisma));
  for (const request of [
    new Request(url, { headers: { authorization: other } }),
    jsonRequest(url, "POST", { kind: "event", name: "Win" }, other),
    jsonRequest(url + "/stat/best-time", "DELETE", {}, other),
  ])
    await refusal(request, 404, "We can't find that game.");
  expect(await db.prisma.gameSignal.count({ where: { gameId, stopped: false } })).toBe(2);
}, 60000);

it("makes an achievement from the terminal and sends it until it is live, and retires it only when its code is typed", async () => {
  const owner = await createUser(db.prisma),
    authorization = await computer(owner),
    url = apiUrl + "games/coin-cave/achievements";
  await dispatch(jsonRequest(apiUrl + "games", "POST", { name: "Coin Cave" }, authorization));
  const server = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch: dispatch });
  let typed = "";
  async function cli(exit: number, ...command: string[]) {
    const child = Bun.spawn(["node", BIN, "achievements", ...command], {
      env: {
        PATH: process.env.PATH,
        RUKEN_URL: "http://localhost:" + server.port,
        RUKEN_KEY: authorization.slice("Bearer ".length),
      },
      stdin: new TextEncoder().encode(typed),
      stdout: "pipe",
      stderr: "pipe",
      timeout: 12000,
    });
    const [code, out, err] = await Promise.all([
      child.exited,
      new Response(child.stdout).text(),
      new Response(child.stderr).text(),
    ]);
    expect(code, err).toBe(exit);
    return exit ? err : out;
  }
  const how = "Finish a level with every coin.",
    { id: gameId } = await db.prisma.game.findUniqueOrThrow({ where: { slug: "coin-cave" } });
  try {
    expect(await cli(0, "coin-cave")).toBe("No achievements yet.\n");
    expect(await cli(0, "add", "coin-cave", "Coin keeper", "--how", how)).toBe(
      `coin-keeper · Coin keeper · Not a secret · Not finished\n  ${how}\n`,
    );
    expect(await cli(1, "add", "coin-cave", "カエル")).toContain("Give it a code yourself, like frog-island.");
    expect(await cli(1, "change", "coin-cave", "coin-keeper", "--secret", "maybe")).toContain("Say yes or no.");
    expect(await cli(1, "send", "coin-cave", "coin-keeper")).toContain("Send your game for a check first.");
    expect(await cli(0, "change", "coin-cave", "coin-keeper", "--name", "Gold keeper")).toBe(
      `gold-keeper · Gold keeper · Not a secret · Not finished\n  ${how}\nIts code changed from coin-keeper to gold-keeper.\n`,
    );
    // A new one and a code that isn't there are refused at once, even with the code typed, and nothing says it can't be brought back.
    typed = "gold-keeper\n";
    expect(await cli(1, "retire", "coin-cave", "gold-keeper")).toBe(
      "Nobody can earn this one yet, so nothing was changed. Use remove to delete it.\n",
    );
    expect(await cli(1, "retire", "coin-cave", "gold-keepr")).toBe(
      "Your game has no achievement with that code, so nothing was changed.\n",
    );
    await cli(0, "change", "coin-cave", "gold-keeper", "--name", "Coin keeper");
    await sendGame(db.prisma, gameId, new Date(), whole);
    // Production takes none until Privacy covers them.
    if (COVERED_SINCE === null) {
      const drafts = () => db.prisma.achievementDraft.findMany({ where: { gameId } }),
        before = await drafts();
      Object.assign(root.auth, { production: true });
      try {
        expect(await cli(1, "send", "coin-cave", "coin-keeper")).toBe(
          "You can't send achievements for a check yet. What you made is saved.\n",
        );
      } finally {
        Object.assign(root.auth, { production: false });
      }
      expect(await drafts()).toEqual(before);
    }
    expect(await cli(0, "send", "coin-cave", "coin-keeper")).toBe(
      `coin-keeper · Coin keeper · Not a secret · Not finished\n  ${how}\nNow: Waiting for a check\n${asked}`,
    );
    const { id: waits } = await db.prisma.achievementDraft.findFirstOrThrow({ where: { gameId, state: "waiting" } });
    await sendBack(waits, 1, "Say which level it is in.");
    expect(await cli(0, "coin-cave")).toBe(
      `coin-keeper · Coin keeper · Not a secret · Sent back\n  ${how}\n  Why we sent it back: Say which level it is in.\n`,
    );
    await cli(0, "send", "coin-cave", "coin-keeper");
    await accept(waits, 2);
    const out = `coin-keeper · Coin keeper · Not a secret · Live\n  ${how}\n  New, so no number yet\n`;
    expect(await cli(0, "coin-cave")).toBe(out);
    expect(await cli(0, "change", "coin-cave", "coin-keeper", "--secret", "yes")).toBe(
      out + `  Your change: Coin keeper · Secret · Not finished\n  ${how}\n`,
    );
    // Whoever is asked for the code hears that the change goes too, and only while there is one.
    expect(await cli(1, "retire", "coin-cave", "coin-keeper")).toContain(
      "you can't bring it back. Your change to it is deleted too. Type its code (coin-keeper)",
    );
    expect(await cli(0, "remove", "coin-cave", "coin-keeper")).toBe("Deleted. What players can earn stays.\n");
    expect(await cli(1, "remove", "coin-cave", "coin-keeper")).toContain("There's no change to delete.");
    for (typed of ["", "yes\n"])
      expect(await cli(1, "retire", "coin-cave", "coin-keeper")).toMatch(
        /you can't bring it back\. Type its code \(coin-keeper\)[^]*nothing was changed/,
      );
    expect(await cli(0, "coin-cave")).toBe(out);
    typed = "coin-keeper\n";
    expect(await cli(0, "retire", "coin-cave", "coin-keeper")).toBe(out.replace("Live", "Retired"));
    // Once more asks nothing and changes nothing.
    typed = "";
    expect(await cli(0, "retire", "coin-cave", "coin-keeper")).toBe(out.replace("Live", "Retired"));
  } finally {
    await server.stop(true);
  }
  await refusal(
    jsonRequest(url + "/coin-keeper/state", "POST", { action: "send" }, authorization),
    409,
    "This one is retired, so it can't change.",
  );
  for (const action of ["put-back", undefined])
    await refusal(
      jsonRequest(url + "/coin-keeper/state", "POST", { action }, authorization),
      400,
      "That didn't work. Try again.",
    );
  const other = await computer(await createUser(db.prisma));
  for (const request of [
    new Request(url, { headers: { authorization: other } }),
    jsonRequest(url, "POST", { name: "Win" }, other),
    jsonRequest(url + "/coin-keeper", "PATCH", { name: "Win" }, other),
    jsonRequest(url + "/coin-keeper", "DELETE", {}, other),
    ...["retire", "send"].map(action => jsonRequest(url + "/coin-keeper/state", "POST", { action }, other)),
  ])
    await refusal(request, 404, "We can't find that game.");
  const answer = await dispatch(new Request(url, { headers: { authorization } }));
  expect((await answer.json()).achievements).toMatchObject([{ code: "coin-keeper", state: "retired", change: null }]);
}, 60000);

it("writes a language from the terminal, sends it, and takes it off once it is on the page", async () => {
  const owner = await createUser(db.prisma),
    authorization = await computer(owner),
    url = apiUrl + "games/fog-cave/languages";
  await dispatch(jsonRequest(apiUrl + "games", "POST", { name: "Fog Cave" }, authorization));
  const { id: gameId } = await db.prisma.game.findUniqueOrThrow({ where: { slug: "fog-cave" } });
  const server = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch: dispatch });
  async function cli(exit: number, ...command: string[]) {
    const child = Bun.spawn(["node", BIN, "languages", ...command], {
      env: {
        PATH: process.env.PATH,
        RUKEN_URL: "http://localhost:" + server.port,
        RUKEN_KEY: authorization.slice("Bearer ".length),
      },
      stdout: "pipe",
      stderr: "pipe",
      timeout: 12000,
    });
    const [code, out, err] = await Promise.all([
      child.exited,
      new Response(child.stdout).text(),
      new Response(child.stderr).text(),
    ]);
    expect(code, err).toBe(exit);
    return exit ? err : out;
  }
  const row = (state: string, left: string) => `fr · Français · ${state}\n  ${left}\n`;
  try {
    expect(await cli(0, "fog-cave")).toBe("Your game's page is only in English.\n");
    expect(await cli(1, "add", "fog-cave", "fr")).toContain("Say what it's about first.");
    await sendGame(db.prisma, gameId, new Date(), { ...whole, about: "Find the light." });
    expect(await cli(1, "add", "fog-cave", "en")).toContain("Pick a language from the list.");
    expect(await cli(0, "add", "fog-cave", "fr")).toBe(row("Not finished", "1 line to write"));
    expect(await cli(1, "translate", "fog-cave", "fr")).toContain(
      "Our AI doesn't translate yet. Write the lines yourself.",
    );
    expect(await cli(1, "looks-right", "fog-cave", "fr", "1")).toContain("Write this line first.");
    expect(await cli(1, "send", "fog-cave", "fr")).toContain("1 line left to look at.");
    expect(await cli(1, "say", "fog-cave", "fr", "2", "Non")).toContain("no line with that number");
    expect(await cli(0, "say", "fog-cave", "fr", "1", "Trouve la lumière.")).toBe(
      "Find the light.\n  Trouve la lumière.\n" + row("Not finished", "1 line, all looked at"),
    );
    expect(await cli(0, "send", "fog-cave", "fr")).toBe(
      row("Not finished", "1 line, all looked at") +
        "1. Find the light.\n   Trouve la lumière.\nNow: Waiting for a check\nWe'll tell you in your Studio inbox when it's checked.\n",
    );
    const { id } = await db.prisma.languageDraft.findFirstOrThrow({ where: { gameId, state: "waiting" } });
    await accept(id, 1);
    expect(await cli(0, "fog-cave")).toBe(row("On your page", "1 line, all looked at"));
    expect(await cli(1, "remove", "fog-cave", "fr")).toContain("Take the language off your page instead.");
    expect(await cli(0, "take-off", "fog-cave", "fr")).toBe(row("Not finished", "1 line, all looked at"));
    expect(await cli(0, "remove", "fog-cave", "fr")).toBe("Deleted. What players read stays.\n");
  } finally {
    await server.stop(true);
  }
  await refusal(jsonRequest(url + "/fr/send", "POST", {}, authorization), 404, "Your game isn't in that language yet.");
  const other = await computer(await createUser(db.prisma));
  for (const request of [
    new Request(url, { headers: { authorization: other } }),
    jsonRequest(url, "POST", { language: "fr" }, other),
    jsonRequest(url + "/fr", "PATCH", { from: "Find the light." }, other),
    jsonRequest(url + "/fr", "DELETE", {}, other),
    jsonRequest(url + "/fr/take-off", "POST", {}, other),
  ])
    await refusal(request, 404, "We can't find that game.");
}, 60000);

async function socialCommands(
  game: string,
  key: string,
  env: NodeJS.ProcessEnv,
  call: (name: string, args: object, error?: boolean) => Promise<string>,
) {
  const { id: gameId } = await db.prisma.game.findUniqueOrThrow({ where: { slug: game } });
  const data = { gameId, userId: await createUser(db.prisma), madeAt: new Date(), changedAt: new Date() };
  const { id: review } = await db.prisma.playerReview.create({
    data: { ...data, stars: 4, playedSeconds: 905, words: "Good race" },
  });
  const { id: talk } = await db.prisma.talk.create({ data: { ...data, title: "Shortcuts", body: key } });
  async function cli(...args: string[]) {
    const child = Bun.spawn(["node", BIN, ...args], { env, stdout: "pipe", stderr: "pipe" });
    const [code, out, err] = await Promise.all([
      child.exited,
      new Response(child.stdout).text(),
      new Response(child.stderr).text(),
    ]);
    expect(out + err).not.toContain(key);
    expect(code, err).toBe(0);
    return out;
  }
  expect(await cli("reviews", game)).toContain(review);
  expect(await cli("reviews", "answer", game, review, "Thank", "you")).toContain("saved");
  expect(await cli("reviews", "report", game, review, "other", "--note", "Look here")).toContain("reported");
  expect(await cli("talks", game)).toContain("[redacted]");
  expect(await cli("talks", "start", game, "Tips", "--body", "Go left")).toContain("started");
  expect(await cli("talks", "pin", game, talk)).toContain("Pinned");
  expect(await cli("talks", "close", game, talk, "on")).toContain("Closed");
  expect(await cli("talks", "report", game, talk, "scam")).toContain("reported");
  expect(await call("list_reviews", { game })).toContain("Thank you");
  await call("answer_review", { game, review, words: "Thanks again" });
  await call("report_review", { game, review, reason: "other" });
  const list = await call("list_talks", { game });
  expect(list).toContain("Go left");
  expect(list).toContain("[redacted]");
  await call("start_talk", { game, title: "More tips" });
  await call("pin_talk", { game, talk, on: false });
  await call("close_talk", { game, talk, on: false });
  await call("report_talk", { game, talk, reason: "other", note: "Private note" });
  await call("unknown_tool", { game }, true);
  await call("pin_talk", { game, talk, on: "off" }, true);
  await call("list_reviews", { game, extra: key }, true);
  await call("answer_review", { game, review }, true);
  expect(await db.prisma.talk.findUnique({ where: { id: talk } })).toMatchObject({ closedAt: null, pinnedAt: null });
}

it("adds a version players pick from the terminal, with its own .zip and answers, and sends it for a check", async () => {
  const owner = await createUser(db.prisma),
    authorization = await computer(owner);
  await dispatch(jsonRequest(apiUrl + "games", "POST", { name: "Bat Cave" }, authorization));
  const { id: gameId } = await db.prisma.game.findUniqueOrThrow({ where: { slug: "bat-cave" } }),
    dir = mkdtempSync(join(tmpdir(), "ruken-picks-")),
    zip = join(dir, "bats.zip");
  writeFileSync(zip, await zipOf([{ path: "index.html", content: "<h1>Bats</h1>", deflate: true }]));
  const server = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch: dispatch });
  let typed = "";
  async function cli(exit: number, ...command: string[]) {
    const child = Bun.spawn(["node", BIN, "picks", ...command], {
      env: {
        PATH: process.env.PATH,
        RUKEN_URL: "http://localhost:" + server.port,
        RUKEN_KEY: authorization.slice("Bearer ".length),
      },
      stdin: new TextEncoder().encode(typed),
      stdout: "pipe",
      stderr: "pipe",
      timeout: 12000,
    });
    const [code, out, err] = await Promise.all([
      child.exited,
      new Response(child.stdout).text(),
      new Response(child.stderr).text(),
    ]);
    expect(code, err).toBe(exit);
    return exit ? err : out;
  }
  const mild = {
    fighting: "none",
    scary: "none",
    language: "none",
    drugs: "none",
    nudity: "none",
    gambling: "none",
    jokes: "none",
    lootBoxes: "none",
  };
  const said = "classic-version · Classic version · For everyone · ";
  try {
    expect(await cli(0, "bat-cave")).toContain("Everyone plays the same version.");
    expect(await cli(1, "add", "bat-cave", "Classic version", "--says", "The first levels")).toContain(
      "Say who it's for.",
    );
    expect(await cli(0, "add", "bat-cave", "Classic version", "--says", "The first levels", "--grown-ups", "no")).toBe(
      said +
        "Not sent yet\n  The first levels\n  No files yet · Doesn't say what's in it yet\n  Add its files.\n  Say what's in it.\n  Get your game on Ruken first.\n",
    );
    expect(await cli(1, "files", "bat-cave", "no-such-one", zip)).toContain("We can't find that version.");
    expect(await cli(0, "files", "bat-cave", "classic-version", zip)).toContain("  bats.zip · ");
    expect(await cli(1, "content", "bat-cave", "classic-version", "none")).toContain("must be a JSON object");
    expect(
      await cli(1, "content", "bat-cave", "classic-version", JSON.stringify({ ...mild, nudity: "sex_or_nudity" })),
    ).toContain("this version is for everyone");
    expect(await cli(0, "content", "bat-cave", "classic-version", JSON.stringify(mild), "--note", "Bats")).toContain(
      "bats.zip · All Ages",
    );
    expect(await cli(1, "send", "bat-cave", "classic-version")).toBe("You can send it once your game is on Ruken.\n");
    await sendGame(db.prisma, gameId, new Date(), whole);
    const { pendingPullId } = await db.prisma.game.findUniqueOrThrow({ where: { id: gameId } });
    await db.prisma.game.update({
      where: { id: gameId },
      data: { state: "live", livePullId: pendingPullId, pendingPullId: null, pendingSince: null },
    });
    expect(await cli(0, "send", "bat-cave", "classic-version")).toBe(
      said + `Our team is looking\n  The first levels\n  bats.zip · All Ages\n${asked}`,
    );
    expect(await cli(0, "change", "bat-cave", "classic-version", "--says", "The oldest levels")).toContain(
      "Not sent yet\n  The oldest levels",
    );
    for (typed of ["", "yes\n"])
      expect(await cli(1, "throw-away", "bat-cave", "classic-version")).toContain("nothing was changed");
    typed = "classic-version\n";
    expect(await cli(0, "throw-away", "bat-cave", "classic-version")).toBe(
      "Thrown away. Nobody can play it any more.\n",
    );
    expect(await cli(0, "bat-cave")).toContain("Everyone plays the same version.");
  } finally {
    await server.stop(true);
    rmSync(dir, { recursive: true });
  }
}, 60_000);

it("scopes social reads and reports, checks age, and replays commands before counting limits", async () => {
  const makerUserId = await createUser(db.prisma),
    author = await createUser(db.prisma);
  const authorization = await computer(makerUserId);
  const base = apiUrl + "games/social-one/";
  for (const path of ["reviews?cursor=bad", "talks?sort=no", "talks?offset=-1", "talks?offset=1.5"]) {
    expect((await dispatch(new Request(base + path))).status).toBe(400);
  }
  async function fixture(slug: string, publicId: string) {
    const { id: gameId } = await db.prisma.game.create({
      data: {
        makerUserId,
        slug,
        publicId,
        name: slug,
        ageRating: "age_3",
      },
    });
    const pull = await db.prisma.gamePull.create({
      data: {
        id: slug,
        gameId,
        commitSha: "a".repeat(40),
        fileCount: 1,
        totalBytes: 1,
        pulledAt: new Date(),
        connectHosts: [],
      },
    });
    await db.prisma.game.update({
      where: { id: gameId },
      data: {
        state: "live",
        livePullId: pull.id,
        oneLine: "Play a game.",
        repoFullName: "games/test",
        playsOn: "computer_only",
      },
    });
    const data = { gameId, userId: author, madeAt: new Date(), changedAt: new Date() };
    const review = await db.prisma.playerReview.create({ data: { ...data, stars: 4, playedSeconds: 910 } });
    const talk = await db.prisma.talk.create({ data: { ...data, title: "Hello" } });
    return { review: review.id, talk: talk.id, gameId };
  }
  // A malformed command must fail even before authentication.
  const malformed = jsonRequest(base + "talks", "POST", { title: "Hello" });
  malformed.headers.set("Idempotency-Key", "bad");
  expect((await dispatch(malformed)).status).toBe(400);
  const first = await fixture("social-one", "socialonea"),
    second = await fixture("social-two", "socialtwob");
  for (const [token, status] of [
    ["", 401],
    ["Bearer rk_" + "a".repeat(52), 401],
    [await computer(author), 404],
  ] as const) {
    const response = await dispatch(new Request(base + "talks", { headers: { authorization: token } }));
    expect(response.status).toBe(status);
  }
  const read = (path: string) => dispatch(new Request(base + path, { headers: { authorization } }));
  async function write(path: string, data: object, status: number, id: string = crypto.randomUUID()) {
    const request = jsonRequest(base + path, path === "talks" ? "POST" : "PUT", data, authorization);
    if (id) request.headers.set("Idempotency-Key", id);
    const response = await dispatch(request);
    expect(response.status).toBe(status);
    if (status === 429) expect(Number(response.headers.get("retry-after"))).toBeGreaterThan(0);
    const body = await response.json();
    if (status !== 200) expect(body.problem).toBeString();
    return body;
  }
  const report = { reason: "other", note: "Private note" };
  await write(`reviews/${second.review}/report`, report, 404);
  await write(`talks/${second.talk}/report`, report, 404);
  await write(`reviews/${second.review}/answer`, { words: "Hello" }, 404);
  await write(`talks/${second.talk}/pin`, { on: true }, 404);
  await write(`reviews/${first.review}/report`, report, 200);
  await write(`talks/${first.talk}/report`, report, 200);
  expect(await db.prisma.reviewReport.count({ where: { reviewId: first.review, note: report.note } })).toBe(1);
  expect(await db.prisma.talkReport.count({ where: { talkId: first.talk, note: report.note } })).toBe(1);
  await write(`reviews/${first.review}/answer`, { words: "" }, 400);
  await write(`talks/${first.talk}/closed`, { on: "yes" }, 400);
  await write(`talks/${first.talk}/report`, { reason: "unknown" }, 400);
  await write("talks", { title: " ", body: "Missing title" }, 400);
  for (const path of ["reviews", "talks?sort=newest&offset=0"]) {
    const response = await read(path);
    expect(response.status).toBe(200);
    const text = await response.text();
    for (const privateField of [makerUserId, "reporter", "userId", report.note])
      expect(text).not.toContain(privateField);
  }
  const topic = { title: "Hello" },
    id = crypto.randomUUID();
  for (const invalid of ["", "bad"]) await write("talks", topic, 400, invalid);
  const own = await write("talks", topic, 200, id);
  await write(`talks/${own.id}/report`, report, 403);
  await write("talks", { title: "Changed" }, 409, id);
  for (let n = 0; n < 4; n++) await write("talks", topic, 200);
  await write("talks", topic, 429);
  expect(await write("talks", topic, 200, id)).toEqual(own);
  await db.prisma.game.update({ where: { id: first.gameId }, data: { ageRating: "age_16" } });
  expect((await read("talks")).status).toBe(404);
  expect((await read("reviews")).status).toBe(404);
  await db.prisma.user.update({ where: { id: makerUserId }, data: { adultOn: new Date(0) } });
  expect((await read("talks")).status).toBe(200);
});

it("refuses a suspended maker's key on every address, and takes the same key again after a lift", async () => {
  const id = "suspended-maker",
    key = "rk_" + "s".repeat(52),
    authorization = "Bearer " + key;
  await db.prisma.user.create({
    data: {
      id,
      name: "Paused",
      email: "paused@test.ruken.invalid",
      makerPage: { create: { name: "Paused", handle: "paused.one", oneLine: "Before", listed: true } },
      computerKeys: { create: { name: "Laptop", keyHash: sha256(key), createdAt: new Date(), lastUsedAt: new Date() } },
    },
  });
  const url = "http://localhost/api/v1/";
  const read = async () => (await dispatch(new Request(url + "me", { headers: { authorization } }))).status;
  const write = async () =>
    (await dispatch(jsonRequest(url + "page", "PATCH", { oneLine: "After" }, authorization))).status;
  expect(await read()).toBe(200);
  const press = { ...pressBy("lead"), job: "lead" as const },
    rows = standing(db.prisma),
    hold = crypto.randomUUID();
  expect(await rows.hold(id, press, { id: hold, reason: "scam", days: 7, note: null })).toMatchObject({
    until: expect.any(Date),
  });

  const open = new Set(["POST /api/v1/sign-in/start", "POST /api/v1/sign-in/finish"]);
  const kept = routes.filter(
    ({ method, pattern }) => pattern.pathname.startsWith("/api/v1/") && !open.has(method + " " + pattern.pathname),
  );
  expect(kept.length).toBeGreaterThan(40);
  // An address of each shape its checks let through, so what refuses it is the key.
  const named: Record<string, string> = {
    game: "any-game",
    shape: "upright",
    n: "0",
    part: "age",
    handle: "paused.one",
    id: "a".repeat(24),
    review: "a".repeat(24),
    talk: "a".repeat(24),
    thread: "a".repeat(24),
    owner: "any",
    repo: "any",
  };
  for (const { method, pattern } of kept) {
    const address = "http://localhost" + pattern.pathname.replace(/:(\w+)/g, (_, name: string) => named[name]!);
    const request =
      method === "GET" || method === "DELETE"
        ? new Request(address, { method, headers: { authorization } })
        : jsonRequest(address, method!, {}, authorization);
    request.headers.set("Idempotency-Key", crypto.randomUUID());
    const response = await dispatch(request);
    expect([response.status, await response.json()], method + " " + address).toEqual([
      401,
      { problem: COMPUTER_WORDS.signInAgain },
    ]);
  }
  expect(await write()).toBe(401);
  expect(await db.prisma.makerPage.findUniqueOrThrow({ where: { userId: id } })).toMatchObject({ oneLine: "Before" });

  expect(await rows.lift(id, press, { holds: [hold] })).toEqual({ until: null });
  expect([await read(), await write()]).toEqual([200, 200]);
  expect(await db.prisma.makerPage.findUniqueOrThrow({ where: { userId: id } })).toMatchObject({ oneLine: "After" });
}, 30_000);

it("takes one answer at a time for a live game from before the questions, and says which is left", async () => {
  const owner = await createUser(db.prisma),
    authorization = await computer(owner);
  const { id: gameId } = await db.prisma.game.create({
    data: { makerUserId: owner, slug: "old-floor", publicId: "oldfloorab", name: "Old Floor", ageRating: "age_3" },
  });
  const pull = await db.prisma.gamePull.create({
    data: {
      id: "old-floor",
      gameId,
      commitSha: "1".repeat(40),
      fileCount: 1,
      totalBytes: 1,
      pulledAt: new Date(),
      connectHosts: [],
    },
  });
  await db.prisma.game.update({
    where: { id: gameId },
    data: {
      state: "live",
      livePullId: pull.id,
      oneLine: "Climb.",
      repoFullName: "games/test",
      playsOn: "computer_only",
    },
  });
  const game = async (method = "GET", json?: object) => {
    const url = apiUrl + "games/old-floor";
    const answer = await dispatch(
      json ? jsonRequest(url, method, json, authorization) : new Request(url, { headers: { authorization } }),
    );
    return { status: answer.status, body: await answer.json() };
  };
  expect((await game()).body).toMatchObject({ plays: ["gamepad"], players: [], offline: null });
  expect(await game("PATCH", { plays: ["touch", "keyboard_mouse"] })).toMatchObject({
    status: 200,
    body: {
      plays: ["gamepad", "touch", "keyboard_mouse"],
      players: [],
      offline: null,
      waitsForReview: false,
      missing: expect.arrayContaining(["players", "offline"]),
    },
  });
  expect(await game("PATCH", { players: ["alone"] })).toMatchObject({
    status: 200,
    body: { players: ["alone"], offline: null },
  });
  const last = await game("PATCH", { offline: true });
  expect(last).toMatchObject({
    status: 200,
    body: { plays: ["gamepad", "touch", "keyboard_mouse"], players: ["alone"], offline: true },
  });
  expect(last.body.missing).not.toContain("offline");
  // Players keep what they had until a person has looked at it.
  expect(await db.prisma.game.findUniqueOrThrow({ where: { id: gameId } })).toMatchObject({
    controls: ["gamepad"],
    playerModes: [],
    playsOffline: null,
  });
  expect((await game("PATCH", { players: [] })).status).toBe(400);
  // A new banner alone never takes half-given facts to a person.
  await db.prisma.game.update({ where: { id: gameId }, data: { heldAnswers: {} } });
  expect((await game("PATCH", { plays: ["touch"] })).status).toBe(200);
  const url = apiUrl + "games/old-floor",
    bytes = await pngFile({ width: 1920, height: 640 });
  const put = await dispatch(
    new Request(url + "/look/banner", {
      method: "PUT",
      body: Buffer.from(bytes),
      headers: { authorization, "content-type": "image/png", "content-length": String(bytes.length) },
    }),
  );
  expect(put.status, await put.clone().text()).toBe(200);
  expect(await db.prisma.game.findUniqueOrThrow({ where: { id: gameId } })).toMatchObject({
    pendingSince: null,
    pendingPullId: null,
    heldBannerKey: expect.any(String),
  });
  expect((await game("PATCH", { players: ["alone"] })).status).toBe(200);
  expect((await game("PATCH", { offline: true })).status).toBe(200);
  // Pictures that wait count, and one that takes another's place adds none.
  const added = async (...positions: number[]) => {
    for (const position of positions)
      await db.prisma.gameHeldPicture.create({
        data: {
          gameId,
          position,
          key: "pictures/oldfloorab/" + String(position).repeat(16) + ".png",
          contentType: "image/png",
          bytes: 1,
          alt: "A floor",
        },
      });
  };
  await added(0, 1);
  expect((await game()).body.missing).toContain("pictures");
  await added(2);
  expect((await game()).body.missing).not.toContain("pictures");
  // Once sent, what waits stays whole until a person has looked at it.
  const clip = (at: string, encodedAt: Date | null) => ({
    gameId,
    shape: "wide" as const,
    position: 0,
    key: `clips/oldfloorab/wide-${at.repeat(16)}.mp4`,
    contentType: "video/mp4",
    bytes: 1,
    durationMs: 20_000,
    ladder: encodedAt ? [360] : [],
    encodedAt,
  });
  await db.prisma.gameHeldClip.create({ data: clip("b", new Date()) });
  await db.prisma.game.update({ where: { id: gameId }, data: { pendingSince: new Date() } });
  const drop = async (path: string) =>
    (await dispatch(new Request(url + path, { method: "DELETE", headers: { authorization } }))).status;
  expect(await drop("/pictures/1")).toBe(400);
  expect(await drop("/waiting/wide")).toBe(400);
  await added(3);
  expect(await drop("/pictures/1")).toBe(200);
  await db.prisma.gameClip.create({ data: clip("c", new Date()) });
  expect(await drop("/waiting/wide")).toBe(200);
  expect(await db.prisma.game.findUniqueOrThrow({ where: { id: gameId } })).toMatchObject({
    pendingSince: expect.any(Date),
  });
  await db.prisma.game.update({ where: { id: gameId }, data: { pendingSince: null } });
  // A rating that says something else than the answers leaves the content to answer again.
  expect(
    (await game("PATCH", { content: Object.fromEntries(Object.keys(CONTENT).map(topic => [topic, "none"])) })).status,
  ).toBe(200);
  expect((await game()).body.missing).not.toContain("content");
  expect((await game("PATCH", { ageRating: "age_12" })).body.missing).toContain("content");
  await db.prisma.game.update({
    where: { id: gameId },
    data: { heldAgeRating: null, heldContentMarks: [], heldBannerKey: null },
  });
  // Online needs to say where, also while the rest is blank.
  await db.prisma.game.update({ where: { id: gameId }, data: { heldAnswers: {} } });
  expect((await game("PATCH", { players: ["online"] })).status).toBe(400);

  // The same from the terminal, which says what is left as it goes.
  const server = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch: dispatch });
  const cli = async (...command: string[]) => {
    const child = Bun.spawn(["node", BIN, ...command], {
      env: {
        PATH: process.env.PATH,
        RUKEN_URL: "http://localhost:" + server.port,
        RUKEN_KEY: authorization.slice("Bearer ".length),
      },
      stdout: "pipe",
      stderr: "pipe",
      timeout: 12000,
    });
    const [out, err] = await Promise.all([new Response(child.stdout).text(), new Response(child.stderr).text()]);
    return { code: await child.exited, out, err };
  };
  try {
    expect((await cli("set", "old-floor", "plays")).out).toBe(
      "Now: gamepad\nPick from: gamepad, touch, keyboard_mouse\n" +
        "Name all you want, with commas between them: npx @ruken/cli set old-floor plays gamepad,touch\n",
    );
    const saved = "Saved. See Old Floor with: npx @ruken/cli game old-floor\nStill to answer before you can send it:\n";
    const first = await cli("set", "old-floor", "plays", "touch,keyboard_mouse");
    expect(first).toMatchObject({ code: 0, err: "" });
    expect(first.out).toStartWith(saved);
    expect(first.out).toContain(
      "  npx @ruken/cli set old-floor players alone\n  npx @ruken/cli set old-floor offline yes or no\n",
    );
    expect((await cli("set", "old-floor", "players", "alone")).out).not.toContain("old-floor players");
    expect((await cli("set", "old-floor", "offline", "yes")).out).not.toContain("old-floor offline");
    expect((await cli("set", "old-floor", "content", "fighting=cartoon")).out).toEndWith("Who it is for: 3+\n");
    expect((await cli("set", "old-floor", "content", "fighting=lots")).err).toContain(
      "  fighting: none, cartoon, realistic, blood\n",
    );
    expect((await game()).body).toMatchObject({
      plays: ["gamepad", "touch", "keyboard_mouse"],
      players: ["alone"],
      offline: true,
      content: { fighting: "cartoon", scary: "none" },
    });
    // Players have it without the rest already, so one change goes by itself. The game's files stay where they are.
    await db.prisma.gameHeldPicture.deleteMany({ where: { gameId } });
    await db.prisma.gameHeldClip.deleteMany({ where: { gameId } });
    expect((await cli("game", "old-floor")).out).toEndWith(
      "What you change can go for review by itself. New files also need:\n" +
        "  npx @ruken/cli set old-floor madeWith custom_web, godot, unity, unreal, gamemaker, bevy or other\n" +
        '  npx @ruken/cli pictures add old-floor <file>, until it has 3\n  npx @ruken/cli set old-floor about "What players do in it"\n  npx @ruken/cli set old-floor kind <value>\n',
    );
    await db.prisma.game.update({
      where: { id: gameId },
      data: { repoFullName: "preview-maker/sample-game", heldAnswers: {}, heldAgeRating: null, heldContentMarks: [] },
    });
    await db.prisma.gitHubInstallation.create({
      data: {
        userId: owner,
        installationId: 1n,
        accountLogin: "preview-maker",
        repositories: {
          create: ["sample-game", "star-quest"].map(name => ({
            fullName: "preview-maker/" + name,
            defaultBranch: "main",
          })),
        },
      },
    });
    await db.prisma.makerAgreement.create({
      data: { userId: owner, version: MAKER_AGREEMENT_VERSION, acceptedAt: new Date() },
    });
    await cli("set", "old-floor", "plays", "touch");
    expect(await cli("update", "old-floor")).toMatchObject({
      code: 1,
      err: expect.stringContaining("Next: npx @ruken/cli set old-floor players alone"),
    });
    await cli("set", "old-floor", "players", "alone");
    await cli("set", "old-floor", "offline", "yes");
    expect(await cli("update", "old-floor")).toMatchObject({
      code: 0,
      err: "",
      out: expect.stringContaining("What you changed in Old Floor waits for review"),
    });
    expect(await db.prisma.game.findUniqueOrThrow({ where: { id: gameId } })).toMatchObject({
      pendingSince: expect.any(Date),
      pendingPullId: pull.id,
      about: null,
      madeWith: null,
    });
    // Nothing new takes its place while the rest is blank: not from GitHub, not as a .zip, and not as a copy for new websites.
    const waiting = await db.prisma.game.findUniqueOrThrow({ where: { id: gameId } }),
      refused = { code: 1, err: expect.stringContaining("Add at least three pictures.") };
    const dir = mkdtempSync(join(tmpdir(), "ruken-floor-")),
      zip = join(dir, "floor.zip");
    writeFileSync(zip, await zipOf([{ path: "index.html", content: "<p>Up" }]));
    expect(await cli("files", "old-floor", "preview-maker/star-quest")).toMatchObject(refused);
    expect(await cli("files", "old-floor", "preview-maker/sample-game")).toMatchObject(refused);
    expect(await cli("files", "old-floor", zip)).toMatchObject(refused);
    expect(await cli("set", "old-floor", "websites", "far.test")).toMatchObject({
      code: 1,
      err: "Answer every question first.\n",
    });
    rmSync(dir, { recursive: true });
    expect(await db.prisma.game.findUniqueOrThrow({ where: { id: gameId } })).toEqual(waiting);
    expect(await db.prisma.gamePull.count({ where: { gameId } })).toBe(1);
    // With nothing waiting they come in unsent, and a new banner doesn't take them along.
    await db.prisma.game.update({
      where: { id: gameId },
      data: { pendingSince: null, pendingPullId: null, heldAnswers: {} },
    });
    expect(await cli("files", "old-floor", "preview-maker/star-quest")).toMatchObject({ code: 0 });
    const banner = () =>
      dispatch(
        new Request(url + "/look/banner", {
          method: "PUT",
          body: Buffer.from(bytes),
          headers: { authorization, "content-type": "image/png", "content-length": String(bytes.length) },
        }),
      );
    expect((await banner()).status).toBe(200);
    expect(await db.prisma.game.findUniqueOrThrow({ where: { id: gameId } })).toMatchObject({
      pendingSince: null,
      pendingPullId: expect.not.stringContaining(pull.id),
      heldBannerKey: expect.any(String),
    });
  } finally {
    await server.stop(true);
  }
}, 30_000);
