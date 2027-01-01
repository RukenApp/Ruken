// Someone on a studio's team who can edit, in a real database: what they may change, and that nothing of it gets past an Owner.
import { afterAll, beforeAll, expect, it } from "bun:test";
import { GAMES, seed } from "../../../scripts/seed-preview.ts";
import { teamsOf, unsign } from "../../../src/features/accounts/accounts.ts";
import { Prisma } from "../../../src/lib/server/generated/prisma/client.ts";
import {
  applyDecision,
  askedOf,
  asksFor,
  createGames,
  gamePage,
  gamesRepository,
  mediaToOk,
  ownGameOr404,
  setShowsPlayerCount,
  themeEditor,
  updatesOf,
} from "../../../src/features/games/games.ts";
import { createChecks } from "../../../src/features/checks/checks.ts";
import { gameFilesOf } from "../../../src/features/gamefiles/gamefiles.ts";
import { forMaker } from "../../../src/features/gethelp/gethelp.ts";
import { makingAchievements } from "../../../src/features/kit/kit.ts";
import {
  actingAt,
  answerInvite,
  handOf,
  invite,
  leaveStudio,
  removeMember,
  setRole,
  startStudio,
  teamView,
} from "../../../src/features/studios/studios.ts";
import type { PrismaClient } from "../../../src/lib/server/db.ts";
import { POST as ok } from "../../../src/routes/api/make/[game]/ok/+server.ts";
import { POST as state } from "../../../src/routes/api/make/[game]/state/+server.ts";
import { sendVersion } from "../../../src/routes/api/new-version.server.ts";
import { sendGame } from "../../../src/routes/api/send-game.server.ts";
import { asRequest } from "../../support/books.ts";
import type { PrismaClient as Seeded } from "../../support/generated/prisma/client.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { pngFile } from "../../support/picture-files.ts";
import { TestClock } from "../../support/test-clock.ts";
import { zipOf } from "../../support/zip.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

let database: TestDatabase, db: PrismaClient, fern: string;
const clock = new TestClock("2026-12-20T12:00:00Z"),
  { id, slug } = GAMES[0],
  files = new MemoryFileStore();
const inside = <T>(work: () => Promise<T>) => asRequest(db, work);
const person = (name: string, young = false) =>
  db.user.create({
    data: {
      id: name,
      name,
      email: name + "@example.test",
      adultOn: new Date(young ? "2030-01-01" : "2020-01-01"),
      makerPage: { create: { handle: name, name, listed: true } },
    },
  });
/** The studio's games as one of its team works on them. */
const by = (who: string, role: "owner" | "edit") =>
  createGames(gamesRepository(undefined, undefined, handOf(who, { role })), clock);
const mias = () => by("mia", "owner"),
  leos = () => by("leo", "edit");
const row = () => db.game.findUniqueOrThrow({ where: { id } });
const save = (games: ReturnType<typeof by>, question: string, fields: object) =>
  games.answers(slug, fern, { question, ...fields });
const ofGame = async (games: ReturnType<typeof by>) => ownGameOr404(games, slug, fern);
const edit = (personId: string, edits: boolean) => asksFor(fern, { personId, edits });

beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  await seed(db as unknown as Seeded);
  for (const name of ["mia", "leo", "joe"]) await person(name);
  await person("kid", true);
  await db.makerFollow.createMany({
    data: [
      ["mia", "kid"],
      ["kid", "mia"],
    ].map(([followerId, makerId]) => ({
      followerId: followerId!,
      makerId: makerId!,
      followedAt: new Date(clock.epochMs()),
    })),
  });
  await inside(async () => {
    const said = await startStudio("mia", "Pixel Fern", "pixelfernteam", undefined, clock);
    if (!("id" in said)) throw new Error(JSON.stringify(said));
    fern = said.id;
    await db.game.update({ where: { id }, data: { makerUserId: fern } });
    await mias().recordAgreement(fern);
  });
}, 60_000);
afterAll(async () => {
  await database?.stop();
});

it("gives the role to grown-ups only, by an invite or by a change, and keeps it as the older Worker reads it", () =>
  inside(async () => {
    clock.advance(1000);
    expect(await invite("mia", fern, "kid", "edit", clock)).toEqual({ problem: "notEditor" });
    expect(await invite("mia", fern, "leo", "edit", clock)).toMatchObject({ done: true });
    expect((await teamView("mia", fern, clock))?.asked).toMatchObject([{ handle: "leo", role: "edit" }]);
    expect(await answerInvite("leo", fern, true, clock)).toEqual({ done: true });
    expect(await db.studioMember.findFirst({ where: { userId: "leo" } })).toMatchObject({
      role: "numbers",
      edits: true,
    });
    expect(await teamsOf("leo", clock)).toMatchObject([{ id: fern, role: "edit" }]);
    // Someone who can edit changes nobody, and hears nothing of who was asked.
    expect(await setRole("leo", fern, "mia", "numbers", clock)).toEqual({ problem: "gone" });
    expect((await teamView("leo", fern, clock))?.asked).toEqual([]);
    expect(await invite("mia", fern, "kid", "numbers", clock)).toMatchObject({ done: true });
    await answerInvite("kid", fern, true, clock);
    expect(await setRole("mia", fern, "kid", "edit", clock)).toEqual({ problem: "notEditor" });
    await db.studioInvite.create({
      data: { studioId: fern, userId: "joe", byId: "mia", role: "numbers", edits: true, at: new Date(clock.epochMs()) },
    });
    expect(await answerInvite("joe", fern, true, clock)).toEqual({ done: true });
    for (const [role, kept] of [
      ["numbers", { role: "numbers", edits: false }],
      ["owner", { role: "owner", edits: false }],
      ["edit", { role: "numbers", edits: true }],
    ] as const) {
      expect(await setRole("mia", fern, "joe", role, clock)).toEqual({ done: true });
      expect(await db.studioMember.findFirst({ where: { userId: "joe" } })).toMatchObject(kept);
    }
  }));

