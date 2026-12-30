// Sending a .zip and going back to an older version, through the addresses the Studio uses, on a real database.
import { afterAll, beforeAll, expect, it } from "bun:test";
import { GAMES, seed } from "../../../scripts/seed-preview.ts";
import { applyDecision, createGames, gamesRepository } from "../../../src/features/games/games.ts";
import { playRepository } from "../../../src/features/play/play.ts";
import type { VersionRow } from "../../../src/features/studio/versions/called.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { POST as answers } from "../../../src/routes/api/make/[game]/answers/+server.ts";
import { POST as send } from "../../../src/routes/api/make/[game]/send/+server.ts";
import { POST as state } from "../../../src/routes/api/make/[game]/state/+server.ts";
import { POST as useVersion } from "../../../src/routes/api/make/[game]/versions/+server.ts";
import { POST as newVersion } from "../../../src/routes/api/make/[game]/versions/new/+server.ts";
import { POST as startZip } from "../../../src/routes/api/make/[game]/zip/+server.ts";
import { DELETE as dropZip, POST as landZip } from "../../../src/routes/api/make/[game]/zip/[upload]/+server.ts";
import { PUT as sendPart } from "../../../src/routes/api/make/[game]/zip/[upload]/[piece=piece]/+server.ts";
import type { PrismaClient } from "../../support/generated/prisma/client.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { zipOf, type Zipped } from "../../support/zip.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

let database: TestDatabase;
const maker = "seed-maker-pixel",
  files = new MemoryFileStore(),
  games = createGames(gamesRepository());
const root = { files, github: null, auth: { baseURL: "https://example.test", production: false, secret: "synthetic" } };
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

type Route = (event: never) => Response | Promise<Response>;
async function call(
  route: Route,
  slug: string,
  {
    body,
    method = "POST",
    userId = maker,
    ...params
  }: {
    body?: object | Uint8Array<ArrayBuffer>;
    method?: string;
    userId?: string;
    upload?: string;
    piece?: string;
  } = {},
) {
  const url = new URL("https://example.test/"),
    bytes = body instanceof Uint8Array ? body : JSON.stringify(body ?? {});
  const response = await route({
    url,
    params: { game: slug, ...params },
    locals: { root, viewer: { userId } },
    request: new Request(url, {
      method,
      body: bytes,
      headers: { origin: url.origin, "content-length": String(bytes.length) },
    }),
  } as never);
  const said = await response.text();
  return { status: response.status, said, data: response.ok && said ? JSON.parse(said) : null };
}
async function upload(slug: string, entries: Zipped[], name = "moss.zip") {
  const zip = await zipOf(entries),
    { data } = await call(startZip, slug, { body: { name, size: zip.length } });
  expect((await call(sendPart, slug, { upload: data.id, piece: "0", body: zip, method: "PUT" })).status).toBe(204);
  return { id: data.id as string, answer: await call(landZip, slug, { upload: data.id }) };
}
const page = (text: string): Zipped => ({ path: "moss/index.html", content: text, deflate: true });
const read = (slug: string) => games.gameForMaker(slug, maker).then(game => game!);
const list = async (slug: string) =>
  (await games.versions(slug, maker)).map(({ label, name, state, ready }) => [label, name, state, ready]);
async function letIn(slug: string) {
  const { id, pendingPullId, changedAt } = await read(slug);
  await applyDecision(id, { decision: "accepted", state: "live", pullId: pendingPullId!, seen: changedAt });
}
const servedAs = async (slug: string) => {
  const { publicId, livePullId } = await read(slug);
  return new Response((await files.get(`files/${publicId}/${livePullId}/index.html`))?.body).text();
};

