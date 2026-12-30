// Moving a game someone already has into a studio, in a real database: whose may move and where to, what stays, and what goes along.
import { afterAll, beforeAll, expect, it } from "bun:test";
import { gamesBy, ownGameOr404, updatesOf } from "../../../src/features/games/games.ts";
import { answerReview, reviewRepository } from "../../../src/features/reviews/reviews.ts";
import {
  actingAt,
  handOf,
  movable,
  moveGame,
  setRole,
  startStudio,
  studiosOf,
  workIn,
} from "../../../src/features/studios/studios.ts";
import { teamsOf } from "../../../src/features/accounts/accounts.ts";
import type { PrismaClient } from "../../../src/lib/server/db.ts";
import { asRequest } from "../../support/books.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

let database: TestDatabase, db: PrismaClient;
beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
}, 60_000);
afterAll(async () => {
  await database?.stop();
});

const clock = new TestClock("2026-12-20T12:00:00Z"),
  now = () => new Date(clock.epochMs());
const inside = <T>(work: () => Promise<T>) => asRequest(db, work);
let made = 0;
async function person(name: string) {
  const handle = `${name}${++made}`;
  await db.user.create({
    data: {
      id: handle,
      name,
      email: `${handle}@example.test`,
      adultOn: new Date("2020-01-01"),
      makerPage: { create: { handle, name, listed: true } },
    },
  });
  return handle;
}
async function studio(owner: string) {
  const said = await inside(() => startStudio(owner, "Pixel Fern", `pixelfern${++made}`, undefined, clock));
  if (!("id" in said)) throw new Error(JSON.stringify(said));
  return said.id;
}
async function game(makerUserId: string, state: "live" | "draft" | "taken_down" | "taken_off" = "draft") {
  const n = ++made,
    letters = String.fromCharCode(97 + n / 26, 97 + (n % 26)),
    slug = "move-game-" + letters;
  const { id } = await db.game.create({
    data: {
      publicId: "movegame" + letters,
      slug,
      makerUserId,
      name: "Moss Runner",
      oneLine: "A game about moss.",
      playsOn: "phone_and_computer",
      repoFullName: "acme/game",
      ageRating: "age_3",
    },
  });
  if (state !== "draft") {
    const pull = await db.gamePull.create({
      data: {
        id: crypto.randomUUID(),
        gameId: id,
        commitSha: "a".repeat(40),
        fileCount: 1,
        totalBytes: 10n,
        connectHosts: [],
        pulledAt: now(),
      },
    });
    await db.game.update({
      where: { id },
      data: {
        state,
        ...(state !== "taken_off" && { livePullId: state === "live" ? pull.id : null }),
        ...(state === "taken_down" && { stateReason: "Copied" }),
      },
    });
  }
  return { id, slug };
}
const makerOf = async (id: string) => (await db.game.findUniqueOrThrow({ where: { id } })).makerUserId;
const move = (who: string, to: string, slug: string, pays = false) =>
  inside(() => moveGame(who, to, slug, pays, clock));

it("moves a game into a studio, where its Owners change it from then on, and nothing else about it changes", async () => {
  const mia = await person("mia"),
    to = await studio(mia),
    live = await game(mia, "live"),
    draft = await game(mia);
  await inside(() => workIn(mia, null, clock));
  const before = await db.game.findUniqueOrThrow({ where: { id: live.id } });
  expect(await inside(() => movable(mia, false, clock))).toEqual({
    games: expect.arrayContaining([
      { slug: live.slug, name: "Moss Runner", stays: null },
      { slug: draft.slug, name: "Moss Runner", stays: null },
    ]) as never,
    studios: [{ id: to, name: "Pixel Fern", now: false }],
  });
  for (const { slug } of [live, draft]) expect(await move(mia, to, slug)).toEqual({ done: true });
  const after = await db.game.findUniqueOrThrow({ where: { id: live.id } });
  // Staff can still tell who had it, and until when.
  expect(
    await db.staffRecord.findMany({
      where: { subjectId: live.id },
      select: { action: true, actor: true, at: true, detail: true },
    }),
  ).toEqual([{ action: "game.move", actor: "system", at: now(), detail: { from: mia, to } }]);
  expect(after).toEqual({ ...before, makerUserId: to, updatedAt: after.updatedAt });
  // They work there now, and the game is found there and nowhere else.
  expect(await inside(() => studiosOf(mia, clock))).toMatchObject([
    { id: null, games: 0, now: false },
    { id: to, games: 2, now: true },
  ]);
  const teams = await inside(() => teamsOf(mia, clock)),
    acts = await inside(() => actingAt(teams, { route: "/make/[game]", method: "GET", slug: live.slug }));
  expect(acts).toMatchObject({ id: to });
  await inside(() =>
    gamesBy(handOf(mia, acts as never)).answers(live.slug, to, { question: "line", oneLine: "Run on softer moss." }),
  );
  expect(await inside(() => movable(mia, false, clock))).toMatchObject({ games: [] });
  // Nothing takes it back, or moves it twice.
  expect(await move(mia, to, live.slug)).toEqual({ problem: "gone" });
});

