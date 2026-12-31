// The versions of a game that players pick from: made and sent through the addresses Studio uses, looked at by staff, picked and
// played by the people they are for and by nobody else, on a real database.
import { answering } from "../../../src/lib/server/answering.ts";
import { afterAll, beforeAll, expect, it, setDefaultTimeout } from "bun:test";
import { seed } from "../../../scripts/seed-preview.ts";
import { purgeDueAccounts } from "../../../src/features/accounts/deletion.ts";
import { checksRepository, createChecks, type ListingCall } from "../../../src/features/checks/checks.ts";
import {
  applyDecision,
  createGames,
  gamePage,
  gamesRepository,
  ownGameOr404,
} from "../../../src/features/games/games.ts";
import { editionFilesRepository } from "../../../src/features/gamefiles/repository.ts";
import { forMaker } from "../../../src/features/gethelp/gethelp.ts";
import { leavers } from "../../../src/features/money/store/leaving.ts";
import { playRepository } from "../../../src/features/play/repository.ts";
import { startPlay } from "../../../src/features/play/sessions.ts";
import { waitingCounts } from "../../../src/features/staff/store/reads.ts";
import { myEditions } from "../../../src/features/studio/studio.ts";
import { systemClock, type Clock } from "../../../src/lib/clock.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { POST as add } from "../../../src/routes/api/make/[game]/editions/+server.ts";
import {
  DELETE as throwAway,
  PATCH as change,
} from "../../../src/routes/api/make/[game]/editions/[edition]/+server.ts";
import { POST as send } from "../../../src/routes/api/make/[game]/editions/[edition]/send/+server.ts";
import { POST as startZip } from "../../../src/routes/api/make/[game]/zip/+server.ts";
import { POST as landZip } from "../../../src/routes/api/make/[game]/zip/[upload]/+server.ts";
import { load as open } from "../../../src/routes/play/[slug]/+page.server.ts";
import { PUT as sendPart } from "../../../src/routes/api/make/[game]/zip/[upload]/[piece=piece]/+server.ts";
import type { PrismaClient } from "../../support/generated/prisma/client.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { played, pressBy } from "../../support/press.ts";
import { TestClock } from "../../support/test-clock.ts";
import { zipOf } from "../../support/zip.ts";
import { createUser } from "../accounts/create-user.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

setDefaultTimeout(60_000);
const maker = "seed-maker-pixel",
  files = new MemoryFileStore(),
  games = createGames(gamesRepository());
const root = { files, github: null, auth: { baseURL: "https://example.test", production: false, secret: "synthetic" } };
const play = {
  siteOrigin: "https://example.test",
  gameAddressPattern: "https://{name}.games.test",
  pathHost: "",
  passSecret: "example",
};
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
const grown = { ...mild, nudity: "sex_or_nudity", fighting: "blood" };
const person = {
  userId: "seed-member-one",
  isStaff: false,
  isMember: true,
  ageBand: "adult",
  ageVerified: true,
} as const;

let database: TestDatabase, db: TestDatabase["prisma"], staff: string, slug: string;
beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  await seed(db as unknown as PrismaClient);
  staff = await createUser(db);
  await db.staffAssignment.create({ data: { userId: staff, role: "curator" } });
  slug = (
    await db.game.findFirstOrThrow({
      where: {
        makerUserId: maker,
        state: "live",
        ageRating: { in: ["age_3", "age_7"] },
        releasedAt: { lt: new Date() },
      },
    })
  ).slug;
});
afterAll(async () => {
  await database?.stop();
});

const inside = async (work: () => Promise<void>) => {
  await databasePerRequest(
    () => db,
    () => {},
  )({
    event: {} as never,
    resolve: async () => {
      await work();
      return new Response();
    },
  });
};
type Route = (event: never) => Response | Promise<Response>;
async function call(
  route: Route,
  {
    body,
    method = "POST",
    userId = maker,
    query = "",
    ...params
  }: {
    body?: object | Uint8Array<ArrayBuffer>;
    method?: string;
    userId?: string;
    query?: string;
    edition?: string;
    upload?: string;
    piece?: string;
    game?: string;
  } = {},
) {
  const url = new URL("https://example.test/" + query),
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
  return { status: response.status, data: said ? JSON.parse(said) : null };
}
const own = (game = slug) => ownGameOr404(games, game, maker);
async function upload(edition: string, text: string, game = slug) {
  const zip = await zipOf([{ path: "index.html", content: text, deflate: true }]);
  const { data } = await call(startZip, { game, body: { name: edition + ".zip", size: zip.length } });
  expect((await call(sendPart, { game, upload: data.id, piece: "0", body: zip, method: "PUT" })).status).toBe(204);
  return call(landZip, { game, upload: data.id, query: "?version=" + edition });
}
const row = (code: string) =>
  db.gameEdition.findFirstOrThrow({
    where: { code, game: { slug } },
    include: { game: { select: { publicId: true } } },
  });