it("gives a new game its files from a .zip, and says what is wrong with one we can't use", () =>
  request(async () => {
    const { slug } = await games.createGame(maker, "Moss Zip");
    const { id, answer } = await upload(
      slug,
      [
        { path: "moss/" },
        page("<p>One"),
        { path: "moss/a.js", content: "fetch('https://far.test')" },
        { path: "__MACOSX/moss/._index.html", content: "x" },
        { path: "moss/.DS_Store", content: "x" },
      ],
      "Moss game.zip",
    );
    expect(answer).toMatchObject({ status: 200, data: { name: "Moss game.zip" } });
    const game = await read(slug),
      { publicId } = game;
    expect(game).toMatchObject({ zipName: "Moss game.zip", repoFullName: null, pullProblem: null, hasFiles: false });
    // Asked again because the answer got lost, it says the same, and nothing is unpacked twice. Only that is kept of what went up.
    expect(await call(landZip, slug, { upload: id })).toEqual(answer);
    expect(await database.prisma.gamePull.count({ where: { gameId: game.id } })).toBe(1);
    expect(files.keys().filter(key => key.startsWith("uploads/"))).toEqual([`uploads/${publicId}/${id}/info`]);
    expect(
      files
        .keys()
        .filter(key => key.startsWith(`files/${publicId}/`))
        .map(key => key.split("/").slice(3).join("/"))
        .sort(),
    ).toEqual(["a.js", "index.html"]);
    expect(
      (await call(answers, slug, { body: { question: "files", zip: true, madeWith: "godot", connectHosts: [""] } }))
        .status,
    ).toBe(200);
    expect((await read(slug)).hasFiles).toBe(true);

    // Which websites it uses is fixed with its files, so another list makes the same files again.
    await call(answers, slug, {
      body: { question: "files", zip: true, madeWith: "godot", connectHosts: ["far.test"] },
    });
    const pulls = await database.prisma.gamePull.findMany({
      where: { gameId: game.id },
      include: { scan: true, files: true },
      orderBy: { pulledAt: "asc" },
    });
    expect(
      pulls.map(({ connectHosts, commitSha, title, scan, files }) => [
        connectHosts,
        commitSha,
        title,
        scan!.unlistedHosts,
        files.length,
      ]),
    ).toEqual([
      [[], null, "Moss game.zip", ["far.test"], 2],
      [["far.test"], null, "Moss game.zip", [], 2],
    ]);
    expect((await files.head(`files/${publicId}/${pulls[1]!.id}/index.html`))?.size).toBe(6);

    await files.deleteAll(`uploads/${publicId}/`);
    const before = files.keys(),
      was = await read(slug);
    for (const [entries, why] of [
      [[], "no index.html"],
      [[{ path: "a/b/index.html" }], "no index.html"],
      [[page("hi"), { path: "moss/x", content: "index.html", mode: 0o120777 }], "x is a link"],
      [[page("hi"), { path: "moss/../../x" }], "a name Ruken can't use"],
      [[page('<script src="/main.js">')], "asks for /main.js"],
      [[page("hi"), { path: "moss/big", content: "ok", flags: 1 }], "has a password"],
      [[page("hi"), { path: "moss/x", content: "torn", method: 8 }], "couldn't open"],
      [[page("hi"), { path: "moss/x", content: "version https://git-lfs.github.com/spec/v1\n" }], "Git LFS"],
    ] as [Zipped[], string][]) {
      const { answer } = await upload(slug, entries);
      expect([answer.status, answer.said], why).toEqual([400, expect.stringContaining(why)]);
    }
    expect(files.keys()).toEqual(before);
    expect(await read(slug)).toMatchObject({ zipName: was.zipName, newestPullId: was.newestPullId, pullProblem: null });
    // Only its maker sends files to it, and stopping deletes what went up.
    expect((await call(startZip, slug, { userId: "seed-member-one", body: { name: "a.zip", size: 1 } })).status).toBe(
      404,
    );
    const going = (await call(startZip, slug, { body: { name: "a.zip", size: 1 } })).data.id;
    expect((await call(landZip, slug, { upload: id })).status).toBe(409);
    expect((await call(dropZip, slug, { upload: going, method: "DELETE" })).status).toBe(204);
    expect(files.keys()).toEqual(before);
  }));