it("moves only someone's own game, and only to a studio they are an Owner of that Ruken hasn't paused", async () => {
  const mia = await person("mia"),
    jo = await person("jo"),
    to = await studio(mia),
    theirs = await game(jo, "live"),
    { id, slug } = await game(mia, "live");
  expect(await move(mia, to, theirs.slug)).toEqual({ problem: "gone" });
  expect(await move(jo, to, theirs.slug)).toEqual({ problem: "gone" });
  expect(await move(mia, jo, slug)).toEqual({ problem: "gone" });
  for (const edits of [false, true]) {
    await db.studioMember.deleteMany({ where: { studioId: to, userId: jo } });
    await db.studioMember.create({ data: { studioId: to, userId: jo, role: "numbers", edits, joinedAt: now() } });
    expect(await move(jo, to, theirs.slug)).toEqual({ problem: "gone" });
    expect((await inside(() => movable(jo, false, clock))).studios).toEqual([]);
  }
  expect(await inside(() => setRole(mia, to, jo, "owner", clock))).toEqual({ done: true });
  await db.accountHold.create({
    data: {
      userId: to,
      kind: "days",
      reason: "scam",
      fromAt: now(),
      until: new Date(clock.epochMs() + 86_400_000),
      madeById: mia,
    },
  });
  expect(await move(mia, to, slug)).toEqual({ problem: "gone" });
  expect((await inside(() => movable(mia, false, clock))).studios).toEqual([]);
  await db.accountHold.deleteMany({ where: { userId: to } });
  expect(await move(jo, to, theirs.slug)).toEqual({ done: true });
  expect([await makerOf(id), await makerOf(theirs.id)]).toEqual([mia, to]);
});

it("leaves a game where it is while Ruken checks it, once it was taken down, and when it has made money", async () => {
  const mia = await person("mia"),
    to = await studio(mia),
    checked = await game(mia, "live"),
    down = await game(mia, "taken_down"),
    sold = await game(mia, "live"),
    played = await game(mia, "live");
  const stays = async (slug: string, pays = false) => {
    const listed = (await inside(() => movable(mia, pays, clock))).games.find(one => one.slug === slug)?.stays ?? null,
      said = await move(mia, to, slug, pays);
    expect("problem" in said ? said.problem : (null as string | null)).toBe(listed);
    return listed;
  };
  await db.game.update({
    where: { id: checked.id },
    data: {
      pendingSince: now(),
      pendingPullId: (await db.gamePull.findFirstOrThrow({ where: { gameId: checked.id } })).id,
    },
  });
  expect(await stays(checked.slug)).toBe("waiting");
  expect(await stays(down.slug)).toBe("down");
  await db.moneyIn.create({
    data: {
      kind: "extra",
      sourceId: crypto.randomUUID(),
      paymentId: "pay_1",
      gameId: sold.id,
      makerUserId: mia,
      period: "2026-12",
      cents: 499,
      taxCents: 0,
      feeCents: 0,
      makersCents: 349,
      rukenCents: 150,
      rules: 1,
      at: now(),
    },
  });
  expect(await stays(sold.slug)).toBe("money");
  await db.playDay.create({ data: { day: new Date("2026-12-19"), userId: mia, gameId: played.id, seconds: 60 } });
  expect(await stays(played.slug, true)).toBe("money");
  const today = await game(mia, "live"),
    pullId = (await db.gamePull.findFirstOrThrow({ where: { gameId: today.id } })).id;
  const pass = await db.playPass.create({
    data: {
      id: "p".repeat(22),
      gameId: today.id,
      pullId,
      userId: mia,
      madeAt: now(),
      expiresAt: new Date(clock.epochMs() + 3_600_000),
    },
  });
  await db.playSession.create({
    data: {
      id: crypto.randomUUID(),
      gameId: today.id,
      pullId,
      passId: pass.id,
      userId: mia,
      basis: "member",
      tokenHash: "b".repeat(64),
      startedAt: now(),
    },
  });
  expect(await stays(today.slug, true)).toBe("money");
  // Somebody is paying for an extra of this one right now.
  const buying = await game(mia, "live"),
    off = await game(mia, "taken_off");
  const extra = await db.gameExtra.create({
    data: {
      gameId: buying.id,
      code: "moon",
      kind: "keep",
      name: "Moon",
      says: "Far.",
      priceCents: 499,
      version: 1,
      position: 0,
      acceptedAt: now(),
    },
  });
  await db.extraCheckout.create({
    data: {
      userId: mia,
      extraId: extra.id,
      extraVersion: 1,
      priceCents: 499,
      provider: "fake",
      providerSessionId: "s-move",
      state: "paying",
      openedAt: now(),
    },
  });
  expect(await stays(buying.slug)).toBe("money");
  expect(await stays(off.slug)).toBeNull();
  for (const { id } of [checked, down, sold, played, buying]) expect(await makerOf(id)).toBe(mia);
  // While nobody is paid, time that was played is no money.
  expect(await stays(played.slug)).toBeNull();
  expect(await makerOf(played.id)).toBe(to);
});

