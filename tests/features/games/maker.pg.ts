import { answering } from "../../../src/lib/server/answering.ts";
import { afterAll, beforeAll, expect, it } from "bun:test";
import { POST as answers } from "../../../src/routes/api/make/[game]/answers/+server.ts";
import { POST as sendGame } from "../../../src/routes/api/make/[game]/send/+server.ts";
import { POST as state } from "../../../src/routes/api/make/[game]/state/+server.ts";
import { GAMES, seed } from "../../../scripts/seed-preview.ts";
import {
  applyDecision,
  createGames,
  gamesRepository,
  pullLanded,
  pullRefused,
  setPlaytestAsking,
  gamePage,
  contentMarks,
  type ContentAnswers,
} from "../../../src/features/games/games.ts";
import { feedRepository } from "../../../src/features/feed/repository.ts";
import { withBadges } from "../../../src/routes/feed/viewer.server.ts";
import { createFeedService } from "../../../src/features/feed/service.ts";
import { createSearch } from "../../../src/features/feed/search.ts";
import { mayPlay } from "../../../src/features/play/may-play.ts";
import { playRepository } from "../../../src/features/play/repository.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import type { PrismaClient } from "../../support/generated/prisma/client.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

let database: TestDatabase;
const clock = new TestClock("2026-12-18T16:00:00Z");
const maker = "seed-maker-pixel";
const none: ContentAnswers = {
  fighting: "none",
  scary: "none",
  language: "none",
  drugs: "none",
  nudity: "none",
  gambling: "none",
  jokes: "none",
  lootBoxes: "none",
};
const adult = { ...none, nudity: "sex_or_nudity", drugs: "drugs", fighting: "blood" } as const;
const member = {
  userId: "seed-member-one",
  ageBand: "adult",
  ageVerified: true,
  isMember: true,
  isStaff: false,
} as const;
const games = createGames(gamesRepository(), clock);
const handle = databasePerRequest(
  () => database.prisma,
  () => {},
);
const request = (work: () => Promise<void>) =>
  handle({
    event: {} as never,
    resolve: async () => {
      await work();
      return new Response();
    },
  });
beforeAll(async () => {
  database = await startTestDatabase();
  await seed(database.prisma as unknown as PrismaClient);
}, 60000);
afterAll(async () => {
  await database?.stop();
});

/** On the maker's team, only to see its numbers. */
const looker = [{ id: maker, name: "Pixel Fern", handle: "fern", role: "numbers", working: true }] as const;

it("offers the upcoming seed for Wishlist before search, More and Play at its release instant", async () => {
  await request(async () => {
    const clock = new TestClock("2027-06-01T16:59:59.999Z");
    const repo = feedRepository(clock);
    const feed = createFeedService({ ...repo, clock, media: key => key });
    const search = createSearch({ ...repo, media: key => key });
    const slug = "test-soon";
    const play = await playRepository().gameBySlug(slug);
    expect(play).not.toBeNull();
    for (const out of [false, true]) {
      const now = new Date(clock.epochMs());
      expect(!!(await repo.liveGameBySlug(slug))).toBe(out);
      expect((await repo.liveGames()).some(g => g.slug === slug)).toBe(out);
      expect((await repo.soonGames()).some(g => g.slug === slug)).toBe(!out);
      const clip = (await feed.page(null)).clips.find(c => c.slug === slug);
      expect(clip).toBeDefined();
      expect(clip?.soon).toBe(out ? undefined : true);
      expect(clip?.earlyPlay).toBeUndefined();
      expect(clip).not.toHaveProperty("releasedAt");
      expect((await search.find("Solar Hop")).games.some(g => g.slug === slug)).toBe(out);
      const page = await gamePage(GAMES[0].slug, null, clock);
      if (page.state !== "ready") throw new Error("Missing page");
      expect(page.more.some(g => g.slug === slug)).toBe(out);
      expect(mayPlay(play, member, now)).toMatchObject(out ? { basis: "member" } : { refused: "not-out" });
      expect(mayPlay(play, { ...member, userId: maker }, now)).toMatchObject({ basis: "own_game" });
      expect(mayPlay(play, { ...member, isStaff: true }, now)).toMatchObject({ basis: "staff" });
      expect(mayPlay(play, { ...member, teams: looker }, now)).toMatchObject({ basis: "own_game" });
      clock.advance(1);
    }
    await setPlaytestAsking("seed-game-soon", false);
    expect(await database.prisma.game.findUnique({ where: { slug } })).toMatchObject({ playtestAsking: false });
  });
});

