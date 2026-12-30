import { afterAll, beforeAll, expect, it, spyOn } from "bun:test";
import { PrismaPg } from "@prisma/adapter-pg";
import * as githubAdapter from "../../../src/features/gamefiles/github.ts";
import { GAMES, seed, STUDIO_GAMES } from "../../../scripts/seed-preview.ts";
import { createGames, gamesRepository, ownGameOr404 } from "../../../src/features/games/games.ts";
import { gameFilesOf, gameFilesRepository, pullGame, type GitHub } from "../../../src/features/gamefiles/gamefiles.ts";
import { fakeGitHub, outsideRepo, previewConnection, sampleRepo } from "../../../src/features/gamefiles/fake-github.ts";
import { GET as start } from "../../../src/routes/make/github/+server.ts";
import { GET as finish } from "../../../src/routes/make/github/callback/+server.ts";
import { POST as answer } from "../../../src/routes/api/make/[game]/answers/+server.ts";
import { POST as send } from "../../../src/routes/api/make/[game]/send/+server.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { PrismaClient } from "../../support/generated/prisma/client.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { headerFor, tarGz } from "../../support/tar.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

let database: TestDatabase;
const clock = new TestClock("2026-12-18T16:00:00Z");
const userId = "seed-maker-pixel";
const game = GAMES[0];
const root = {
  github: null,
  auth: { baseURL: "https://example.test", production: false, secret: "synthetic" },
  files: new MemoryFileStore(),
};
const locals = { root, viewer: { userId }, person: { userId } };
const request = async (work: () => Promise<void>) =>
  databasePerRequest(
    () => database.prisma,
    () => {},
  )({
    event: {} as never,
    resolve: async () => {
      await work();
      return new Response();
    },
  });
beforeAll(async () => {
  database = await startTestDatabase();
  await seed(database.prisma as unknown as PrismaClient);
}, 60_000);
afterAll(async () => {
  await database?.stop();
});

it("ignores forged callback fields, replaces stale access, and rejects invalid state and codes", () =>
  request(async () => {
    const repo = gameFilesRepository();
    await repo.remember(userId, [
      { ...previewConnection, repositories: [{ fullName: "stale/game", defaultBranch: "main" }] },
    ]);
    const url = new URL("/make/github?game=my-game&install=1", root.auth.baseURL);
    const location = await Promise.resolve(start({ locals, url } as never)).then(
      () => "",
      e => String(e.location),
    );
    expect(location).toStartWith("/make/github/callback?code=preview&state=");
    const callback = new URL(location + "&installation_id=999&game=other&repo=another/game", url);
    for (const bad of [location.replace("preview", "wrong"), location + "x"]) {
      const response = await finish({ locals, url: new URL(bad, url) } as never);
      expect(await response.text()).toBe("GitHub didn't finish connecting. Try again.");
    }
    expect(await repo.repositories(userId)).toEqual([{ fullName: "stale/game", defaultBranch: "main" }]);
    await expect(finish({ locals, url: callback } as never)).rejects.toMatchObject({
      status: 303,
      location: "/make/my-game/files",
    });
    expect(await repo.repositories(userId)).toEqual(previewConnection.repositories);
    expect(await repo.installation(userId, sampleRepo)).toBe(1n);
    expect(await gameFilesOf(root).branchesOf(userId, sampleRepo)).toEqual(["main"]);
    await expect(gameFilesOf(root).branchesOf("seed-member-one", sampleRepo)).rejects.toMatchObject({ status: 403 });
  }));

const current = () => ownGameOr404(createGames(gamesRepository(database.prisma), clock), game.slug, userId);
const compressed = (parts: BlobPart[]) => new Blob(parts).stream().pipeThrough(new CompressionStream("gzip"));
function client(tarball: GitHub["tarball"]) {
  return { ...fakeGitHub(), tarball };
}
const archive = async (entries: Parameters<typeof tarGz>[0]) => new Blob([await tarGz(entries)]).stream();
const index = { path: "top/index.html", content: "ok" };
const link = (type: string) =>
  compressed([headerFor("top/index.html", 0, "0").slice(), headerFor("top/link", 0, type).slice()]);