it("opens what they can change, and leads them back from what is an Owner's", () =>
  inside(async () => {
    const teams = await teamsOf("leo", clock),
      at = (route: string, method = "GET", slug: string | null = GAMES[0].slug) =>
        actingAt(teams, { route, method, slug });
    for (const [route, method] of [
      ["/make/[game]", "GET"],
      ["/make/[game]/numbers", "GET"],
      ["/make/[game]/[question=question]", "GET"],
      ["/make/[game]/page", "GET"],
      ["/make/[game]/achievements/new", "GET"],
      ["/make/[game]/talks", "GET"],
      ["/api/make/[game]/answers", "POST"],
      ["/api/make/[game]/pictures", "POST"],
      ["/api/make/[game]/updates", "POST"],
      ["/api/make/[game]/send", "POST"],
      ["/api/make/[game]/look/banner", "POST"],
      ["/api/v1/games/[game]/send", "POST"],
    ] as const)
      expect(await at(route, method), route).toMatchObject({ id: fern });
    for (const [route, method] of [
      ["/make/[game]/ok", "GET"],
      ["/make/[game]/store", "GET"],
      ["/make/[game]/playtesters", "GET"],
      ["/make/[game]/agreement", "GET"],
      ["/make/[game]/try", "GET"],
      ["/make/[game]/versions", "GET"],
      ["/make/[game]/versions/new", "GET"],
      ["/api/make/[game]/ok", "POST"],
      ["/api/make/[game]/zip", "POST"],
      ["/api/make/[game]/versions", "POST"],
      ["/api/make/[game]/versions/new", "POST"],
      ["/api/v1/games/[game]/versions", "GET"],
      ["/api/v1/games/[game]/zip", "POST"],
      ["/api/v1/games/[game]/try", "POST"],
      ["/make/[game]/check", "POST"],
      ["/api/make/[game]/extras", "POST"],
      ["/api/make/[game]/fan-clips", "PUT"],
      ["/api/make/[game]/signals", "POST"],
      ["/api/make/[game]/branches", "GET"],
      ["/api/v1/games/[game]/files", "PUT"],
      ["/api/v1/games/[game]/take-off", "POST"],
      ["/api/v1/games/[game]/new-version", "POST"],
    ] as const)
      expect(await at(route, method), route).toBe("refused");
    for (const [route, method] of [
      ["/make/new", "GET"],
      ["/make/page", "GET"],
      ["/make", "POST"],
      ["/make/inbox", "POST"],
      ["/api/make/new", "POST"],
    ] as const)
      expect(await at(route, method, null), route).toBe("refused");
    expect(await at("/make/inbox", "GET", null)).toMatchObject({ id: fern });
  }));

it("keeps what they change from players until an Owner said yes to that very version and Ruken did too", () =>
  inside(async () => {
    const before = await row();
    await save(leos(), "about", { about: "Leo's words about moss." });
    await leos().saveLook(
      await ofGame(leos()),
      new Request("https://ruken.test", {
        method: "POST",
        headers: { "content-length": "48" },
        body: JSON.stringify({ set: 253, order: [1, 0, 2, 3], font: "bold" }).padEnd(48),
      }),
      files,
    );
    expect(await row()).toMatchObject({
      about: before.about,
      look: before.look,
      pendingSince: null,
      heldAnswers: { about: "Leo's words about moss.", page_look: { set: 253, font: "bold" } },
    });
    expect(await themeEditor(slug, [fern], [])).toMatchObject({ look: { set: 253 }, edits: true });
    expect(await themeEditor(slug, [fern], [fern])).not.toHaveProperty("edits");
    const game = await ofGame(mias());
    expect(await askedOf(game)).toMatchObject({ edits: false, ask: null, who: { about: "leo", page_look: "leo" } });
    expect((await mediaToOk(game)).look).toMatchObject({ next: { font: "bold" } });
    // Nothing of theirs goes out by itself, whichever way it is sent.
    await expect(leos().sendLiveChanges(slug, fern)).rejects.toMatchObject({ status: 403 });

    clock.advance(1000);
    await leos().askOwner(slug, fern);
    const faces = { leo: "photos/00000000000000b1.png", mia: "photos/00000000000000b2.png" };
    for (const [userId, photoKey] of Object.entries(faces))
      await db.makerPage.upsert({
        where: { userId },
        create: { userId, name: userId, handle: userId + "-face", photoKey },
        update: { photoKey, listed: true },
      });
    expect(await edit("mia", false)).toMatchObject([
      { by: "leo", photo: "/media/" + faces.leo, game: { slug }, award: null, back: null },
    ]);
    // Someone who asked to have their account deleted shows no photo while that waits.
    await db.user.update({ where: { id: "leo" }, data: { status: "pending_deletion" } });
    expect(await edit("mia", false)).toMatchObject([{ by: "leo", photo: null }]);
    await db.user.update({ where: { id: "leo" }, data: { status: "active" } });
    expect([await edit("leo", true), await edit("joe", true)]).toEqual([[], []]);
    await expect(leos().sendBackAsk(slug, fern, "No")).rejects.toMatchObject({ status: 403 });
    for (const words of ["  ", "x".repeat(301), 7])
      await expect(mias().sendBackAsk(slug, fern, words)).rejects.toMatchObject({ status: 400 });
    await mias().sendBackAsk(slug, fern, " Say it's windy. ");
    await expect(mias().sendBackAsk(slug, fern, "Again")).rejects.toMatchObject({ status: 409 });
    expect(await edit("mia", false)).toEqual([]);
    expect(await edit("joe", true)).toEqual([]);
    expect(await edit("leo", true)).toMatchObject([
      { photo: "/media/" + faces.mia, back: { by: "mia", words: "Say it's windy." } },
    ]);

    await save(leos(), "about", { about: "Leo's windy words about moss." });
    await leos().askOwner(slug, fern);
    const { changedAt } = await ofGame(mias());
    expect(await askedOf(await ofGame(mias()))).toMatchObject({ ask: { by: "leo", back: null } });
    // It changed while the Owner was looking, so that yes isn't to what is there now.
    await save(leos(), "about", { about: "Leo's last words." });
    await expect(mias().sendLiveChanges(slug, fern, undefined, changedAt)).rejects.toMatchObject({ status: 409 });
    expect((await row()).pendingSince).toBeNull();
    await mias().sendLiveChanges(slug, fern, undefined, (await ofGame(mias())).changedAt);
    expect((await row()).pendingSince).not.toBeNull();
    expect(await edit("mia", false)).toEqual([]);

    // What Ruken checks is what the Owner said yes to. The Owner can still change it.
    for (const change of [
      () => save(leos(), "about", { about: "Sneaked in." }),
      () => leos().askOwner(slug, fern),
      () => leos().takeBackHeld(slug, fern),
      () =>
        updatesOf({ id, slug, makerUserId: fern, hand: { personId: "leo", edits: true } } as never, clock).save({
          title: "New",
          body: "News",
          tellFollowers: false,
        }),
    ])
      await expect(change()).rejects.toMatchObject({ status: 409 });
    const { pendingPullId, changedAt: seen } = await row();
    await applyDecision(id, { decision: "accepted", state: "live", pullId: pendingPullId!, seen }, clock);
    expect(await row()).toMatchObject({
      about: "Leo's last words.",
      look: { set: 253, font: "bold" },
      heldAnswers: null,
    });
    expect(await askedOf(await ofGame(mias()))).toMatchObject({ ask: null, who: {} });
    expect(await gamePage(slug, null, clock)).toMatchObject({ state: "ready" });
  }));