/** One that is whole, and waits. */
async function sent(name: string, adults: boolean) {
  const {
    data: { code },
  } = await call(add, { body: { name, line: "A bit different.", adults } });
  expect((await upload(code, "<p>" + name)).status).toBe(200);
  expect(
    (await call(change, { method: "PATCH", edition: code, body: { content: adults ? grown : mild, note: "" } })).status,
  ).toBe(204);
  expect((await call(send, { edition: code })).status).toBe(204);
  return code as string;
}
const checks = (clock?: TestClock) =>
  createChecks(
    { play, files, auth: root.auth },
    clock,
    checksRepository(clock ?? new TestClock(new Date().toISOString()), db),
  );
async function answer(code: string, call: Partial<ListingCall> & { decision: ListingCall["decision"] }) {
  const { id, version } = await row(code);
  await played(db, { kind: "edition", id }, [staff]);
  await checks().decideListing(pressBy(staff), id, { version, ...call } as ListingCall);
}
const seen = async (viewer: typeof person | object | null) => {
  const page = await gamePage(slug, viewer as never);
  return page.state === "ready" ? page.versions.map(one => one.code) : page.state;
};
async function plays(viewer: object | null, version: string | null) {
  const answer = await startPlay(
    {
      siteOrigin: "https://app.test",
      address: host => `https://${host}.games.test`,
      passSecret: "play-tests",
      rateLimiter: { hit: async () => ({ allowed: true }) },
      repository: playRepository(),
      clock: new TestClock(new Date().toISOString()),
    },
    { slug, version, viewer: viewer as typeof person | null, clientAddress: "127.0.0.1" },
  );
  if ("refused" in answer) return answer.refused;
  return (
    await db.playPass.findFirstOrThrow({
      where: { userId: (viewer as typeof person).userId },
      orderBy: { madeAt: "desc" },
    })
  ).pullId;
}

it("adds one, and says what is wrong with one that can't be", () =>
  inside(async () => {
    const body = { name: "Uncensored version", line: "More blood and scarier bosses.", adults: true };
    for (const wrong of [
      { name: "ab" },
      { name: "x".repeat(41) },
      { line: " " },
      { line: "x".repeat(61) },
      { adults: "yes" },
      { name: "For everyone" },
    ])
      expect((await call(add, { body: { ...body, ...wrong } })).status, JSON.stringify(wrong)).toBeOneOf([400, 409]);
    expect((await call(add, { body, userId: "seed-maker-moss" })).status).toBe(404);
    expect(await call(add, { body })).toEqual({ status: 200, data: { code: "uncensored-version" } });
    expect((await call(add, { body: { ...body, name: "uncensored VERSION" } })).data.problem).toContain("that name");
    // It has nothing yet, so it can't go, and nobody but its maker knows of it.
    expect((await call(send, { edition: "uncensored-version" })).data).toMatchObject({
      problem: "Add its files first.",
      question: "files",
    });
    expect((await myEditions(await own()))[0]).toMatchObject({
      state: "draft",
      out: false,
      needs: ["files", "ages"],
      age: null,
    });
    expect(await seen(person)).toEqual([]);

    // Someone under 18 can't have one for grown-ups.
    const { adultOn } = await db.user.findUniqueOrThrow({ where: { id: maker } });
    await db.user.update({ where: { id: maker }, data: { adultOn: new Date("2040-01-01") } });
    expect((await call(add, { body: { ...body, name: "Another one" } })).data.problem).toBe(
      "Only a maker 18 or older can have a version for grown-ups.",
    );
    await db.user.update({ where: { id: maker }, data: { adultOn } });
  }));

