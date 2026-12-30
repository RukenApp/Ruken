import { afterAll, beforeAll, beforeEach, expect, it } from "bun:test";
import { seed } from "../../../scripts/seed-preview.ts";
import { createGames, ownGameOr404 } from "../../../src/features/games/games.ts";
import { playRepository } from "../../../src/features/play/repository.ts";
import { startPlay } from "../../../src/features/play/sessions.ts";
import { tries, type TryLink } from "../../../src/features/playtest/tries.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { actions, load as page } from "../../../src/routes/make/[game]/try/+page.server.ts";
import { load as open } from "../../../src/routes/try/[token]/+page.server.ts";
import type { PrismaClient } from "../../support/generated/prisma/client.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

let database: TestDatabase;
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
  // A copy of files is never deleted, so every test shares this one.
  await database.prisma.gamePull.create({
    data: {
      id: UPDATE,
      gameId,
      commitSha: "a".repeat(40),
      fileCount: 1,
      totalBytes: 1n,
      pulledAt: later(1),
      connectHosts: ["api.example.com"],
    },
  });
}, 60000);
afterAll(async () => {
  await database?.stop();
});

const DAY = 86_400_000;
const now = new Date();
const later = (days: number) => new Date(+now + days * DAY);
const player = {
  userId: "seed-member-three",
  ageBand: "adult",
  ageVerified: true,
  isMember: false,
  isStaff: false,
} as const;
const stranger = { ...player, userId: "seed-member-two" };
const maker = { ...player, userId: "seed-maker-pixel" };
const slug = "test-soon",
  gameId = "seed-game-soon";
const at = (when = now) => tries({ opensAt: null }, when);
const mine = () => ownGameOr404(createGames(), slug, maker.userId);
const UPDATE = "seed-try-update";

beforeEach(async () => {
  const db = database.prisma;
  await db.tryLink.deleteMany();
  await db.playtester.deleteMany({ where: { gameId } });
  await db.gameReview.deleteMany({ where: { pullId: UPDATE } });
  await db.game.update({
    where: { id: gameId },
    data: {
      state: "live",
      releasedAt: later(100),
      ageRating: "age_7",
      heldAgeRating: null,
      heldContentMarks: [],
      contentMarks: [],
      playtestAsking: true,
      pendingPullId: null,
    },
  });
  await db.playtester.create({ data: { gameId, userId: player.userId, state: "in", via: "ask", decidedAt: now } });
});

const event = (viewer: object | null, rest: object) =>
  ({
    setHeaders() {},
    getClientAddress: () => "127.0.0.1",
    locals: { viewer, root: { opensAt: null } },
    ...rest,
  }) as never;
const opening = async (token: string, viewer: object | null) =>
  open(event(viewer, { params: { token }, url: new URL("https://ruken.test/try/" + token) }));

it("makes one link on the first ask, keeps it for seven days, and then only makes another when asked", async () => {
  await request(async () => {
    const game = await mine();
    const both = await Promise.all([at().linkOf(game), at().linkOf(game)]);
    expect(both[0]).toEqual(both[1] as TryLink);
    const { token, until } = both[0];
    expect(token).toMatch(/^[a-z2-7]{10}$/);
    expect(until).toEqual(later(7));
    expect(await at(new Date(+later(7) - 1)).working(game)).toEqual({ token, until });
    expect(await at(later(7)).linkOf(game)).toEqual({ token, until: null });
    const [next, same] = await Promise.all([at(later(7)).working(game), at(later(7)).working(game)]);
    expect(next).toEqual(same as TryLink);
    expect(next.token).not.toBe(token);
    expect(next.until).toEqual(later(14));
    expect(await database.prisma.tryLink.count()).toBe(1);
    // The old one names nothing any more.
    expect(await at(later(7)).open(token, maker)).toEqual({ to: "stopped" });
  });
});