it("shows Wishlist unless the viewer may play early and never gives the clip a day", async () => {
  await request(async () => {
    const repo = feedRepository(clock);
    const feed = createFeedService({ ...repo, clock, media: key => key });
    const first = await feed.page(null);
    for (const [viewer, earlyPlay] of [
      [null, undefined],
      [member, undefined],
      [{ ...member, userId: maker }, "play"],
      [{ ...member, isStaff: true }, "play"],
      [{ ...member, userId: "seed-member-two" }, "startPlaytesting"],
      [{ ...member, teams: looker }, "play"],
      [{ ...member, userId: "seed-member-two", teams: looker }, "play"],
    ] as const) {
      const page = await withBadges(structuredClone(first), { root: { opensAt: null }, viewer } as App.Locals);
      const clip = page?.clips.find(c => c.slug === "test-soon");
      expect(clip?.soon).toBe(true);
      expect(clip?.earlyPlay).toBe(earlyPlay);
      if (viewer === member) expect(clip?.wishlisted).toBe(true);
      expect(clip).not.toHaveProperty("releasedAt");
    }
  });
});

it("uses feed ages for upcoming games on both Fresh and Followed", async () => {
  await request(async () => {
    // In the preview seed, seed-member-one mutes seed-maker-pixel.
    const viewerId = "seed-member-two";
    const repo = feedRepository(clock);
    const feed = createFeedService({ ...repo, clock, media: key => key, followedMakerIds: async () => [maker] });
    const game = { where: { slug: "test-soon" } };
    const db = database.prisma;
    const { ageRating, contentMarks } = await db.game.findUniqueOrThrow(game);
    try {
      for (const rating of ["age_16", "age_18"] as const) {
        await db.game.update({
          ...game,
          data: {
            ageRating: rating,
            contentMarks: rating === "age_18" ? ["sex_or_nudity"] : [],
          },
        });
        for (const band of ["under16", "under18", "adult"] as const) {
          const fresh = await feed.page(null, undefined, viewerId, band);
          const followed = await feed.followedPage(viewerId, band);
          for (const page of [fresh, followed.page]) {
            expect(page.clips.some(c => c.slug === "test-soon" && c.soon)).toBe(
              rating === "age_16" && band !== "under16",
            );
          }
        }
      }
    } finally {
      await db.game.update({ ...game, data: { ageRating, contentMarks } });
    }
  });
});

it("counts distinct members and free players in the week, excluding makers, staff and testers", async () => {
  await request(async () => {
    const { id: gameId, pullId, slug } = GAMES[1];
    const db = database.prisma;
    await db.game.update({ where: { id: gameId }, data: { showsPlayerCount: true } });
    const startedAt = new Date(clock.epochMs());
    const people = ["seed-member-one", "seed-member-two", "seed-maker-moss", "seed-staff-one", "seed-member-three"];
    for (const [index, basis] of (["member", "free_game", "own_game", "staff", "playtest"] as const).entries()) {
      const owner = { gameId, pullId, userId: people[index]! };
      const passId = String(index).repeat(22);
      await db.playPass.create({
        data: { ...owner, id: passId, madeAt: startedAt, expiresAt: new Date(+startedAt + 60000) },
      });
      await db.playSession.create({
        data: { ...owner, id: passId, passId, startedAt, basis, tokenHash: "a".repeat(64) },
      });
    }
    expect(await gamePage(slug, null, clock)).toMatchObject({ week: "Fewer than 10" });
    const extra = Array.from({ length: 8 }, (_, n) => "test-week-" + n);
    await db.user.createMany({ data: extra.map(id => ({ id, name: id, email: id + "@test.invalid" })) });
    for (const [index, userId] of [...extra, extra[0]!].entries()) {
      const id = "w" + String(index).repeat(21);
      const owner = { gameId, pullId, userId, id };
      await db.playPass.create({ data: { ...owner, madeAt: startedAt, expiresAt: new Date(+startedAt + 60000) } });
      await db.playSession.create({
        data: { ...owner, passId: id, startedAt, basis: "member", tokenHash: "a".repeat(64) },
      });
    }
    expect(await gamePage(slug, null, clock)).toMatchObject({ week: 10 });
  });
});