it("leaves an Owner's work to the Owner", () =>
  inside(async () => {
    const game = await ofGame(leos()),
      games = leos();
    const theirs: Record<string, () => Promise<unknown>> = {
      files: () =>
        save(games, "files", { repoFullName: "leo/other", repoBranch: "main", madeWith: "godot", connectHosts: [] }),
      websites: () => save(games, "websites", { connectHosts: ["leo.test"] }),
      madeWith: () => games.changeField(slug, fern, "madeWith", "godot"),
      "take off": () => games.takeOff(slug, fern),
      "put back": () => games.putBack(slug, fern),
      "throw away": () => games.throwAway(slug, fern),
      "delete files": () => games.deleteLeftFiles(slug, fern),
      banner: () => games.removeBanner(slug, fern),
      send: () => games.sendForReview(slug, fern),
    };
    for (const [name, change] of Object.entries(theirs))
      await expect(change(), name).rejects.toMatchObject({ status: 403 });
    // News that is out, and pictures players see, stay up until an Owner takes them out.
    const post = await db.gameUpdate.create({
      data: { gameId: id, title: "Out", body: "Out now.", waiting: false, publishedAt: new Date(clock.epochMs()) },
    });
    await expect(updatesOf(game, clock).remove(post.id)).rejects.toMatchObject({ status: 403 });
    expect(await row()).toMatchObject({ state: "live", heldAnswers: null });
  }));

it("asks nobody any more once the last change was taken back", () =>
  inside(async () => {
    await save(leos(), "about", { about: "Not this." });
    await leos().askOwner(slug, fern);
    await leos().takeBackHeld(slug, fern, "about");
    expect(await askedOf(await ofGame(leos()))).toMatchObject({ edits: true, ask: null, who: {} });
    await expect(leos().askOwner(slug, fern)).rejects.toMatchObject({ status: 400 });
  }));

it("keeps their picture for the page private to the team, and shows an Owner's colours at once", () =>
  inside(async () => {
    const png = pngFile({ width: 1200, height: 400 });
    await leos().saveLook(
      await ofGame(leos()),
      new Request("https://ruken.test", {
        method: "POST",
        headers: { "content-length": String(png.length) },
        body: new Uint8Array(png),
      }),
      files,
      async () => undefined,
    );
    const { heldBannerKey, pendingSince } = await row();
    expect([!!heldBannerKey, pendingSince]).toEqual([true, null]);
    expect((await mediaToOk(await ofGame(mias()))).banner).toMatchObject({ next: "/media/" + heldBannerKey });
    const body = JSON.stringify({ set: 0, order: [0, 1, 2, 3], font: "young" });
    await mias().saveLook(
      await ofGame(mias()),
      new Request("https://ruken.test", { method: "POST", headers: { "content-length": String(body.length) }, body }),
      files,
    );
    expect(await row()).toMatchObject({ look: { set: 0 }, heldAnswers: null });
    await mias().takeBackHeld(slug, fern, "page_look");
  }));