it(
  "numbers every version that is sent, and gives players an older one again without a check",
  () =>
    request(async () => {
      const { slug, id } = GAMES[0],
        db = database.prisma;
      expect(await list(slug)).toEqual([["1.0", null, "live", false]]);
      const first = (await read(slug)).livePullId!;
      expect((await call(newVersion, slug, { userId: "seed-member-one" })).status).toBe(404);
      // Words that can't go up stop the version too, so nothing is sent halfway.
      expect((await call(newVersion, slug, { body: { post: { title: "", body: "New" } } })).status).toBe(400);
      expect((await read(slug)).pendingSince).toBeNull();

      // The second is the same press again, after the answer to the first got lost.
      for (let n = 0; n < 2; n++)
        expect(
          (await call(newVersion, slug, { body: { post: { title: "A new boss", body: "It bites." } } })).status,
        ).toBe(204);
      expect(await db.gameUpdate.count({ where: { gameId: id, title: "A new boss" } })).toBe(1);
      expect(await list(slug)).toEqual([
        ["1.1", "A new boss", "waiting", false],
        ["1.0", null, "live", false],
      ]);
      // Pressed again with another answer, the same files wait, and staff read what holds now.
      const waits = async () =>
        db.gamePullScan.findUniqueOrThrow({ where: { pullId: (await read(slug)).pendingPullId! } });
      const was = await waits();
      await games.changeField(slug, maker, "offline", !was.saidOffline);
      expect((await call(newVersion, slug, { body: {} })).status).toBe(204);
      expect(await waits()).toEqual({ ...was, saidOffline: !was.saidOffline, flags: expect.anything() });
      await letIn(slug);
      expect(await list(slug)).toEqual([
        ["1.1", "A new boss", "live", false],
        ["1.0", null, "before", true],
      ]);
      const second = (await read(slug)).livePullId!;

      // The next one comes in a .zip. It is sent only when its maker says so.
      await upload(slug, [page("<p>Three")]);
      expect(await list(slug)).toHaveLength(2);
      expect(await call(newVersion, slug, { body: { post: null } })).toMatchObject({ status: 204, said: "" });
      expect((await list(slug))[0]).toEqual(["1.2", "moss.zip", "waiting", false]);

      // Going back leaves what waits where it is.
      const used = (number: unknown, userId = maker) => call(useVersion, slug, { body: { number }, userId });
      const { status, data } = await used(0);
      expect([status, (data as VersionRow[]).map(row => row.state)]).toEqual([200, ["waiting", "before", "live"]]);
      expect(await read(slug)).toMatchObject({ livePullId: first, state: "live" });
      expect((await read(slug)).pendingSince).not.toBeNull();
      expect((await used(0, "seed-member-one")).status).toBe(404);
      for (const [number, code] of [
        [2, 409],
        [7, 404],
        ["1", 404],
        [null, 404],
      ] as const)
        expect((await used(number)).status, String(number)).toBe(code);
      expect((await used(1)).status).toBe(200);
      expect((await read(slug)).livePullId).toBe(second);
      await letIn(slug);
      expect(await read(slug)).toMatchObject({ zipName: "moss.zip", repoFullName: null });
      expect(await servedAs(slug)).toBe("<p>Three");

      // Words that wait alone go out with the version players have by then.
      await games.answers(slug, maker, { question: "about", about: "Catch more stars." });
      await games.sendLiveChanges(slug, maker);
      expect((await used(1)).status).toBe(200);
      expect(await read(slug)).toMatchObject({ livePullId: second, pendingPullId: second });
      await letIn(slug);
      expect(await read(slug)).toMatchObject({ livePullId: second, about: "Catch more stars." });
      const times = await db.gameVersionLive.findMany({ where: { gameId: id }, orderBy: { id: "asc" } });
      expect(times).toHaveLength(6);
      expect(
        await db.gameVersionLive.updateMany({ where: { gameId: id }, data: { at: new Date(0) } }).then(
          () => "changed",
          () => "refused",
        ),
      ).toBe("refused");

      // Nor can one with more in it than its page says now.
      const lastFirst = (contentMarks: ("gore" | "none")[]) =>
        db.gameVersionLive.create({
          data: { gameId: id, pullId: first, at: new Date(), ageRating: "age_18", contentMarks },
        });
      const restore = { ageRating: (await read(slug)).ageRating!, contentMarks: (await read(slug)).contentMarks };
      await db.game.update({ where: { id }, data: { ageRating: "age_18", contentMarks: ["none"] } });
      await db.gameVersionLive.create({
        data: { gameId: id, pullId: second, at: new Date(), ageRating: "age_18", contentMarks: ["none"] },
      });
      const canGoBack = async () => (await list(slug)).find(([label]) => label === "1.0")![3];
      const back = [];
      for (const marks of [["gore"], [], ["none"]] as ("gore" | "none")[][]) {
        await lastFirst(marks);
        await db.gameVersionLive.create({
          data: { gameId: id, pullId: second, at: new Date(), ageRating: "age_18", contentMarks: ["none"] },
        });
        back.push(await canGoBack());
      }
      expect(back).toEqual([false, false, true]);
      await db.game.update({ where: { id }, data: restore });

      // A game that is for younger players now can't have files that were let in for older ones.
      await db.game.update({ where: { id }, data: { ageRating: "age_3" } });
      await db.gameVersionLive.create({ data: { gameId: id, pullId: first, at: new Date(), ageRating: "age_16" } });
      expect((await used(0)).status).toBe(409);

      await games.takeOff(slug, maker);
      expect((await used(2)).status).toBe(400);
      await games.deleteLeftFiles(slug, maker);
      expect((await list(slug)).every(([, , , ready]) => !ready)).toBe(true);
    }),
  30_000,
);