it("runs all nine saves, checks missing answers and v4, and rejects a stale approval after a waiting edit", async () => {
  await request(async () => {
    const db = database.prisma;
    const userId = "seed-maker-moss";
    await expect(games.createGame(userId, "New")).rejects.toMatchObject({ status: 409, suggestion: "new-2" });
    const { id, slug } = await games.createGame(userId, "Small Fox");
    expect(await games.createGame(userId, "Small Fox", "small-fox")).toEqual({ id, slug });
    expect(await games.justBegun(userId, "Small Fox")).toEqual({ id, slug });
    expect(await games.justBegun(maker, "Small Fox")).toBeNull();
    const save = (question: string, fields = {}) => games.answers(slug, userId, { question, ...fields });
    const send = () => games.sendForReview(slug, userId);
    await expect(games.answers(slug, maker, { question: "about", about: "" })).rejects.toMatchObject({ status: 404 });
    await save("name", { name: "Silver Fox" });
    await expect(send()).rejects.toMatchObject({ question: "line" });
    await save("line", { oneLine: "Run fast." });
    await save("files", { repoFullName: "test/fox", repoBranch: "main", madeWith: "godot" });
    await expect(send()).rejects.toMatchObject({ question: "files" });
    const pullId = "pull-fox";
    await db.gamePull.create({
      data: {
        gameId: id,
        id: pullId,
        commitSha: "e".repeat(40),
        connectHosts: ["fox.example"],
        fileCount: 1,
        totalBytes: 1,
        pulledAt: new Date(clock.epochMs()),
      },
    });
    await pullRefused(id, "Wrong folder", clock);
    await expect(send()).rejects.toThrow("need fixing");
    await pullLanded(id, pullId, clock);
    await expect(save("clips")).rejects.toThrow("clip");
    const clip = await db.gameClip.create({
      data: {
        gameId: id,
        shape: "wide",
        contentType: "video/mp4",
        bytes: 10,
        key: "clips/foxfoxfoxx/wide-0000000000000000.mp4",
      },
    });
    await expect(send()).rejects.toThrow("finish getting ready");
    await db.gameClip.update({ where: { id: clip.id }, data: { ladder: [720], encodedAt: new Date(0) } });
    await expect(send()).rejects.toThrow("three pictures");
    await db.gamePicture.createMany({
      data: [0, 1, 2].map(position => ({
        gameId: id,
        position,
        key: `pictures/foxfoxfoxx/${String(position).repeat(16)}.jpg`,
        alt: "Fly",
        bytes: 3,
        contentType: "image/jpeg",
      })),
    });
    await save("clips");
    await save("about", { about: "" });
    await save("kind", { kind: ["jumping", "cute"] });
    await save("facts", {
      controls: ["touch"],
      playerModes: ["online"],
      serverAreas: ["anywhere"],
      playsOffline: false,
    });
    await save("facts", { controls: ["touch"], playerModes: ["alone"], playsOffline: true });
    await expect(save("whats-in", { contentAnswers: { ...none, gambling: "real" } })).rejects.toThrow("real-money");
    await save("whats-in", { contentAnswers: adult });
    await expect(send()).rejects.toMatchObject({ question: "when" });
    await save("when", { release: null });
    await expect(answering({ language: "en", hides: new Set(["adults"]) }, send)).rejects.toThrow("18+ games for now");
    await db.user.update({ where: { id: userId }, data: { adultOn: null } });
    await expect(send()).rejects.toThrow("18 or older");
    await save("whats-in", { contentAnswers: { ...none, drugs: "drugs" } });
    await db.makerAgreement.create({ data: { userId, version: "4", acceptedAt: new Date(0) } });
    await expect(send()).rejects.toThrow("maker agreement");
    await games.recordAgreement(userId);
    await games.recordAgreement(userId);
    await db.game.update({ where: { id }, data: { playsOn: null } });
    await send();
    const waiting = await db.game.findUniqueOrThrow({ where: { id } });
    expect(waiting).toMatchObject({
      state: "waiting",
      playsOn: "phone_and_computer",
      serverAreas: [],
      pendingPullId: pullId,
      pendingSince: new Date(clock.epochMs()),
      ageRating: "age_16",
      contentMarks: [],
    });
    expect(Object.keys(waiting.contentAnswers!)).toHaveLength(8);
    expect(mayPlay(await playRepository().gameBySlug(slug), { ...member, userId })).toMatchObject({
      basis: "own_game",
      pullId,
      game: { connectHosts: ["fox.example"] },
    });
    await expect(save("name", { name: "Blue Fox", slug: "blue-fox" })).rejects.toThrow("address");
    await save("line", { oneLine: "Run faster." });
    const decision = { decision: "accepted", state: "waiting", pullId, seen: waiting.changedAt } as const;
    await expect(applyDecision(id, decision, clock)).rejects.toMatchObject({ status: 409 });
    const next = await db.game.findUniqueOrThrow({ where: { id } });
    expect(next.state).toBe("waiting");
    expect(next.changedAt! > waiting.changedAt!).toBe(true);
    await applyDecision(id, { ...decision, seen: next.changedAt }, clock);
    expect(await db.game.findUnique({ where: { id } })).toMatchObject({
      state: "live",
      releasedAt: new Date(clock.epochMs()),
    });
  });
});