it("asks about each achievement by itself, which only an Owner sends", () =>
  inside(async () => {
    const leo = makingAchievements(await ofGame(leos()), { open: true, clock }),
      mia = makingAchievements(await ofGame(mias()), { open: true, clock });
    const award = await leo.add({ name: "Dry feet" });
    await expect(leo.send({ id: award.id })).rejects.toMatchObject({ status: 400 });
    await leo.change({ id: award.id }, { how: "Finish the marsh without touching water." });
    const state = async () => (await db.achievementDraft.findUniqueOrThrow({ where: { id: award.id } })).state;
    await leo.send({ id: award.id });
    expect(await state()).toBe("draft");
    expect(await edit("mia", false)).toMatchObject([{ by: "leo", award: { id: award.id, name: "Dry feet" } }]);
    await expect(leo.sendBackAsk({ id: award.id }, "No")).rejects.toMatchObject({ status: 403 });
    await mia.sendBackAsk({ id: award.id }, "Which marsh?");
    expect(await edit("leo", true)).toMatchObject([
      { award: { id: award.id }, back: { by: "mia", words: "Which marsh?" } },
    ]);
    await leo.change({ id: award.id }, { how: "Finish the Foggy Marsh without touching water." });
    await leo.send({ id: award.id });
    // Nothing says who wrote it, so an Owner's send without what they read of it is stopped, asked or not.
    await expect(mia.send({ id: award.id })).rejects.toMatchObject({
      status: 409,
      message: "Look at what it says in Studio, and send it from there.",
    });
    await expect(
      mia.send({ id: award.id }, { code: "dry-feet", name: "Dry feet", how: "Something older.", secret: false }),
    ).rejects.toMatchObject({ status: 409 });
    await mia.send(
      { id: award.id },
      { code: "dry-feet", name: "Dry feet", how: "Finish the Foggy Marsh without touching water.", secret: false },
    );
    expect(await state()).toBe("waiting");
    expect(await edit("mia", false)).toEqual([]);
    await expect(leo.change({ id: award.id }, { how: "Sneaked in." })).rejects.toMatchObject({ status: 409 });
  }));

/** A new banner picture, as the page sends one. */
const banner = () => {
  const png = pngFile({ width: 1200, height: 400 });
  return new Request("https://ruken.test", {
    method: "POST",
    headers: { "content-length": String(png.length) },
    body: new Uint8Array(png),
  });
};
const accept = async () => {
  const { pendingPullId, changedAt } = await row();
  return applyDecision(id, { decision: "accepted", state: "live", pullId: pendingPullId!, seen: changedAt }, clock);
};

it("sends nothing of theirs with an Owner's picture, and leaves no ask behind a check", () =>
  inside(async () => {
    await save(leos(), "about", { about: "Nobody read this." });
    await leos().askOwner(slug, fern);
    expect(await mias().saveLook(await ofGame(mias()), banner(), files, async () => undefined)).toBe(true);
    expect(await row()).toMatchObject({
      pendingSince: null,
      heldAnswers: { about: "Nobody read this." },
      heldBannerKey: expect.any(String),
    });
    // From a terminal an Owner isn't shown what is new, so nothing is sent from there while it holds someone else's work.
    await expect(mias().mustLook(await ofGame(mias()))).rejects.toMatchObject({ status: 409 });
    await mias().sendLiveChanges(slug, fern, undefined, (await ofGame(mias())).changedAt);
    await accept();
    expect([
      await db.ownerAsk.count({ where: { gameId: id, awardId: null } }),
      await db.gameEdit.count({ where: { gameId: id } }),
    ]).toEqual([0, 0]);
    await mias().mustLook(await ofGame(mias()));
    // With nothing else waiting it goes to a person at once, as any maker's does.
    expect(await mias().saveLook(await ofGame(mias()), banner(), files, async () => undefined)).toBeUndefined();
    expect((await row()).pendingSince).not.toBeNull();
    await accept();
  }));

it("knows what in a live game an Owner didn't change, also after they added to it or whoever changed it left", () =>
  inside(async () => {
    const look = async () =>
        mias()
          .mustLook(await ofGame(mias()))
          .then(
            () => "sends",
            () => "looks",
          ),
      post = async (games: ReturnType<typeof by>, title: string) =>
        updatesOf(await ofGame(games), clock).save({ title, body: "News.", tellFollowers: false });
    await save(mias(), "about", { about: "An Owner's own." });
    await post(mias(), "Mia's");
    expect(await look()).toBe("sends");
    await post(leos(), "Leo's");
    await post(mias(), "Mia's second");
    expect(await look()).toBe("looks");
    expect((await askedOf(await ofGame(mias())))?.who).toMatchObject({ updates: "leo" });
    // Leo's name goes when Leo does, and the words don't.
    await db.$transaction(tx => unsign(tx as never, fern, "leo"));
    expect(await look()).toBe("looks");
    await mias().takeBackHeld(slug, fern);
    expect(await look()).toBe("sends");
  }));

const root = { files, github: null } as unknown as App.Locals["root"];
/** An Owner's .zip, all the way to the game's newest files. `meanwhile` happens while its files are being written. */
async function bring(text: string, games = mias(), meanwhile?: () => Promise<unknown>) {
  const game = await ofGame(games),
    uploads = gameFilesOf(root).uploads(game),
    zip = await zipOf([{ path: "index.html", content: text }]);
  const { id } = await uploads.start({ name: "moss.zip", size: zip.length });
  await uploads.part(
    id,
    0,
    new Request("https://ruken.test", { method: "PUT", body: zip, headers: { "content-length": String(zip.length) } }),
  );
  const slow = new Proxy(files, {
    get: (store, key) =>
      key !== "put" || !meanwhile
        ? Reflect.get(store, key).bind(store)
        : async (...args: Parameters<typeof files.put>) => {
            if (args[0].startsWith("files/")) await meanwhile();
            return store.put(...args);
          },
  });
  return gameFilesOf({ ...root, files: slow }).land(game, id, async () => undefined);
}