/** Answers what is in the game as a maker does, with this much fighting. */
const contentWith = (fighting: string) => ({
  question: "whats-in",
  contentAnswers: {
    fighting,
    scary: "none",
    language: "none",
    drugs: "none",
    nudity: "none",
    gambling: "none",
    jokes: "none",
    lootBoxes: "none",
  },
  contentNote: "",
});

it(
  "remembers who a person last let files in for, also when only the answers changed while the game was off",
  () =>
    request(async () => {
      const { slug, id } = GAMES[3];
      const only = (await read(slug)).livePullId!;
      await games.answers(slug, maker, contentWith("none"));
      if ((await read(slug)).heldAnswers) {
        await games.sendLiveChanges(slug, maker);
        await letIn(slug);
      }
      expect((await read(slug)).ageRating).toBe("age_3");
      // Off Ruken, its new age goes straight on the game. The same files come back for older players.
      await games.takeOff(slug, maker);
      await games.answers(slug, maker, contentWith("realistic"));
      await games.putBack(slug, maker);
      const waiting = await read(slug);
      await applyDecision(id, {
        decision: "accepted",
        state: "waiting",
        pullId: waiting.pendingPullId!,
        seen: waiting.changedAt,
      });
      const older = (await read(slug)).ageRating!;
      expect([(await read(slug)).livePullId, older === "age_3"]).toEqual([only, false]);
      expect(
        await database.prisma.gameVersionLive.findFirst({ where: { gameId: id }, orderBy: { id: "desc" } }),
      ).toMatchObject({ pullId: only, ageRating: older });
      // Then a softer one for everyone. The older files can't come back under its age.
      await upload(slug, [page("<p>Soft")]);
      await games.answers(slug, maker, contentWith("none"));
      await call(newVersion, slug, { body: {} });
      await letIn(slug);
      expect((await read(slug)).ageRating).toBe("age_3");
      expect((await list(slug)).map(([label, , state, ready]) => [label, state, ready])).toEqual([
        ["1.1", "live", false],
        ["1.0", "before", false],
      ]);
      expect((await call(useVersion, slug, { body: { number: 0 } })).status).toBe(409);
    }),
  30_000,
);