it("keeps a draft's right-away answer separate from the eight content topics when saved first", async () => {
  await request(async () => {
    const { slug, id } = await games.createGame(maker, "Early Bird");
    const read = () => games.gameForMaker(slug, maker);
    await games.answers(slug, maker, { question: "when", release: null });
    expect(await read()).toMatchObject({ releaseAnswered: true, contentAnswers: null });
    await games.answers(slug, maker, { question: "whats-in", contentAnswers: none });
    const game = await read();
    expect(game?.releaseAnswered).toBe(true);
    expect(game?.contentAnswers).toEqual(none);
    expect((await database.prisma.game.findUniqueOrThrow({ where: { id } })).contentAnswers).toEqual({
      ...none,
      rightAway: true,
    });
  });
});

it("keeps a landed pull for edits to the held target, then clears it when returning to the live repo", async () => {
  await request(async () => {
    const { id, slug } = GAMES[3];
    const db = database.prisma;
    const { repoFullName } = await db.game.update({ where: { id }, data: { repoBranch: "main" } });
    const files = { question: "files", repoFullName: "test/second", repoBranch: "main", madeWith: "godot" };
    await games.answers(slug, maker, files);
    const pullId = "pull-second";
    await db.gamePull.create({
      data: {
        gameId: id,
        id: pullId,
        commitSha: "b".repeat(40),
        fileCount: 1,
        totalBytes: 1,
        pulledAt: new Date(clock.epochMs()),
      },
    });
    await pullLanded(id, pullId, clock);
    await games.answers(slug, maker, { ...files, madeWith: "unity", connectHosts: ["new.test"] });
    expect(await games.gameForMaker(slug, maker)).toMatchObject({ pendingPullId: pullId, pullProblem: null });
    await games.sendLiveChanges(slug, maker);
    await games.answers(slug, maker, { ...files, repoFullName });
    expect(await games.gameForMaker(slug, maker)).toMatchObject({
      pendingPullId: null,
      pullProblem: expect.any(String),
    });
    await expect(games.sendLiveChanges(slug, maker)).rejects.toMatchObject({ question: "files" });
  });
});

it("lets the maker withdraw a sent-back part and resend the other held changes", async () => {
  await request(async () => {
    const { id, slug, pullId } = GAMES[4];
    await games.answers(slug, maker, { question: "about", about: "New words" });
    await games.answers(slug, maker, { question: "line", oneLine: "Catch the stars." });
    await games.sendLiveChanges(slug, maker);
    const sent = await games.gameForMaker(slug, maker);
    await applyDecision(
      id,
      { decision: "sent_back", state: "live", pullId, parts: ["about"], seen: sent!.changedAt },
      clock,
    );
    await games.takeBackHeld(slug, maker, "about");
    await games.sendLiveChanges(slug, maker);
    expect(await games.gameForMaker(slug, maker)).toMatchObject({
      toFix: [],
      heldAnswers: { one_line: "Catch the stars." },
      pendingSince: new Date(clock.epochMs()),
    });
  });
});

it("allows other live changes with a legacy one-line description until the maker edits it", async () => {
  await request(async () => {
    const { id, slug } = GAMES[5];
    const oneLine = "x".repeat(100);
    await database.prisma.game.update({ where: { id }, data: { oneLine } });
    await games.answers(slug, maker, { question: "about", about: "A new story." });
    await games.sendLiveChanges(slug, maker);
    expect(await games.gameForMaker(slug, maker)).toMatchObject({ oneLine, pendingSince: new Date(clock.epochMs()) });
    await expect(games.answers(slug, maker, { question: "line", oneLine })).rejects.toThrow("60 characters");
  });
});