it("records each refusal verbatim without a single R2 write, even when the bad file is last", async () => {
  const files = new MemoryFileStore();
  const puts = spyOn(files, "put");
  const streams = spyOn(files, "putStream");
  const repository = gameFilesRepository(database.prisma);
  const count = await database.prisma.gamePull.count();
  const cases: [GitHub["tarball"], string][] = [
    [() => archive([]), "We couldn't find that folder"],
    [() => archive([{ ...index, path: "top/nested/index.html" }]), "We couldn't find an index.html"],
    [async () => link("1"), "link is a link"],
    [async () => link("2"), "link is a link"],
    [
      () => archive([index, { path: "top/lfs", content: "version https://git-lfs.github.com/spec/v1\n" }]),
      "lfs is stored with Git LFS",
    ],
    [() => archive([index, { path: "top/%2e%2e/file", content: "" }]), "a name Ruken can't use"],
    [() => archive([index, { path: "top/%69ndex.html", content: "" }]), "a name Ruken can't use"],
    [
      () => archive([index, ...Array.from({ length: 1500 }, (_, i) => ({ path: "top/" + i, content: "" }))]),
      "1,501 files",
    ],
    // Reading stops at a file no game may have. A smaller one is read whole first, as an engine after it may allow it.
    [async () => compressed([headerFor("top/large", 200_000_001, "0").slice()]), "large is 201 MB"],
    [() => archive([{ ...index, content: '<script src="/main.js">' }]), "index.html asks for /main.js"],
  ];
  for (const [tarball, reason] of cases) {
    const target = await current();
    const result = await pullGame({ files, repository, github: client(tarball), clock }, target).then(
      () => "",
      e => String(e.message),
    );
    expect(result).toContain(reason);
    expect((await current()).pullProblem).toBe(result);
  }
  expect(puts).not.toHaveBeenCalled();
  expect(streams).not.toHaveBeenCalled();
  expect(await database.prisma.gamePull.count()).toBe(count);
}, 30_000);

it("downloads a small game once and writes buffered files", async () => {
  const files = new MemoryFileStore();
  const streams = spyOn(files, "putStream");
  const github = client(() => archive([index]));
  const tarballs = spyOn(github, "tarball");
  const repository = gameFilesRepository(database.prisma);
  const pull = await pullGame({ files, repository, github, clock }, await current());
  expect(tarballs).toHaveBeenCalledTimes(1);
  expect(streams).not.toHaveBeenCalled();
  expect(files.keys()).toEqual([`files/${game.publicId}/${pull.id}/index.html`]);
});

it.each(["valid", "refused"])(
  "keeps large file bodies out of Postgres for a %s pull",
  async outcome => {
    const valid = outcome === "valid";
    const db = new PrismaClient({
      adapter: new PrismaPg({ connectionString: database.url }),
      log: [{ emit: "event", level: "query" }],
    });
    const queries: string[] = [];
    let maxParams = 0;
    db.$on("query", event => {
      queries.push(event.query);
      maxParams = Math.max(maxParams, event.params.length);
    });
    try {
      const repository = gameFilesRepository(db as unknown as typeof database.prisma);
      const files = new MemoryFileStore();
      const streams = spyOn(files, "putStream");
      const puts = spyOn(files, "put");
      const github = client(() =>
        archive([
          { path: "top/big.bin", content: new Uint8Array(12_000_001) },
          valid ? index : { ...index, content: '<script src="/main.js">' },
        ]),
      );
      const tarballs = spyOn(github, "tarball");
      const result = pullGame({ files, repository, github, clock }, await current());
      if (valid) {
        expect(await result).toMatchObject({ totalBytes: 12_000_003 });
        expect(streams).toHaveBeenCalledTimes(2);
      } else {
        await expect(result).rejects.toThrow("index.html asks for /main.js");
        expect(puts).not.toHaveBeenCalled();
        expect(streams).not.toHaveBeenCalled();
        expect((await current()).pullProblem).toContain("index.html asks for /main.js");
      }
      expect(tarballs).toHaveBeenCalledTimes(valid ? 2 : 1);
      expect(queries.join(" ")).toContain("FOR UPDATE");
      expect(queries.join(" ")).not.toMatch(/CREATE TEMP|pg_temp|bytea/i);
      expect(maxParams).toBeLessThan(10_000);
    } finally {
      await db.$disconnect();
    }
  },
  30_000,
);