it("takes its own files and answers, and leaves the game's as they are", () =>
  inside(async () => {
    const before = await own();
    expect((await upload("uncensored-version", "<p>More")).status).toBe(200);
    expect((await upload("no-such-one", "<p>More")).status).toBe(404);
    // One for grown-ups comes out 18+, and one for everyone doesn't.
    expect(
      (await call(change, { method: "PATCH", edition: "uncensored-version", body: { content: mild, note: "" } })).data
        .problem,
    ).toContain("must come out 18+");
    expect(
      (await call(change, { method: "PATCH", edition: "uncensored-version", body: { content: grown, note: "" } }))
        .status,
    ).toBe(204);
    const after = await own();
    expect({
      newest: after.newestPullId,
      live: after.livePullId,
      waits: after.pendingPullId,
      age: after.ageRating,
    }).toEqual({
      newest: before.newestPullId,
      live: before.livePullId,
      waits: before.pendingPullId,
      age: before.ageRating,
    });
    const { newPullId, game } = await row("uncensored-version");
    expect(files.keys()).toContain(`files/${game.publicId}/${newPullId}/index.html`);
    // Its maker tries it, and nobody else can.
    expect(await plays({ ...person, userId: maker }, "uncensored-version")).toBe(newPullId!);
    expect(await plays(person, "uncensored-version")).toBe("missing");
  }));

it("goes to a person, who plays it and lets it in, and only grown-ups who showed their age learn of it", () =>
  inside(async () => {
    expect((await call(send, { edition: "uncensored-version" })).status).toBe(204);
    const { id, version, newPullId } = await row("uncensored-version");
    const [waiting] = (await checks().listings(staff)).filter(one => one.id === id);
    expect(waiting).toMatchObject({ kind: "edition", name: "Uncensored version", change: false });
    expect((await waitingCounts()).games).toBeGreaterThan(0);
    expect((await checks().listing(staff, id)).view).toMatchObject({
      kind: "edition",
      plays: "waiting",
      out: null,
      asked: { name: "Uncensored version", age: "18+" },
      files: { from: "uncensored-version.zip", fresh: true, flags: [] },
    });
    // Nobody says yes to what they didn't play.
    await expect(checks().decideListing(pressBy(staff), id, { version, decision: "accepted" })).rejects.toMatchObject({
      status: 400,
    });
    const { adultOn } = await db.user.findUniqueOrThrow({ where: { id: maker } });
    await db.user.update({ where: { id: maker }, data: { adultOn: new Date("2040-01-01") } });
    await expect(answer("uncensored-version", { decision: "accepted" })).rejects.toMatchObject({ status: 400 });
    await db.user.update({ where: { id: maker }, data: { adultOn } });
    // Answers saved as they are change nothing, in whatever order the database gives them back.
    expect(
      (await call(change, { method: "PATCH", edition: "uncensored-version", body: { content: grown, note: "" } }))
        .status,
    ).toBe(204);
    expect(await row("uncensored-version")).toMatchObject({ state: "waiting", version });
    // While 18+ games are held back, a yes to one is refused.
    const held = <T>(work: () => T) => answering({ language: "en", hides: new Set(["adults"]) }, work);
    await expect(held(() => answer("uncensored-version", { decision: "accepted" }))).rejects.toThrow(
      "18+ games for now",
    );
    await answer("uncensored-version", { decision: "accepted" });
    expect(
      (await call(change, { method: "PATCH", edition: "uncensored-version", body: { content: grown, note: "" } }))
        .status,
    ).toBe(204);
    expect(await row("uncensored-version")).toMatchObject({
      livePullId: newPullId,
      newPullId: null,
      liveName: "Uncensored version",
      liveAge: "age_18",
      state: "draft",
    });
    expect((await myEditions(await own()))[0]).toMatchObject({ state: "live", out: true, needs: [] });
    expect(
      await db.staffRecord.count({ where: { subjectKind: "edition", subjectId: id, action: "listing.accept" } }),
    ).toBe(1);
    expect(JSON.stringify(await forMaker(maker))).toContain("versions/uncensored-version");

    const unchecked = { ...person, ageVerified: false },
      teen = { ...unchecked, ageBand: "under18" };
    expect([await seen(person), await seen(unchecked), await seen(teen), await seen(null)]).toEqual([
      ["uncensored-version"],
      [],
      [],
      [],
    ]);
    expect(await plays(person, "uncensored-version")).toBe(newPullId!);
    expect([
      await plays(unchecked, "uncensored-version"),
      await plays(teen, "uncensored-version"),
      await plays(null, "uncensored-version"),
    ]).toEqual(["age-check", "missing", "missing"]);
    // The one for everyone is played as before, with the version named and without.
    expect(await plays(person, null)).toBe((await own()).livePullId!);
    expect(await plays(person, "no-such-one")).toBe("missing");

    // Before the game is out, an address that names a version somebody can't have answers as one that never was.
    const { releasedAt } = await db.game.findUniqueOrThrow({ where: { slug } });
    await db.game.update({ where: { slug }, data: { releasedAt: new Date("2099-01-01") } });
    for (const viewer of [null, teen, unchecked, person])
      for (const version of ["uncensored-version", "no-such-one"])
        await expect(
          open({
            url: new URL(`https://example.test/play/${slug}?version=${version}`),
            params: { slug },
            request: new Request("https://example.test/"),
            getClientAddress: () => "127.0.0.1",
            setHeaders: () => {},
            locals: { viewer, root: { ...root, runInBackground: () => {}, play } },
          } as never),
          version,
        ).rejects.toMatchObject({ status: 303, location: "/play/" + slug });
    await db.game.update({ where: { slug }, data: { releasedAt } });
  }));