it("can take down a previously live game while it waits for another review", async () => {
  await request(async () => {
    const { id, slug, pullId } = GAMES[6];
    const waiting = await database.prisma.game.update({
      where: { id },
      data: {
        state: "waiting",
        pendingPullId: pullId,
        pendingSince: new Date(clock.epochMs()),
      },
    });
    await applyDecision(
      id,
      { state: "waiting", pullId, decision: "taken_down", reason: "Rules", seen: waiting.changedAt },
      clock,
    );
    expect(await games.gameForMaker(slug, maker)).toMatchObject({
      state: "taken_down",
      pendingPullId: null,
      pendingSince: null,
    });
  });
});

it("holds facts, words and rating together through send-back, and applies them under the game lock", async () => {
  await request(async () => {
    const { id, slug, pullId } = GAMES[0];
    const db = database.prisma;
    const read = () => db.game.findUniqueOrThrow({ where: { id } });
    const save = (question: string, fields: object) => games.answers(slug, maker, { question, ...fields });
    const acceptedSeenAt = new Date(clock.epochMs() - 1000);
    const old = await db.game.update({ where: { id }, data: { acceptedSeenAt } });
    await save("files", {
      repoFullName: "test/new",
      repoBranch: "main",
      madeWith: "godot",
      connectHosts: ["new.test"],
    });
    await games.takeBackHeld(slug, maker, "other_websites");
    expect((await games.gameForMaker(slug, maker))!.heldAnswers).toEqual({
      files: { repoFullName: "test/new", repoBranch: "main", repoFolder: "", madeWith: "godot", zipName: null },
    });
    await games.takeBackHeld(slug, maker, "files");
    expect(await games.gameForMaker(slug, maker)).toMatchObject({ heldAnswers: null, pullProblem: null });
    await save("about", { about: "New words" });
    await save("facts", { playerModes: ["alone"], playsOffline: true });
    await save("whats-in", { contentAnswers: adult });
    await games.sendLiveChanges(slug, maker);
    const held = await read();
    expect(held).toMatchObject({
      about: old.about,
      playsOn: "phone_and_computer",
      ageRating: "age_3",
      contentMarks: [],
      heldAgeRating: "age_18",
      heldContentMarks: ["sex_or_nudity", "gore", "drugs"],
      heldAnswers: { about: "New words" },
    });
    await applyDecision(
      id,
      { decision: "sent_back", state: "live", pullId, parts: ["about"], seen: held.changedAt },
      clock,
    );
    expect(await read()).toMatchObject({ state: "live", heldAnswers: held.heldAnswers, pendingSince: null });
    await expect(games.sendLiveChanges(slug, maker)).rejects.toThrow("Fix");
    await save("about", { about: "Better words" });
    await games.sendLiveChanges(slug, maker);
    const decision = { decision: "accepted", state: "live", pullId, seen: (await read()).changedAt } as const;
    await expect(
      db.$transaction(async tx => {
        await applyDecision(id, decision, clock, gamesRepository(db, tx));
        throw new Error("rollback");
      }),
    ).rejects.toThrow("rollback");
    expect(await read()).toMatchObject({ about: old.about, heldAgeRating: "age_18" });
    await applyDecision(id, decision, clock);
    expect(await read()).toMatchObject({
      acceptedSeenAt,
      about: "Better words",
      ageRating: "age_18",
      contentMarks: held.heldContentMarks,
      playsOn: "computer_only",
      serverAreas: [],
      heldAnswers: null,
      heldAgeRating: null,
      heldContentMarks: [],
      pendingPullId: null,
    });
    await save("whats-in", { contentAnswers: { ...none, drugs: "drugs" } });
    expect(await read()).toMatchObject({ heldAgeRating: "age_16", heldContentMarks: [] });
    await games.takeBackHeld(slug, maker, "age_rating");
    expect(await read()).toMatchObject({ heldAnswers: null, heldAgeRating: null, heldContentMarks: [] });
    for (const answers of [
      none,
      { ...none, fighting: "blood" },
      { ...none, drugs: "drugs" },
      { ...none, nudity: "nudity" },
    ] as const) {
      const marks = contentMarks("age_18", answers);
      await db.game.update({
        where: { id },
        data: { ageRating: "age_18", contentMarks: marks, heldAgeRating: "age_18", heldContentMarks: marks },
      });
      expect(await read()).toMatchObject({ contentMarks: marks, heldContentMarks: marks });
    }
    await db.game.update({
      where: { id },
      data: { ageRating: "age_16", contentMarks: [], heldAgeRating: "age_16", heldContentMarks: [] },
    });
  });
});