it("opens for the maker and the playtesters of a game that isn't out, and for nobody else", async () => {
  await request(async () => {
    const db = database.prisma,
      { token } = await at().linkOf(await mine());
    expect(await at().open(token, maker)).toEqual({ to: "own", slug });
    expect(await at().open(token, player)).toEqual({ to: "play", slug, marks: [] });
    for (const viewer of [stranger, { ...stranger, isStaff: true }])
      expect(await at().open(token, viewer)).toEqual({ to: "page", slug, soon: true });
    for (const state of ["asked", "declined", "removed"] as const) {
      await db.playtester.updateMany({
        where: { gameId },
        data: { state, askedAt: now, decidedAt: state === "asked" ? null : now },
      });
      expect(await at().open(token, player), state).toEqual({ to: "page", slug, soon: true });
    }
    await db.playtester.updateMany({ where: { gameId }, data: { state: "in" } });
    expect(await at(later(7)).open(token, maker)).toEqual({ to: "renew", slug });
    expect(await at(later(7)).open(token, player)).toEqual({ to: "stopped" });
    for (const bad of ["", "abcdefg234", "ABCDEFGHIJ", "../make"])
      expect(await at().open(bad, maker), bad).toEqual({ to: "stopped" });
    // Once it is out it is a game like any other.
    await db.game.update({ where: { id: gameId }, data: { releasedAt: later(-1) } });
    expect(await at().open(token, player)).toEqual({ to: "page", slug, soon: false });
    expect(at().toPlaytesters(await mine())).toBe(false);
    // One with no page names nothing to anyone but its maker.
    await db.game.update({ where: { id: gameId }, data: { state: "taken_off" } });
    expect(await at().open(token, player)).toEqual({ to: "missing" });
    // It has nothing to try, which its try page knows what to do about.
    expect(await at().open(token, maker)).toEqual({ to: "renew", slug });
    expect(at().has(await mine())).toBe(false);
  });
});

it("opens the maker's own test for a studio's owners, and not for someone who sees its numbers", async () => {
  await request(async () => {
    const { token } = await at().linkOf(await mine());
    const on = (role: "owner" | "numbers") => ({
      ...stranger,
      teams: [{ id: maker.userId, name: "Pixel", handle: null, role, working: false }],
    });
    expect(await at().open(token, on("owner"))).toEqual({ to: "own", slug });
    expect(await at().open(token, on("numbers"))).toEqual({ to: "page", slug, soon: false });
    // So does a playtester who was asked onto the team since.
    expect(await at().open(token, { ...on("numbers"), userId: player.userId })).toEqual({
      to: "page",
      slug,
      soon: false,
    });
    expect(await at(later(7)).open(token, on("owner"))).toEqual({ to: "renew", slug });
    expect(await at(later(7)).open(token, on("numbers"))).toEqual({ to: "stopped" });
    await expect(opening(token, on("owner"))).rejects.toMatchObject({
      status: 303,
      location: "/make/" + slug + "/play?from=try",
    });
  });
});

it("sends each person who opens a link to their own place, and a signed out one to sign in first", async () => {
  await request(async () => {
    const { token } = await at().linkOf(await mine());
    await expect(opening(token, null)).rejects.toMatchObject({
      status: 303,
      location: "/sign-in?next=" + encodeURIComponent("/try/" + token),
    });
    await expect(opening(token, maker)).rejects.toMatchObject({
      status: 303,
      location: "/make/" + slug + "/play?from=try",
    });
    await expect(opening(token, stranger)).rejects.toMatchObject({ status: 303, location: "/g/" + slug + "?try" });
    expect(await opening("abcdefg234", stranger)).toMatchObject({ stopped: true });
    // Too young for it: not even its name.
    await database.prisma.game.update({ where: { id: gameId }, data: { ageRating: "age_16" } });
    await expect(opening(token, { ...stranger, ageBand: "under16" })).rejects.toMatchObject({ status: 404 });
    await database.prisma.tryLink.updateMany({ data: { madeAt: later(-8) } });
    await expect(opening(token, maker)).rejects.toMatchObject({ status: 303, location: "/make/" + slug + "/try" });
  });
});