it("shows one for everyone to everyone, and keeps what players have while its maker changes it", () =>
  inside(async () => {
    const code = await sent("Classic version", false);
    await answer(code, { decision: "accepted" });
    expect(await seen(null)).toEqual([code]);
    const { livePullId } = await row(code);
    expect(
      (
        await call(change, {
          method: "PATCH",
          edition: code,
          body: { name: "Classic levels", line: "As they came out." },
        })
      ).status,
    ).toBe(204);
    expect((await upload(code, "<p>Newer")).status).toBe(200);
    const page = await gamePage(slug, null);
    expect(page.state === "ready" && page.versions).toEqual([
      { code, name: "Classic version", line: "A bit different." },
    ]);
    expect(await plays(person, code)).toBe(livePullId!);
    expect((await myEditions(await own())).find(one => one.code === code)).toMatchObject({
      state: "draft",
      out: true,
      name: "Classic levels",
    });

    // Changed while it waits, the answer to the old one no longer counts.
    expect((await call(send, { edition: code })).status).toBe(204);
    const { id, version } = await row(code);
    expect(
      (await call(change, { method: "PATCH", edition: code, body: { line: "As they first came out." } })).status,
    ).toBe(204);
    await expect(checks().decideListing(pressBy(staff), id, { version, decision: "accepted" })).rejects.toMatchObject({
      status: 409,
    });
    expect((await call(send, { edition: code })).status).toBe(204);
    await answer(code, { decision: "sent_back", reasons: ["wont_play"], note: "The door is stuck." });
    const mine = (await myEditions(await own())).find(one => one.code === code)!;
    expect(mine.state).toBe("sent_back");
    expect(mine.why).toContain("The door is stuck.");
    expect(await plays(person, code)).toBe(livePullId!);
  }));

it("asks for the files again when the game's websites changed", () =>
  inside(async () => {
    const code = await sent("Far version", false);
    await call(change, { method: "PATCH", edition: code, body: { line: "Changed." } });
    await db.game.update({ where: { slug }, data: { connectHosts: ["far.test"] } });
    expect((await call(send, { edition: code })).data.problem).toContain("Get this version's files again");
    await db.game.update({ where: { slug }, data: { connectHosts: [] } });
  }));

it("takes no files from someone who left the team while they were on their way", () =>
  inside(async () => {
    const code = await sent("Team version", false),
      before = await row(code),
      game = await own();
    const land = (personId: string, edits: boolean) =>
      editionFilesRepository(before.id).withPull(
        { ...game, hand: { personId, edits } } as never,
        systemClock,
        async ({ land }) => {
          await land({ id: crypto.randomUUID(), commitSha: "b".repeat(40), fileCount: 0, totalBytes: 0 } as never, [], {
            outsideHosts: [],
            unlistedHosts: [],
            flags: [],
            saidOffline: false,
          } as never);
        },
      );
    // Not on the team any more, then on it as somebody who only edits.
    for (const edits of [false, true])
      await expect(land(staff, edits), String(edits)).rejects.toMatchObject({ status: 403 });
    await db.studio.create({ data: { userId: maker, startedAt: new Date() } });
    await db.studioMember.create({
      data: { studioId: maker, userId: staff, role: "numbers", edits: true, joinedAt: new Date() },
    });
    await expect(land(staff, false)).rejects.toMatchObject({ status: 403 });
    await expect(land(staff, true)).rejects.toThrow("Only an Owner can do that");
    await db.studioMember.deleteMany({ where: { studioId: maker } });
    await db.studio.delete({ where: { userId: maker } });
    expect(await row(code)).toEqual(before);
    expect((await call(throwAway, { method: "DELETE", edition: code })).status).toBe(204);
  }));