it("discards held assets on take-off, restores unchanged files, and rechecks edits made while off", async () => {
  await request(async () => {
    const { id, slug, publicId, pullId } = GAMES[2];
    const db = database.prisma;
    const game = await db.game.findUniqueOrThrow({ where: { id } });
    const userId = game.makerUserId;
    const picture = (n: number) => `pictures/${publicId}/${String(n).repeat(16)}.jpg`;
    const key = `clips/${publicId}/wide-1234567890abcdef.mp4`;
    await db.game.update({
      where: { id },
      data: { heldBannerKey: picture(1), heldAgeRating: "age_18", heldContentMarks: ["none"] },
    });
    await db.gameHeldClip.create({ data: { gameId: id, key, shape: "wide", bytes: 1, contentType: "video/mp4" } });
    await db.gameHeldPicture.create({
      data: { gameId: id, key: picture(2), bytes: 1, position: 0, contentType: "image/jpeg", alt: "Test" },
    });
    await db.gameUpdate.create({
      data: {
        gameId: id,
        title: "News",
        body: "Soon",
        waiting: true,
        pictureKey: picture(3),
        publishedAt: new Date(0),
      },
    });
    await db.gameUpdate.updateMany({
      where: { gameId: id, waiting: false },
      data: { heldTitle: "New", heldBody: "Update", heldPictureKey: picture(4) },
    });
    const keys = await games.takeOff(slug, userId);
    for (const removed of [key, picture(1), picture(2), picture(3), picture(4)]) expect(keys).toContain(removed);
    expect(await db.game.findUnique({ where: { id }, include: { heldPictures: true, heldClips: true } })).toMatchObject(
      {
        state: "taken_off",
        heldAnswers: null,
        heldAgeRating: null,
        heldBannerKey: null,
        heldContentMarks: [],
        heldClips: [],
        heldPictures: [],
      },
    );
    expect(
      await db.gameUpdate.count({
        where: {
          gameId: id,
          OR: [
            { waiting: true },
            { heldTitle: { not: null } },
            { heldBody: { not: null } },
            { heldPictureKey: { not: null } },
          ],
        },
      }),
    ).toBe(0);
    await games.putBack(slug, userId);
    expect(await games.gameForMaker(slug, userId)).toMatchObject({ state: "live", livePullId: pullId });
    await expect(games.throwAway(slug, userId)).rejects.toThrow("thrown away");
    await games.takeOff(slug, userId);
    await games.answers(slug, userId, { question: "about", about: "Changed while off" });
    await games.putBack(slug, userId);
    const waiting = await games.gameForMaker(slug, userId);
    expect(waiting?.state).toBe("waiting");
    await expect(games.throwAway(slug, userId)).rejects.toThrow("thrown away");
    await applyDecision(id, { decision: "accepted", state: "waiting", pullId, seen: waiting!.changedAt }, clock);
    await games.takeOff(slug, userId);
    expect(await games.throwAway(slug, userId)).toEqual(
      ["files", "clips", "pictures", "uploads"].map(s => s + "/" + publicId + "/"),
    );
    expect(await games.gameForMaker(slug, userId)).toBeNull();
  });
});

it("saves, sends and withdraws a live change through the browser APIs and clears it on takedown", async () => {
  await request(async () => {
    const slug = "test-soon";
    const url = new URL("https://example.test/api/make/test-soon/answers");
    const call = (route: typeof answers | typeof sendGame | typeof state, body: object) =>
      route({
        url,
        request: new Request(url, { method: "POST", headers: { origin: url.origin }, body: JSON.stringify(body) }),
        params: { game: slug },
        locals: { root: { files: new MemoryFileStore() }, viewer: { userId: maker } },
      } as never);
    const change = { question: "about", about: "Next round" };
    expect((await call(answers, change)).status).toBe(200);
    expect((await call(sendGame, {})).status).toBe(204);
    const pending = await games.gameForMaker(slug, maker);
    expect(pending?.pendingSince).toBeInstanceOf(Date);
    expect((await call(state, { action: "take-back-held", part: "about" })).status).toBe(204);
    expect(await games.gameForMaker(slug, maker)).toMatchObject({ heldAnswers: null, pendingSince: null });
    expect((await call(answers, change)).status).toBe(200);
    const game = (await games.gameForMaker(slug, maker))!;
    await applyDecision(
      game.id,
      {
        state: "live",
        pullId: game.livePullId!,
        decision: "taken_down",
        reason: "Rules",
        seen: game.changedAt,
      },
      clock,
    );
    expect(await games.gameForMaker(slug, maker)).toMatchObject({ state: "taken_down", heldAnswers: null });
    expect((await call(state, { action: "put-back" })).status).toBe(400);
  });
});