it("lets the studio change an answer its maker wrote before the move, and that maker no more", async () => {
  const mia = await person("mia"),
    ava = await person("ava"),
    to = await studio(mia),
    { id, slug } = await game(mia, "live");
  const { id: reviewId } = await db.playerReview.create({
    data: {
      gameId: id,
      userId: ava,
      stars: 4,
      words: "Nice moss.",
      playedSeconds: 900,
      madeAt: now(),
      changedAt: now(),
    },
  });
  await db.reviewAnswer.create({ data: { reviewId, userId: mia, words: "Thanks!", madeAt: now(), changedAt: now() } });
  expect(await move(mia, to, slug)).toEqual({ done: true });
  const viewer = (userId: string) => ({
    userId,
    name: userId,
    handle: null,
    sessionId: "s",
    isMember: true,
    isStaff: false,
    ageVerified: true,
    ageBand: "adult" as const,
  });
  const answer = (userId: string, words: string) =>
    inside(() => answerReview(reviewRepository(clock), viewer(userId), crypto.randomUUID(), slug, reviewId, { words }));
  await answer(mia, "Still me.");
  expect(await db.reviewAnswer.findUnique({ where: { reviewId } })).toMatchObject({ userId: mia, words: "Thanks!" });
  await answer(to, "Thanks from all of us!");
  expect(await db.reviewAnswer.findUnique({ where: { reviewId } })).toMatchObject({
    userId: to,
    words: "Thanks from all of us!",
  });
});

it("keeps what its maker left waiting theirs, so another Owner looks at it before they send it", async () => {
  const mia = await person("mia"),
    leo = await person("leo"),
    to = await studio(mia),
    live = await game(mia, "live"),
    still = await game(mia, "live"),
    draft = await game(mia);
  await db.studioMember.create({ data: { studioId: to, userId: leo, role: "owner", joinedAt: now() } });
  await db.game.update({ where: { id: live.id }, data: { heldAnswers: { about: "Nobody read this." } } });
  for (const { slug } of [live, still, draft]) expect(await move(mia, to, slug)).toEqual({ done: true });
  expect(await db.gameEdit.findMany({ where: { gameId: live.id }, select: { part: true, byId: true } })).toEqual([
    { part: "about", byId: mia },
  ]);
  expect(await db.gameEdit.count({ where: { gameId: still.id } })).toBe(0);
  const by = (who: string) => gamesBy(handOf(who, { role: "owner" }));
  const mayPass = (who: string, slug: string) =>
    inside(async () => by(who).mustLook(await ownGameOr404(by(who), slug, to)));
  for (const { slug } of [live, draft]) {
    await expect(mayPass(leo, slug)).rejects.toThrow();
    await mayPass(mia, slug);
  }
  await mayPass(leo, still.slug);
  // What another Owner adds to it is theirs too, so whoever moved it looks as well.
  const news = (who: string, slug: string) =>
    inside(async () =>
      updatesOf(await ownGameOr404(by(who), slug, to), clock).save({ title: "News", body: "By " + who }),
    );
  await news(leo, draft.slug);
  for (const who of [mia, leo]) await expect(mayPass(who, draft.slug)).rejects.toThrow();
  // One that was only taken off has nothing new in it, so nobody's name goes along, and what is added later is whose it is.
  const off = await game(mia, "live");
  await inside(() => gamesBy(handOf(mia, null)).takeOff(off.slug, mia));
  expect(await move(mia, to, off.slug)).toEqual({ done: true });
  expect(await db.gameEdit.count({ where: { gameId: off.id } })).toBe(0);
  await inside(() => by(leo).putBack(off.slug, to));
  await news(leo, off.slug);
  await mayPass(leo, off.slug);
  await expect(mayPass(mia, off.slug)).rejects.toThrow();
});

it("moves a game once when it is moved to two studios in the same moment", async () => {
  const mia = await person("mia"),
    here = await studio(mia),
    there = await studio(mia),
    { id, slug } = await game(mia, "live");
  const said = await Promise.all([move(mia, here, slug), move(mia, there, slug)]);
  expect(said).toContainEqual({ done: true });
  expect(said).toContainEqual({ problem: "gone" });
  expect(await makerOf(id)).toBe("done" in said[0] ? here : there);
});