it("streams a large pull into normalized keys and matching rows, and leaves the live pointer alone", async () => {
  const files = new MemoryFileStore();
  const repository = gameFilesRepository(database.prisma);
  const gameBefore = await current();
  const script = new Uint8Array(12_000_001).fill(32);
  script.set(new TextEncoder().encode("serviceWorker.register('a')"), 64 * 1024 - 5);
  script.set(new TextEncoder().encode("https://beyond.test/"), 5_000_000);
  const github = client(() =>
    archive([index, { path: "top/js/cafe%CC%81.js", content: "ok" }, { path: "top/big.mjs", content: script }]),
  );
  const tarballs = spyOn(github, "tarball");
  const pull = await pullGame({ files, repository, github, clock }, gameBefore);
  expect(tarballs).toHaveBeenCalledTimes(2);
  const prefix = `files/${game.publicId}/${pull.id}/`;
  expect(files.keys()).toEqual(["index.html", "js/café.js", "big.mjs"].map(path => prefix + path));
  const rows = await repository.files(pull.id);
  expect(rows).toHaveLength(3);
  expect(rows[0]).toMatchObject({ contentType: "text/javascript; charset=utf-8", bytes: 12_000_001 });
  expect(await files.head(prefix + "big.mjs")).toMatchObject({ size: 12_000_001 });
  expect(await database.prisma.gamePull.findUnique({ where: { id: pull.id }, include: { scan: true } })).toMatchObject({
    fileCount: rows.length,
    totalBytes: BigInt(rows.reduce((n, file) => n + file.bytes, 0)),
    scan: { saidOffline: true, flags: ["service_worker", "scan_incomplete"], scannedAt: new Date(clock.epochMs()) },
  });
  expect(await repository.makerReport(userId, pull.id)).toEqual({
    fileCount: rows.length,
    totalBytes: pull.totalBytes,
    unlistedHosts: [],
  });
  expect(await repository.makerReport("seed-member-one", pull.id)).toBeNull();
  expect(await repository.staffScan(pull.id)).toMatchObject({ flags: ["service_worker", "scan_incomplete"] });
  expect(await current()).toMatchObject({
    livePullId: gameBefore.livePullId,
    pendingPullId: pull.id,
    pullProblem: null,
  });
}, 30_000);

it("refuses a stale pull and cleans its objects without disturbing earlier files", async () => {
  const target = await current();
  const files = new MemoryFileStore();
  const repository = gameFilesRepository(database.prisma);
  await files.put("files/other/index.html", new Uint8Array());
  await database.prisma.game.update({ where: { id: game.id }, data: { changedAt: new Date(0) } });
  await expect(pullGame({ files, repository, github: fakeGitHub(), clock }, target)).rejects.toMatchObject({
    status: 409,
  });
  expect(files.keys()).toEqual(["files/other/index.html"]);
});