it(
  "writes down a version that the Worker before this let in, so its maker can go forward to it again",
  () =>
    request(async () => {
      const { slug, id } = GAMES[2],
        db = database.prisma,
        first = (await read(slug)).livePullId!;
      const { ageRating, contentMarks } = await read(slug);
      await db.gameVersionLive.create({ data: { gameId: id, pullId: first, at: new Date(), ageRating, contentMarks } });
      await db.gamePull.create({
        data: {
          id: "older-worker",
          gameId: id,
          commitSha: "b".repeat(40),
          fileCount: 1,
          totalBytes: 1n,
          connectHosts: [],
          pulledAt: new Date(),
        },
      });
      await db.game.update({ where: { id }, data: { livePullId: "older-worker" } });
      expect((await list(slug)).map(([label, , state, ready]) => [label, state, ready])).toEqual([
        ["1.1", "live", false],
        ["1.0", "before", true],
      ]);
      await db.gameVersion.delete({ where: { pullId: "older-worker" } });
      // It lets the same files in for older players too.
      expect(await games.versions(slug, maker)).toHaveLength(2);
      await db.game.update({ where: { id }, data: { ageRating: "age_16" } });
      await db.gameReview.create({
        data: {
          gameId: id,
          pullId: "older-worker",
          staffUserId: "seed-member-one",
          decision: "accepted",
          decidedAt: new Date(Date.now() + 1000),
        },
      });
      for (const [number, pullId] of [
        [0, first],
        [1, "older-worker"],
      ] as const) {
        expect((await call(useVersion, slug, { body: { number } })).status).toBe(200);
        expect((await read(slug)).livePullId).toBe(pullId);
      }
      expect(
        (await db.gameVersionLive.findMany({ where: { pullId: "older-worker" }, orderBy: { id: "asc" } })).map(
          row => row.ageRating,
        ),
      ).toEqual([ageRating, "age_16", "age_16"]);
    }),
  30_000,
);

it(
  "holds files from a .zip against the answers given after them, each time they are sent",
  () =>
    request(async () => {
      const { slug, id } = GAMES[0],
        db = database.prisma;
      await db.game.update({
        where: { id },
        data: { state: "live", livePullId: (await read(slug)).newestPullId, pullProblem: null },
      });
      await upload(slug, [page("<p>Far"), { path: "moss/a.js", content: "fetch('https://far.test')" }]);
      const scan = async () =>
        db.gamePull.findUniqueOrThrow({
          where: { id: (await read(slug)).pendingPullId! },
          select: { connectHosts: true, scan: { select: { flags: true, saidOffline: true } } },
        });
      const was = (await read(slug)).pendingPullId;
      await games.changeField(slug, maker, "offline", true);
      expect((await call(newVersion, slug, { body: {} })).status).toBe(204);
      expect(await scan()).toEqual({
        connectHosts: [],
        scan: { flags: ["unlisted_host", "offline_mismatch"], saidOffline: true },
      });
      expect((await read(slug)).pendingPullId).toBe(was);
      // Websites are fixed with the files, so another list makes the same files again before a person sees them.
      await games.answers(slug, maker, { question: "websites", connectHosts: ["far.test"] });
      expect((await call(send, slug)).status).toBe(204);
      expect(await scan()).toEqual({
        connectHosts: ["far.test"],
        scan: { flags: ["offline_mismatch"], saidOffline: true },
      });
      // Files that players had come back when their maker puts the game back, not ones that were never sent, and with the answers of now.
      await letIn(slug);
      const { livePullId } = await read(slug);
      await upload(slug, [page("<p>Never sent")]);
      await games.takeOff(slug, maker);
      await games.changeField(slug, maker, "offline", false);
      expect((await call(state, slug, { body: { action: "put-back" } })).status).toBe(204);
      expect(await read(slug)).toMatchObject({ state: "waiting", pendingPullId: livePullId });
      expect(await scan()).toEqual({ connectHosts: ["far.test"], scan: { flags: [], saidOffline: false } });
    }),
  30_000,
);

it(
  "takes an Unreal game's engine, bigger than any other file may be, from a .zip of its Wasm folder",
  () =>
    request(async () => {
      const { slug } = await games.createGame(maker, "Moss Engine"),
        big = new Uint8Array(51_000_000);
      const send = (path: string) =>
        upload(
          slug,
          [
            { path: "Wasm/index.html", content: "<p>One", deflate: true },
            { path: "Wasm/" + path, content: big, deflate: true },
          ],
          "Wasm.zip",
        );
      expect((await send("game.wasm")).answer).toMatchObject({
        status: 400,
        said: expect.stringContaining("The biggest single file Ruken takes is 50 MB."),
      });
      const engine = "Moss/Binaries/Wasm/Moss-Wasm-Shipping.wasm";
      expect((await send(engine)).answer.status).toBe(200);
      const { newestPullId } = await read(slug);
      expect(await playRepository(database.prisma).usesThreads(newestPullId!)).toBe(true);
      expect(files.keys().filter(key => key.endsWith("/" + engine))).toHaveLength(1);
    }),
  60_000,
);