it("sends an Owner's .zip with someone else's change only from where an Owner sees both", () =>
  inside(async () => {
    await expect(leos().useVersion(slug, fern, 0)).rejects.toMatchObject({ status: 403 });
    await expect(leos().nameVersion(slug, fern, "Leo's")).rejects.toMatchObject({ status: 403 });
    await save(leos(), "about", { about: "Leo wrote of the wind." });
    await leos().askOwner(slug, fern);
    await bring("<p>New");
    // The page for a new version shows its files and its news, and nothing of what waits on the game's page.
    await expect(sendVersion({ root } as App.Locals, await ofGame(mias()))).rejects.toMatchObject({ status: 409 });
    const before = (await ofGame(mias())).changedAt;
    await save(mias(), "websites", { connectHosts: ["far.test"] });
    await expect(
      sendGame(root, mias(), await ofGame(mias()), before, { asked: true, mine: true }),
    ).rejects.toMatchObject({ status: 409 });
    expect(await row()).toMatchObject({ pendingSince: null });
    // New websites need a new copy of the same files. It goes in one step with the yes, which is to what the Owner saw.
    const game = await ofGame(mias());
    await sendGame(root, mias(), game, game.changedAt, { asked: true, mine: true });
    const sent = await db.game.findUniqueOrThrow({ where: { id }, include: { pendingPull: true } });
    expect(sent).toMatchObject({
      pendingSince: expect.any(Date),
      heldAnswers: { about: "Leo wrote of the wind." },
      pendingPull: { connectHosts: ["far.test"] },
    });
    expect(sent.pendingPullId).not.toBe(game.pendingPullId);
    expect(await edit("mia", false)).toEqual([]);
    // While Ruken checks that, newer files take their place, and there is nothing left for an Owner to look at.
    await bring("<p>Newer still");
    await sendVersion({ root } as App.Locals, await ofGame(mias()));
    expect((await row()).pendingPullId).not.toBe(sent.pendingPullId);
    await accept();
    // Files that another Owner brought in are someone else's work too.
    await setRole("mia", fern, "joe", "owner", clock);
    await bring("<p>Joe's", by("joe", "owner"));
    await expect(sendVersion({ root } as App.Locals, await ofGame(mias()))).rejects.toMatchObject({ status: 409 });
    await setRole("mia", fern, "joe", "edit", clock);
    // With nobody else's work there, an Owner's new version goes as any maker's does.
    await bring("<p>Newer");
    await sendVersion({ root } as App.Locals, await ofGame(mias()), { title: "Wind", body: "It blows." });
    const wind = await row();
    expect(await sendVersion({ root } as App.Locals, await ofGame(mias()))).toBe(true);
    expect(await row()).toEqual(wind);
    // The files that wait keep an answer that players don't have yet.
    await db.game.update({ where: { id }, data: { about: null, heldAnswers: { about: "It blows." } } });
    await expect(mias().takeBackHeld(slug, fern, "about")).rejects.toMatchObject({ status: 400, question: "about" });
    const rated = wind.contentAnswers!;
    await db.game.update({
      where: { id },
      data: {
        about: wind.about,
        contentAnswers: Prisma.DbNull,
        heldAgeRating: wind.ageRating,
        heldAnswers: { age_rating: { contentAnswers: rated, contentNote: "" } },
      },
    });
    await expect(mias().declareRating(slug, fern, wind.ageRating!)).rejects.toMatchObject({
      status: 400,
      question: "whats-in",
    });
    await db.game.update({
      where: { id },
      data: { contentAnswers: rated, heldAgeRating: null, heldAnswers: wind.heldAnswers ?? Prisma.DbNull },
    });
    expect((await mias().versions(slug, fern))[0]).toMatchObject({ state: "waiting", name: "Wind" });
    await accept();
    // One changed answer goes with the files players have, and pressing again sends nothing twice.
    await expect(sendVersion({ root } as App.Locals, await ofGame(mias()))).rejects.toMatchObject({ status: 400 });
    await save(mias(), "about", { about: "Mia wrote of the rain." });
    expect(await sendVersion({ root } as App.Locals, await ofGame(mias()))).toBe(false);
    const rain = await row();
    expect(rain).toMatchObject({ pendingSince: expect.any(Date), pendingPullId: rain.livePullId });
    expect(await sendVersion({ root } as App.Locals, await ofGame(mias()))).toBe(false);
    expect(await row()).toEqual(rain);
    await accept();
  }));

it("stops a terminal's send of a game that isn't live too, until an Owner saw what someone else changed", () =>
  inside(async () => {
    const look = async () =>
        mias()
          .mustLook(await ofGame(mias()))
          .then(
            () => "sends",
            () => "looks",
          ),
      out = await row();
    await db.game.update({ where: { id }, data: { state: "sent_back", toFix: ["about"], heldAnswers: Prisma.DbNull } });
    expect(await look()).toBe("sends");
    await save(mias(), "about", { about: "Mia's words." });
    expect(await look()).toBe("sends");
    await save(leos(), "about", { about: "Leo never asked anyone." });
    expect(await look()).toBe("looks");
    // Also once Leo has gone.
    await db.$transaction(tx => unsign(tx as never, fern, "leo"));
    expect([
      await look(),
      (await askedOf(await ofGame(mias())))?.who,
      await db.gameEdit.count({ where: { byId: "leo" } }),
    ]).toEqual(["looks", {}, 0]);
    // From the page that shows it, it goes, and nothing is left to look at.
    await mias().sendForReview(slug, fern, undefined, (await ofGame(mias())).changedAt);
    expect(await db.gameEdit.count({ where: { gameId: id } })).toBe(0);
    await db.game.update({
      where: { id },
      data: { state: "live", about: out.about, toFix: [], pendingSince: null, pendingPullId: null, changedAt: null },
    });
  }));