it("pulls held files on the question and again on send, without blocking flagged versions", () =>
  request(async () => {
    const url = new URL("/api/make/" + game.slug + "/answers", root.auth.baseURL);
    const post = (route: typeof answer | typeof send, body: object) =>
      route({
        locals,
        params: { game: game.slug },
        url,
        request: new Request(url, { method: "POST", headers: { origin: url.origin }, body: JSON.stringify(body) }),
      } as never);
    const input = { question: "files", repoBranch: "main", madeWith: "custom_web" };
    expect((await post(answer, { ...input, repoFullName: "preview-maker/unfinished" })).status).toBe(400);
    expect((await current()).pullProblem).toContain("index.html");
    expect((await post(answer, { ...input, repoFullName: outsideRepo })).status).toBe(200);
    const { pendingPullId: first, pendingSince } = await current(),
      pulls = await database.prisma.gamePull.count(),
      stored = root.files.keys();
    // There is a newer commit when it is sent. The one that is here already isn't copied again.
    const newer = spyOn(githubAdapter, "githubOf").mockResolvedValue({
      ...fakeGitHub(),
      commitOf: async () => ({ sha: "c".repeat(40), title: "New", at: "2026-12-02T17:00:00Z" }),
    });
    // Staff close new games while the files are on their way: nothing is sent, and what was fetched goes.
    const put = root.files.put.bind(root.files),
      slow = spyOn(root.files, "put").mockImplementation(async (...file) => {
        const off = { off: true, why: "Too much at once", byId: userId, at: new Date() };
        await database.prisma.staffSwitch.upsert({
          where: { name: "new_games" },
          create: { name: "new_games", ...off },
          update: off,
        });
        return put(...file);
      });
    try {
      const refused = await post(send, {});
      expect([refused.status, await refused.json()]).toMatchObject([
        409,
        { problem: "Sending games is closed for a bit." },
      ]);
      expect(slow).toHaveBeenCalled();
    } finally {
      slow.mockRestore();
    }
    expect(await current()).toMatchObject({ pendingPullId: first, pendingSince });
    expect([await database.prisma.gamePull.count(), root.files.keys()]).toEqual([pulls, stored]);
    await database.prisma.staffSwitch.update({ where: { name: "new_games" }, data: { off: false } });
    expect((await post(send, {})).status).toBe(204);
    const after = await current();
    expect((await post(send, {})).status).toBe(204);
    expect((await current()).pendingPullId).toBe(after.pendingPullId);
    newer.mockRestore();
    expect(after.pendingPullId).not.toBe(first);
    expect(after.pendingSince).toBeInstanceOf(Date);
    expect(after.livePullId).toBe(game.pullId);
    expect(await database.prisma.gamePullScan.findUnique({ where: { pullId: after.pendingPullId! } })).toMatchObject({
      flags: ["unlisted_host", "offline_mismatch"],
      unlistedHosts: ["outside.example"],
    });
  }));

it.each(["waiting", "taken_down"] as const)("rejects send on a %s game before GitHub or storage", state =>
  request(async () => {
    const locked = state === "waiting" ? STUDIO_GAMES.find(g => g.state === "waiting")! : GAMES[3];
    const where = { id: locked.id };
    const before = await database.prisma.game.update({
      where,
      data: {
        state,
        repoFullName: sampleRepo,
        pullProblem: "previous problem",
        changedAt: new Date(1234),
      },
    });
    const url = new URL("/api/make/" + locked.slug + "/send", root.auth.baseURL);
    const github = spyOn(githubAdapter, "githubOf");
    const files = new MemoryFileStore();
    const puts = spyOn(files, "put");
    const streams = spyOn(files, "putStream");
    try {
      const response = await send({
        locals: { ...locals, root: { ...root, files } },
        url,
        params: { game: locked.slug },
        request: new Request(url, { method: "POST", headers: { origin: url.origin } }),
      } as never);
      expect(response.status).toBe(400);
      expect(await response.json()).toMatchObject({ problem: "That can't be changed right now." });
      expect(github).not.toHaveBeenCalled();
      expect(puts).not.toHaveBeenCalled();
      expect(streams).not.toHaveBeenCalled();
      expect(await database.prisma.game.findUnique({ where })).toMatchObject({
        state,
        changedAt: before.changedAt,
        pullProblem: before.pullProblem,
      });
    } finally {
      github.mockRestore();
    }
  }),
);