it("throws one away with its files, and its name is free again", () =>
  inside(async () => {
    const code = await sent("Short version", false),
      { id, newPullId, game } = await row(code),
      folder = `files/${game.publicId}/${newPullId}/`;
    expect(files.keys().some(key => key.startsWith(folder))).toBe(true);
    expect((await call(throwAway, { method: "DELETE", edition: code })).status).toBe(204);
    expect(files.keys().some(key => key.startsWith(folder))).toBe(false);
    expect(await db.gameEdition.findUniqueOrThrow({ where: { id } })).toMatchObject({
      code: id,
      newPullId: null,
      state: "draft",
    });
    await expect(checks().listing(staff, id)).rejects.toMatchObject({ status: 404 });
    expect(await plays({ ...person, userId: maker }, id)).toBe("missing");
    expect((await call(add, { body: { name: "Short version", line: "Again.", adults: false } })).data).toEqual({
      code,
    });
  }));

it("waits for nobody once its game is off Ruken", () =>
  inside(async () => {
    const code = await sent("Late version", false);
    await games.takeOff(slug, maker);
    expect((await row(code)).state).toBe("draft");
    expect((await call(send, { edition: code })).data.problem).toBe("You can send it once your game is on Ruken.");
    // Nobody plays any version of a game that is off.
    expect(await plays(person, "classic-version")).toBe("missing");
    await games.putBack(slug, maker);
    // The same when Ruken takes it down and gives it back.
    expect((await call(send, { edition: code })).status).toBe(204);
    const { id: gameId, changedAt, livePullId } = await own(),
      clock = new TestClock(new Date().toISOString());
    await applyDecision(
      gameId,
      { decision: "taken_down", reason: "It isn't theirs.", state: "live", pullId: livePullId!, seen: changedAt },
      clock,
    );
    expect((await row(code)).state).toBe("draft");
    expect(await plays(person, "classic-version")).toBe("missing");
    await db.game.update({ where: { slug }, data: { state: "live", stateReason: null } });
    expect(await plays(person, "classic-version")).not.toBe("missing");
  }));

it("keeps what players have when its maker leaves, and nothing else", () =>
  inside(async () => {
    // Two copies of the one nobody ever had: the older goes too.
    const { newPullId: older } = await row("late-version");
    expect((await upload("late-version", "<p>Later")).status).toBe(200);
    const gone = await row("late-version"),
      kept = await row("classic-version");
    const { publicId } = kept.game,
      has = (pull: string | null) => files.keys().some(key => key.startsWith(`files/${publicId}/${pull}/`));
    expect([gone.newPullId, older, kept.newPullId, kept.livePullId].map(has)).toEqual([true, true, true, true]);
    await db.deletionRequest.deleteMany({ where: { userId: maker } });
    await db.deletionRequest.create({
      data: { userId: maker, requestedAt: new Date(Date.now() - 2000), purgeAfter: new Date(Date.now() - 1000) },
    });
    await db.user.update({ where: { id: maker }, data: { status: "pending_deletion" } });
    const purge = (clock: Clock) =>
      purgeDueAccounts({
        prisma: db as never,
        clock,
        files,
        secret: "test-secret-that-is-long-enough",
        money: leavers(false, clock, db),
      });
    expect(await purge(systemClock)).toBe(1);
    expect([gone.newPullId, older, kept.livePullId].map(has)).toEqual([false, false, true]);
    // Whoever looked at one in its check has a pass for it for a day, and its files go once that is over.
    await purge(new TestClock(new Date(Date.now() + 2 * 86_400_000).toISOString()));
    expect([kept.newPullId, kept.livePullId].map(has)).toEqual([false, true]);
    // Players keep the ones they have, as they had them, and the maker's unshown words and unseen versions are gone.
    expect(await db.gameEdition.findUniqueOrThrow({ where: { id: kept.id } })).toMatchObject({
      goneAt: null,
      livePullId: kept.livePullId,
      newPullId: null,
      name: "Classic version",
      line: "A bit different.",
    });
    expect(await db.gameEdition.findUniqueOrThrow({ where: { id: gone.id } })).toMatchObject({
      code: gone.id,
      newPullId: null,
    });
    expect(await plays(person, "classic-version")).toBe(kept.livePullId!);
  }));