it("keeps every answer someone else changed theirs, also after an Owner changed the one beside it, until an Owner looked", () =>
  inside(async () => {
    const out = await row(),
      root = { files } as never,
      look = async () =>
        mias()
          .mustLook(await ofGame(mias()))
          .then(
            () => "sends",
            () => "looks",
          );
    const field = (
      key: Parameters<ReturnType<typeof by>["changeField"]>[2],
      value: unknown,
      other: typeof key,
      second: unknown,
    ) =>
      [() => leos().changeField(slug, fern, key, value), () => mias().changeField(slug, fern, other, second)] as const;
    const everywhere = [
      field("players", ["alone"], "languages", ["en"]),
      field("languages", ["en", "es"], "plays", ["touch"]),
      field("plays", ["gamepad", "touch"], "offline", true),
      field("offline", false, "alsoTrue", []),
      field("alsoTrue", [], "players", ["alone"]),
      [
        () => leos().declareRating(slug, fern, "age_18", ["gore"]),
        () => mias().declareRating(slug, fern, undefined, ["gore", "drugs"]),
      ],
      [
        () => save(leos(), "about", { about: "Leo's own words." }),
        () => mias().changeField(slug, fern, "languages", ["en"]),
      ],
    ] as const;
    const parts = {
      controls: out.controls,
      playerModes: out.playerModes,
      languages: out.languages,
      playsOffline: out.playsOffline,
      goodToKnow: out.goodToKnow,
      serverAreas: out.serverAreas,
      about: out.about,
      ageRating: out.ageRating,
      contentMarks: out.contentMarks,
      contentAnswers: out.contentAnswers ?? Prisma.DbNull,
    };
    for (const state of ["draft", "sent_back", "live"] as const)
      for (const [n, [leo, mia]] of everywhere.entries()) {
        await db.gameEdit.deleteMany({ where: { gameId: id } });
        await db.game.update({
          where: { id },
          data: {
            ...parts,
            contentAnswers: Prisma.DbNull,
            state,
            toFix: [],
            heldAnswers: Prisma.DbNull,
            heldAgeRating: null,
            heldContentMarks: [],
            pendingSince: null,
          },
        });
        const at = `${state} ${n}`;
        expect(await look(), at).toBe("sends");
        await leo();
        expect(await look(), at).toBe("looks");
        await mia();
        expect(await look(), at).toBe("looks");
        // A page that only names what changed can't send it either, even when it shows the newest version.
        const game = await ofGame(mias());
        await expect(sendGame(root, mias(), game, game.changedAt)).rejects.toMatchObject({ status: 409 });
        expect((await askedOf(game))?.waits, at).toBe(true);
        expect((await askedOf(await ofGame(leos())))?.waits, at).toBe(false);
      }
    // An Owner who writes a whole part anew left nothing of Leo's in it.
    await mias().takeBackHeld(slug, fern);
    await save(leos(), "about", { about: "Leo's." });
    await save(mias(), "about", { about: "Mia's." });
    expect(await look()).toBe("sends");
    await mias().takeBackHeld(slug, fern);
    await db.gameEdit.deleteMany({ where: { gameId: id } });
    await db.game.update({ where: { id }, data: { ...parts, changedAt: null } });
  }));

it("takes a yes only to someone else's work, as it was on the screen", () =>
  inside(async () => {
    await save(mias(), "about", { about: "Mia's own." });
    const root = { files } as never,
      yes = async (seen: Date | null) =>
        sendGame(root, mias(), await ofGame(mias()), seen, { asked: true, mine: true });
    const gone = { status: 409, message: "Nothing here needs an Owner's OK now." };
    await expect(yes((await ofGame(mias())).changedAt)).rejects.toMatchObject(gone);
    await save(leos(), "about", { about: "Second thoughts." });
    await leos().askOwner(slug, fern);
    const { changedAt } = await ofGame(mias());
    clock.advance(1000);
    // A language or an achievement nobody can name is refused, and isn't taken for the game's own page.
    const url = new URL("https://ruken.test/api/make/" + slug + "/ok"),
      answer = (more: object) =>
        ok({
          url,
          params: { game: slug },
          request: new Request(url, {
            method: "POST",
            headers: { origin: url.origin },
            body: JSON.stringify({ say: "back", words: "No", ...more }),
          }),
          locals: {
            root: { files },
            person: { userId: "mia" },
            viewer: { userId: fern },
            studio: { id: fern, role: "owner" },
          },
        } as never);
    for (const more of [{ language: 7 }, { language: null }, { award: 7 }])
      expect((await answer(more)).status, JSON.stringify(more)).toBe(400);
    expect(await askedOf(await ofGame(mias()))).toMatchObject({ ask: { back: null } });
    // With someone in Japan on the team nobody sends a note, so what was typed is not kept and nothing has to be.
    await db.user.update({ where: { id: "leo" }, data: { countryCode: "JP" } });
    await mias().sendBackAsk(slug, fern, "Secret");
    expect(await askedOf(await ofGame(mias()))).toMatchObject({
      ask: { back: { words: "Notes are off for this team. Ask an Owner what to change." } },
    });
    await leos().askOwner(slug, fern);
    await mias().sendBackAsk(slug, fern, undefined);
    await leos().askOwner(slug, fern);
    await db.user.update({ where: { id: "leo" }, data: { countryCode: null } });
    await mias().sendBackAsk(slug, fern, "Not yet.");
    // Another Owner had it open before it went back.
    await expect(yes(changedAt)).rejects.toMatchObject({
      status: 409,
      message: "It changed while you were looking. Look at it again.",
    });
    await expect(mias().sendLiveChanges(slug, fern, undefined, changedAt)).rejects.toMatchObject({ status: 409 });
    expect((await row()).pendingSince).toBeNull();
    // Nobody asks any more, and an Owner who looks can still say yes to it.
    expect(await askedOf(await ofGame(mias()))).toMatchObject({ waits: true, ask: { back: { words: "Not yet." } } });
    await leos().takeBackHeld(slug, fern);
  }));