it("says what is in the newest files when they are the ones for adults", async () => {
  await request(async () => {
    const db = database.prisma,
      { token } = await at().linkOf(await mine());
    await db.game.update({
      where: { id: gameId },
      data: { pendingPullId: UPDATE, heldAgeRating: "age_18", heldContentMarks: ["gore"] },
    });
    const unproven = { ...player, ageVerified: false };
    expect(await opening(token, unproven)).toMatchObject({ gate: { marks: ["gore"] } });
    for (const [live, both] of [
      ["drugs", ["drugs", "gore"]],
      ["none", ["gore"]],
    ] as const) {
      await db.game.update({ where: { id: gameId }, data: { ageRating: "age_18", contentMarks: [live] } });
      expect(await opening(token, unproven)).toMatchObject({ gate: { marks: both } });
    }
    await db.game.update({
      where: { id: gameId },
      data: {
        pendingPullId: null,
        heldAgeRating: null,
        heldContentMarks: [],
        ageRating: "age_18",
        contentMarks: ["drugs"],
      },
    });
    expect(await opening(token, unproven)).toMatchObject({ gate: { marks: ["drugs"] } });
  });
});

it("shows its page to the maker alone, and makes a new link only from this site and only once the old one stopped", async () => {
  await request(async () => {
    const url = new URL("https://ruken.test/make/" + slug + "/try");
    const asked = (viewer: object | null, origin = url.origin) =>
      event(viewer, {
        params: { game: slug },
        url,
        request: new Request(url, { method: "POST", headers: { origin } }),
      });
    await expect(page(asked(stranger))).rejects.toMatchObject({ status: 404 });
    await expect(page(asked(null))).rejects.toMatchObject({ status: 303 });
    const shown = (await page(asked(maker))) as { link: string; stopped: boolean };
    expect(shown).toMatchObject({ slug, stopped: false, playtesters: true });
    await expect(actions.new!(asked(maker, "https://other.test"))).rejects.toMatchObject({ status: 403 });
    await expect(actions.new!(asked(stranger))).rejects.toMatchObject({ status: 404 });
    await actions.new!(asked(maker));
    expect(await page(asked(maker))).toMatchObject({ link: shown.link });
    await database.prisma.tryLink.updateMany({ data: { madeAt: later(-7) } });
    expect(await page(asked(maker))).toMatchObject({ link: shown.link, stopped: true });
    await actions.new!(asked(maker));
    const next = (await page(asked(maker))) as typeof shown;
    expect(next.stopped).toBe(false);
    expect(next.link).not.toBe(shown.link);
    // Nothing to try: the page leads home.
    await database.prisma.game.update({ where: { id: gameId }, data: { state: "taken_off" } });
    await expect(page(asked(maker))).rejects.toMatchObject({ status: 303, location: "/make/" + slug });
  });
});

it("gives a playtester who tries the newest files, by the stricter age, and never ones staff sent back", async () => {
  await request(async () => {
    const db = database.prisma,
      live = (await mine()).livePullId!;
    await db.game.update({ where: { id: gameId }, data: { pendingPullId: UPDATE, heldAgeRating: "age_16" } });
    const play = async (viewer: object) => {
      const started = await startPlay(
        {
          clock: new TestClock(now.toISOString()),
          repository: playRepository(),
          siteOrigin: "https://app.test",
          passSecret: "test",
          address: host => "https://" + host + ".games.test",
          rateLimiter: { hit: async () => ({ allowed: true }) },
        },
        { slug, viewer: { ...player, isPlaytester: true, ...viewer }, clientAddress: "127.0.0.1" },
      );
      if ("refused" in started) return started.refused;
      const { pullId, basis } = await db.playSession.findUniqueOrThrow({
        where: { id: started.session.id },
        select: { pullId: true, basis: true },
      });
      return [pullId, basis];
    };
    expect(await play({ tries: true })).toEqual([UPDATE, "playtest"]);
    // A member's or staff's try is a playtest too, so it never counts for pay.
    expect(await play({ tries: true, isMember: true, isStaff: true })).toEqual([UPDATE, "playtest"]);
    // Play on its page is still what passed its check, and nobody gets there by saying they try.
    expect(await play({})).toEqual([live, "playtest"]);
    expect(await play({ tries: true, isPlaytester: false })).toBe("not-out");
    expect(await play({ tries: true, ageBand: "under16" })).toBe("missing");
    expect(await play({ ageBand: "under16" })).toEqual([live, "playtest"]);
    await db.gameReview.create({
      data: { gameId, pullId: UPDATE, decision: "sent_back", staffUserId: stranger.userId, decidedAt: now },
    });
    expect(await play({ tries: true })).toEqual([live, "playtest"]);
  });
});