it("keeps what players see at once, an Owner's news and a second look with an Owner", () =>
  inside(async () => {
    const game = await ofGame(leos()),
      shows = (await row()).showsPlayerCount;
    await expect(setShowsPlayerCount(game, !shows)).rejects.toMatchObject({ status: 403 });
    expect((await row()).showsPlayerCount).toBe(shows);
    await setShowsPlayerCount(await ofGame(mias()), !shows);
    expect((await row()).showsPlayerCount).toBe(!shows);
    // Each thing one address does, as the person: what is refused by who asks, not by the address.
    const press = (body: object) => {
      const url = new URL("https://ruken.test/api/make/" + slug + "/state");
      return state({
        url,
        params: { game: slug },
        request: new Request(url, { method: "POST", headers: { origin: url.origin }, body: JSON.stringify(body) }),
        locals: {
          root: { files },
          person: { userId: "leo" },
          viewer: { userId: fern },
          studio: { id: fern, role: "edit" },
        },
      } as never);
    };
    for (const body of [
      { action: "count", show: shows },
      { action: "seen" },
      { action: "take-off" },
      { action: "throw-away" },
      { action: "put-back" },
    ])
      expect((await press(body)).status, body.action).toBe(403);
    // Ruken sent a live game back. Whoever can edit can't ask for another look at it, with their words in it.
    await db.game.update({ where: { id }, data: { heldAnswers: { about: "An Owner's words." }, toFix: ["about"] } });
    await db.user.create({ data: { id: "checker", name: "Checker", email: "checker@example.test" } });
    await db.gameReview.create({
      data: {
        gameId: id,
        pullId: (await row()).livePullId!,
        decision: "sent_back",
        staffUserId: "checker",
        decidedAt: new Date(clock.epochMs()),
        parts: { create: [{ part: "about", reason: "unclear" }] },
      } as never,
    });
    await save(leos(), "about", { about: "Sneaked in." });
    const checks = createChecks({ files } as never, clock),
      again = (hand: { personId: string; edits: boolean }) =>
        checks.askAgain(fern, slug, "Please look.", async () => undefined, hand);
    await expect(again({ personId: "leo", edits: true })).rejects.toMatchObject({ status: 403 });
    await expect(again({ personId: "mia", edits: false })).rejects.toMatchObject({ status: 409 });
    expect([(await row()).pendingSince, await db.appeal.count({ where: { userId: fern } })]).toEqual([null, 0]);
    // The page that shows Leo's words can ask, about just those.
    const mia = { personId: "mia", edits: false },
      from = (seen: Date | null) => checks.askAgain(fern, slug, "Please look.", async () => undefined, mia, seen);
    await expect(from(new Date(1))).rejects.toMatchObject({
      status: 409,
      message: "It changed while you were looking. Look at it again.",
    });
    await from((await row()).changedAt);
    expect([
      (await row()).pendingSince,
      await db.appeal.count({ where: { userId: fern } }),
      await db.gameEdit.count({ where: { gameId: id } }),
    ]).toEqual([expect.any(Date), 1, 0]);
    // Ruken sends it back again. Mia said yes to those words, so nothing in it is new to her.
    await db.game.update({ where: { id }, data: { pendingSince: null, pendingPullId: null, toFix: ["about"] } });
    expect((await askedOf(await ofGame(mias())))?.waits).toBe(false);
    await mias().takeBackHeld(slug, fern);
  }));

it("shows an Owner what goes, what is put in its place, and what followers are told", () =>
  inside(async () => {
    const key = "pictures/" + GAMES[0].publicId + "/0123456789abcdef.png",
      at = new Date(clock.epochMs()),
      game = await ofGame(leos());
    const post = await db.gameUpdate.create({
      data: { gameId: id, title: "Cliffs", body: "New cliffs.", pictureKey: key, waiting: false, publishedAt: at },
    });
    await updatesOf(game, clock).save({ pictureKey: null }, post.id);
    await updatesOf(game, clock).save({ title: "Boats", body: "Boats are here.", tellFollowers: true });
    const old = await db.gamePicture.findFirstOrThrow({ where: { gameId: id }, orderBy: { position: "asc" } });
    await db.gameHeldPicture.create({
      data: {
        gameId: id,
        key,
        alt: "New",
        contentType: "image/png",
        bytes: 10,
        width: 8,
        height: 8,
        position: old.position,
      },
    });
    const { posts, pictures } = await mediaToOk(await ofGame(mias()));
    expect(posts.find(one => one.id === post.id)).toMatchObject({
      picture: null,
      was: { title: "Cliffs", picture: "/media/" + key },
      tells: false,
    });
    expect(posts.find(one => one.title === "Boats")).toMatchObject({ was: null, tells: true });
    expect(pictures).toMatchObject([{ src: "/media/" + key, was: { src: "/media/" + old.key } }]);
    await mias().takeBackHeld(slug, fern);
  }));

it("leaves a game that an Owner took off as it is", () =>
  inside(async () => {
    await mias().takeOff(slug, fern);
    const post = await db.gameUpdate.findFirstOrThrow({ where: { gameId: id, waiting: false } }),
      game = await ofGame(leos());
    for (const change of [
      () => save(leos(), "about", { about: "While it's off." }),
      () => updatesOf(game, clock).remove(post.id),
      () => updatesOf(game, clock).save({ title: "New", body: "News" }),
    ])
      await expect(change()).rejects.toMatchObject({ status: 409 });
    // Putting it back is an Owner's, and pressing it does nothing to its files either.
    const { changedAt, connectHosts } = await row(),
      pulls = () => db.gamePull.count({ where: { gameId: id } }),
      before = await pulls();
    await save(mias(), "websites", { connectHosts: ["near.test"] });
    const changed = await row(),
      url = new URL("https://ruken.test/");
    expect(
      (
        await state({
          url,
          params: { game: slug },
          locals: { root, viewer: { userId: fern }, person: { userId: "leo" }, studio: { id: fern, role: "edit" } },
          request: new Request(url, {
            method: "POST",
            headers: { origin: url.origin },
            body: JSON.stringify({ action: "put-back" }),
          }),
        } as never)
      ).status,
    ).toBe(403);
    expect([await row(), await pulls()]).toEqual([changed, before]);
    await db.game.update({ where: { id }, data: { changedAt, connectHosts } });
    await mias().putBack(slug, fern);
    expect((await row()).state).toBe("live");
  }));

it("tells someone who can edit only of achievements and languages in the inbox, and lets an ask go with whoever leaves", () =>
  inside(async () => {
    expect((await forMaker(fern, { clock, edits: true })).notices).toEqual([]);
    expect((await forMaker(fern, { clock })).notices.length).toBeGreaterThan(0);
    const at = new Date(clock.epochMs()),
      sentBack = { gameId: id, version: 1, decision: "sent_back", note: null, byId: "mia", at } as const;
    await db.gameEdition.create({
      data: {
        id: "e1",
        gameId: id,
        code: "uncensored",
        name: "Uncensored",
        line: "More of it.",
        adults: true,
        version: 1,
        changedAt: at,
        createdAt: at,
      },
    });
    await db.languageDraft.create({ data: { id: "l1", gameId: id, code: "fr", lines: [], version: 1, updatedAt: at } });
    await db.listingCheck.createMany({
      data: [
        { ...sentBack, kind: "edition", listingId: "e1", code: "uncensored", reasons: ["wrong_age"] },
        { ...sentBack, kind: "language", listingId: "l1", code: "fr", reasons: [] },
      ],
    });
    expect((await forMaker(fern, { clock, edits: true })).notices).toMatchObject([{ name: "Français" }]);
    expect(JSON.stringify((await forMaker(fern, { clock })).notices)).toContain("Uncensored");
    await save(leos(), "about", { about: "The last of Leo." });
    await leos().askOwner(slug, fern);
    expect(await removeMember("mia", fern, "leo", clock)).toEqual({ done: true });
    expect(await db.gameEdit.count({ where: { byId: "leo" } })).toBe(0);
    // What they changed stays, and so does the ask, without their name.
    expect(await askedOf(await ofGame(mias()))).toMatchObject({ ask: { by: null, back: null }, who: {} });
    expect((await row()).heldAnswers).toEqual({ about: "The last of Leo." });
    // What they began before that and is only written now is refused, so their name can't come back.
    for (const late of [
      () => save(leos(), "about", { about: "Late." }),
      () => leos().askOwner(slug, fern),
      async () => makingAchievements(await ofGame(leos()), { open: true, clock }).add({ name: "Late" }),
    ])
      await expect(late()).rejects.toMatchObject({ status: 403 });
    expect(
      (await db.gameEdit.count({ where: { byId: "leo" } })) + (await db.ownerAsk.count({ where: { byId: "leo" } })),
    ).toBe(0);
    // Someone who was an Owner when they began, and isn't one now, does no Owner's work either.
    await setRole("mia", fern, "joe", "edit", clock);
    await expect(by("joe", "owner").takeOff(slug, fern)).rejects.toMatchObject({ status: 403 });
    await setRole("mia", fern, "joe", "owner", clock);
    const { pendingPullId } = await row();
    await expect(
      bring("<p>Late", by("joe", "owner"), () => setRole("mia", fern, "joe", "edit", clock)),
    ).rejects.toMatchObject({ status: 403 });
    // Nor does a copy that was being made to send the game with.
    await setRole("mia", fern, "joe", "owner", clock);
    await save(mias(), "websites", { connectHosts: ["late.test"] });
    const joes = await ofGame(by("joe", "owner"));
    await setRole("mia", fern, "joe", "edit", clock);
    await expect(gameFilesOf(root).settle(joes, async () => undefined, true)).rejects.toMatchObject({ status: 403 });
    expect(await row()).toMatchObject({ pendingPullId, pendingSince: null });
    await mias().takeBackHeld(slug, fern, "other_websites");
    // The last Owner closes the studio and takes its games off, whatever waits in them.
    await removeMember("mia", fern, "joe", clock);
    expect((await row()).heldAnswers).not.toBeNull();
    expect(await leaveStudio("mia", fern, "off", clock)).toEqual({ done: true });
    expect(await row()).toMatchObject({ state: "taken_off", heldAnswers: null, pendingSince: null });
  }));
