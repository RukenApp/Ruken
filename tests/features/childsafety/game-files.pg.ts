import { afterAll, beforeAll, beforeEach, expect, it as test } from "bun:test";
import { clearCases, lockGameFile, settleCases } from "../../../src/features/childsafety/childsafety.ts";
import {
  clipsOf,
  createGames,
  fileIdOf,
  finishRemovals,
  ladderFolderOf,
  ownGameOr404,
  undoRemoval,
} from "../../../src/features/games/games.ts";
import type { StaffJob } from "../../../src/features/record/record.ts";
import { rolesOf } from "../../../src/features/staff/jobs.ts";
import type { CaseView } from "../../../src/features/staff/rooms/child-safety.browser.ts";
import type { Listing, Reported, Review } from "../../../src/features/staff/views.ts";
import { storeOf } from "../../../src/features/store/store.ts";
import { createOffDecisions } from "../../../src/lib/server/ai-decisions.ts";
import { createOffWriter } from "../../../src/lib/server/ai-writer.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { POST as changeState } from "../../../src/routes/api/make/[game]/state/+server.ts";
import { POST as lockUp } from "../../../src/routes/api/staff/child-safety/+server.ts";
import { POST as answer } from "../../../src/routes/api/staff/child-safety/[id=id]/+server.ts";
import { cleanUp } from "../../../src/routes/api/v1/games/game-call.server.ts";
import { GET as media } from "../../../src/routes/media/[...key]/+server.ts";
import { load as opened } from "../../../src/routes/staff/child-safety/[id=id]/+page.server.ts";
import { load as inCheck } from "../../../src/routes/staff/games/[slug]/+page.server.ts";
import { load as onReport } from "../../../src/routes/staff/reports/[slug]/+page.server.ts";
import { load as extraWaits } from "../../../src/routes/staff/store/[listing=id]/+page.server.ts";
import { empty } from "../../support/empty.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { atWork } from "../../support/press.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

// Child safety for what a maker puts in a game (staff spec, section 5.5), pressed through its own addresses. Every file here is a few plain bytes.
const origin = "https://example.test",
  plain = new Uint8Array([1, 2, 3, 4]),
  publicId = "moonhopabc",
  slug = "moon-hop";
type Staff = { userId: string; job: StaffJob };
const rae: Staff = { userId: "rae", job: "checker" },
  ava: Staff = { userId: "ava", job: "owner" },
  helper: Staff = { userId: "help", job: "help" };
const CLIP = `clips/${publicId}/wide-00000000000000a1.mp4`,
  WAITS = `clips/${publicId}/upright-00000000000000a2.mov`;
const PICTURE = `pictures/${publicId}/00000000000000b1.jpg`,
  BANNER = `pictures/${publicId}/00000000000000b2.jpg`,
  NEWS = `pictures/${publicId}/00000000000000b3.jpg`;
/** The pictures of three extras: one in the store, one that waits for its first check, and one that a waiting change keeps. */
const SOLD = `pictures/${publicId}/00000000000000b4.jpg`,
  DRAWN = `pictures/${publicId}/00000000000000b5.jpg`,
  KEPT = `pictures/${publicId}/00000000000000b6.jpg`;
let database: TestDatabase, db: TestDatabase["prisma"], files: MemoryFileStore;
const later: Promise<void>[] = [];

const it = (title: string, body: () => Promise<void>) =>
  test(
    title,
    async () => {
      let failed: unknown;
      await databasePerRequest(
        () => db,
        () => {},
      )({
        event: {} as never,
        resolve: async () => {
          try {
            await body();
          } catch (cause) {
            failed = cause;
          }
          return new Response();
        },
      });
      if (failed) throw failed;
    },
    60_000,
  );
/** The day the Privacy page covers a lock of what is in a game, or null while it doesn't. */
let postLockSince: string | null = null;
const locals = (staff: Staff | null, userId: string | null = staff?.userId ?? null) => ({
  root: {
    files,
    runInBackground: (task: () => Promise<void>) => {
      later.push(task());
    },
    looks: { postLockSince },
    play: {},
    auth: {},
    ai: { decisions: createOffDecisions(), writer: createOffWriter() },
  },
  viewer: userId && { userId, name: userId, ageBand: "adult", isStaff: !!staff },
  staff: staff && { ...staff, ticks: [], firstWeek: false, solo: false, sessionId: staff.userId + "-staff" },
});
async function press(route: typeof lockUp | typeof answer, staff: Staff, body: object, id = "") {
  const url = new URL(origin),
    request = new Request(url, {
      method: "POST",
      body: JSON.stringify(body),
      headers: { origin, "content-type": "application/json" },
    });
  const said = await route({ request, url, params: { id }, locals: locals(staff) } as never);
  // What is left for after the answer is over before anything is looked at.
  await Promise.all(later.splice(0));
  return said;
}
const lock = async (file: string, staff = rae, room = "games") => (await press(lockUp, staff, { file, room })).status;
const view = async <View>(load: (event: never) => unknown, staff: Staff, params: object) =>
  ((await load({ url: new URL(origin), params, locals: locals(staff) } as never)) as { view: View }).view;
const caseOf = (key: string) => db.childSafetyCase.findFirstOrThrow({ where: { key }, orderBy: { lockedAt: "desc" } });
const opens = async (key: string) => view<CaseView>(opened, ava, { id: (await caseOf(key)).id });
const looked = async (key: string) =>
  expect((await press(answer, ava, { do: "show" }, (await caseOf(key)).id)).status).toBe(200);
const notHarm = async (key: string, gone = false) =>
  press(answer, ava, { do: "not-harm", gone }, (await caseOf(key)).id);
/** What a visitor, the maker and staff get at an address. */
async function serves(key: string) {
  const found = new Set<number>();
  for (const [staff, userId] of [
    [null, null],
    [null, "leo"],
    [rae, "rae"],
    [ava, "ava"],
  ] as const)
    found.add(
      (await media({ params: { key }, locals: locals(staff, userId), request: new Request(origin) } as never)).status,
    );
  return [...found];
}
const stored = (key: string) => files.keys().filter(name => name === key || name.startsWith(ladderFolderOf(key)));
const sizesOf = (key: string) => ["240.mp4", "poster.jpg"].map(name => ladderFolderOf(key) + name);
const game = () =>
  db.game.findUniqueOrThrow({
    where: { id: "moonhop" },
    include: { clips: true, heldClips: true, pictures: true, heldPictures: true, updates: true },
  });
const notices = async () =>
  (await db.moderationNotice.findMany({ orderBy: { at: "asc" } })).map(({ userId, kind }) => [userId, kind]);
const made = new Date("2026-12-20T10:00:00Z"),
  boots = {
    gameId: "moonhop",
    kind: "keep" as const,
    name: "Moon boots",
    says: "Boots for the moon.",
    priceCents: 299,
  };
const accepted = { ...boots, version: 1, acceptedAt: made },
  sent = { ...boots, state: "waiting" as const, sentAt: made };
/** Opens its store. Help bought the boots. */
async function sells() {
  await db.gameExtra.create({ data: { ...accepted, id: "boots", code: "boots", position: 0, pictureKey: SOLD } });
  await db.gameExtra.create({ data: { ...accepted, id: "hats", code: "hats", position: 1, pictureKey: KEPT } });
  await db.extraDraft.create({
    data: { ...sent, id: "hatsnext", extraId: "hats", code: "hats", version: 2, priceCents: 399, pictureKey: KEPT },
  });
  await db.extraDraft.create({ data: { ...sent, id: "flags", code: "flags", version: 1, pictureKey: DRAWN } });
  const paid = { userId: "help", extraId: "boots", provider: "fake", priceCents: 299 };
  const { id: checkoutId } = await db.extraCheckout.create({
    data: { ...paid, extraVersion: 1, state: "paid", openedAt: made, paidAt: made, providerSessionId: "paid-boots" },
  });
  await db.extraPurchase.create({
    data: {
      ...paid,
      gameId: "moonhop",
      makerUserId: "leo",
      checkoutId,
      providerPaymentId: "payment-boots",
      boughtAt: made,
    },
  });
  for (const key of [SOLD, DRAWN, KEPT]) await files.put(key, plain);
}
/** Which picture each extra has now, and each one that waits. */
async function pictured() {
  const each = { select: { id: true, pictureKey: true } };
  return Object.fromEntries(
    [...(await db.gameExtra.findMany(each)), ...(await db.extraDraft.findMany(each))].map(({ id, pictureKey }) => [
      id,
      pictureKey,
    ]),
  );
}

beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
}, 60_000);
afterAll(async () => {
  await database?.stop();
});
/** A game that is live, with a clip, a picture, a banner and news that players have, and another clip that waits for a check. */
beforeEach(async () => {
  await empty(db, "User", "Game", "StaffRecord", "ChildSafetyCase", "AiCall", "RateLimit");
  files = new MemoryFileStore();
  postLockSince = "2027-01-31";
  for (const id of ["leo", "rae", "ava", "help"])
    await db.user.create({ data: { id, name: "Name of " + id, email: id + "@example.test" } });
  for (const { userId, job } of [rae, ava, helper]) {
    await db.staffAssignment.createMany({ data: rolesOf(job).map(role => ({ userId, role })) });
    await atWork(db, userId, job);
  }
  const at = new Date("2026-12-20T10:00:00Z"),
    encoded = { ladder: [240], encodedAt: at, createdAt: at },
    still = { contentType: "image/jpeg", bytes: 4, alt: "The moon", createdAt: at };
  await db.game.create({
    data: {
      id: "moonhop",
      publicId,
      slug,
      name: "Moon Hop",
      makerUserId: "leo",
      oneLine: "Hop from crater to crater.",
      playsOn: "computer_only",
      repoFullName: "example/moon-hop",
      ageRating: "age_7",
      bannerKey: BANNER,
      clips: { create: { ...encoded, shape: "wide", key: CLIP, contentType: "video/mp4", bytes: 4 } },
      heldClips: { create: { ...encoded, shape: "upright", key: WAITS, contentType: "video/quicktime", bytes: 4 } },
      pictures: { create: { ...still, key: PICTURE, position: 0 } },
      updates: { create: { title: "Night pond", body: "A new pond.", pictureKey: NEWS, publishedAt: at } },
    },
  });
  await db.gamePull.create({
    data: {
      id: "firstpull",
      gameId: "moonhop",
      commitSha: "a".repeat(40),
      fileCount: 1,
      totalBytes: 3,
      connectHosts: [],
      pulledAt: at,
    },
  });
  await db.game.update({ where: { id: "moonhop" }, data: { state: "live", livePullId: "firstpull", releasedAt: at } });
  for (const key of [CLIP, WAITS]) for (const name of [key, ...sizesOf(key)]) await files.put(name, plain);
  for (const key of [PICTURE, BANNER, NEWS]) await files.put(key, plain);
  // The hourly job has been running.
  await databasePerRequest(
    () => db,
    () => {},
  )({
    event: {} as never,
    resolve: async () => {
      await clearCases(files);
      return new Response();
    },
  });
});

it("takes what was seen out of its game, and serves nobody the file or any size of it", async () => {
  for (const [key, isUp, kind] of [
    [CLIP, true, "clip"],
    [WAITS, false, "clip"],
    [PICTURE, true, "game_picture"],
    [BANNER, true, "game_picture"],
    [NEWS, true, "game_picture"],
  ] as const) {
    const before = kind === "clip" ? sizesOf(key) : [key];
    for (const one of before) expect(await serves(one), one).toEqual([200]);
    expect(await lock(key), key).toBe(204);
    const row = await caseOf(key);
    expect(row, key).toMatchObject({
      kind,
      subjectId: fileIdOf(key),
      wasUp: isUp,
      uploaderId: "leo",
      lockedById: "rae",
      settledAt: expect.any(Date),
      facts: { name: "Name of leo", post: { game: "Moon Hop", address: "/g/moon-hop" }, from: { gameId: "moonhop" } },
    });
    for (const one of [key, ...before, row.lockedKey]) expect(await serves(one), one).toEqual([404]);
    expect([stored(key), files.keys().includes(row.lockedKey)], key).toEqual([[], true]);
    expect(
      await db.staffRecord.findMany({ where: { action: "child_safety.lock", subjectId: fileIdOf(key) } }),
    ).toMatchObject([{ actorId: "rae", room: "games", subjectKind: kind, detail: { case: row.id } }]);
    // It isn't there to be locked again.
    expect(await lock(key), key).toBe(409);
  }
  const left = await game();
  expect([
    left.clips,
    left.heldClips,
    left.pictures,
    left.bannerKey,
    left.updates.map(({ title, pictureKey }) => [title, pictureKey]),
  ]).toEqual([[], [], [], null, [["Night pond", null]]]);
  // The rest of the game stays as it was, and its maker hears nothing.
  expect([left.state, left.name, await notices()]).toEqual(["live", "Moon Hop", []]);
});

it("serves no size of a clip from the moment it is locked, while the file is still to be moved", async () => {
  const locked = await lockGameFile(CLIP, { aiCallId: null }, "child_safety");
  expect([locked.result, stored(CLIP).length]).toEqual(["done", 3]);
  for (const one of [CLIP, ...sizesOf(CLIP)]) expect(await serves(one), one).toEqual([404]);
  // The other clip of the game plays on.
  for (const one of sizesOf(WAITS)) expect(await serves(one), one).toEqual([200]);
});

it("deletes the sizes of a clip that our AI locked before the file moves, also while no lock of a person's is open and the store fails", async () => {
  postLockSince = null;
  const locked = await lockGameFile(CLIP, { aiCallId: null }, "child_safety");
  if (locked.result !== "done") throw new Error("The clip isn't locked");
  const { put } = files;
  files.put = () => Promise.reject(new Error("The store is down"));
  await settleCases(files, locked.caseId);
  files.put = put;
  // The only copy of the file stays where it is until it can move, and no address serves it.
  expect([stored(CLIP), (await caseOf(CLIP)).settledAt]).toEqual([[CLIP], null]);
  for (const one of [CLIP, ...sizesOf(CLIP)]) expect(await serves(one), one).toEqual([404]);
  for (const one of sizesOf(WAITS)) expect(await serves(one), one).toEqual([200]);
  await settleCases(files, locked.caseId);
  expect([stored(CLIP), files.keys().includes((await caseOf(CLIP)).lockedKey)]).toEqual([[], true]);
});

/** The maker throws the game away, on Ruken or with a tool of their own. */
const throwsAway = {
  "on Ruken": async () => {
    const url = new URL(origin),
      request = new Request(url, {
        method: "POST",
        body: JSON.stringify({ action: "throw-away" }),
        headers: { origin, "content-type": "application/json" },
      });
    expect(
      (await changeState({ request, url, params: { game: slug }, locals: locals(null, "leo") } as never)).status,
    ).toBe(204);
  },
  "through the API": async () => cleanUp(files, await createGames().throwAway(slug, "leo")),
};
for (const [how, throwAway] of Object.entries(throwsAway))
  it(`never deletes a locked clip that hasn't moved yet when its game is thrown away ${how}, and empties the rest`, async () => {
    await db.game.update({ where: { id: "moonhop" }, data: { state: "taken_off" } });
    expect((await lockGameFile(CLIP, { aiCallId: null }, "child_safety")).result).toBe("done");
    await throwAway();
    expect(files.keys()).toEqual([CLIP, expect.stringMatching(/^undo\/later\//)]);
    await finishRemovals(files);
    expect(files.keys()).toContain(CLIP);
    await settleCases(files);
    await finishRemovals(files);
    const { lockedKey, settledAt } = await caseOf(CLIP);
    expect([files.keys(), settledAt]).toEqual([[lockedKey], expect.any(Date)]);
  });

it("never deletes a clip that was put back and then locked, once the time to undo is over", async () => {
  const clock = new TestClock("2026-12-20T11:00:00Z"),
    owner = await ownGameOr404(createGames(), slug, "leo"),
    tasks: (() => Promise<void>)[] = [];
  const store = {
    files,
    runInBackground: (task: () => Promise<void>) => {
      tasks.push(task);
    },
  } as never;
  const taken = await clipsOf(store, owner, "upright", clock).remove(WAITS, true);
  await undoRemoval(store, owner, taken!.token, clock);
  expect((await lockGameFile(WAITS, { aiCallId: null }, "child_safety")).result).toBe("done");
  for (const task of tasks) await task();
  expect(files.keys()).toContain(WAITS);
  await settleCases(files);
  expect([stored(WAITS), files.keys().includes((await caseOf(WAITS)).lockedKey)]).toEqual([[], true]);
  // After a wrong call it is back in its game, and what still had to go doesn't take it from there.
  await looked(WAITS);
  expect(await (await notHarm(WAITS)).json()).toEqual({ result: "back" });
  await finishRemovals(files);
  expect([
    stored(WAITS),
    files.keys().filter(name => name.startsWith("undo/")),
    (await game()).heldClips.length,
  ]).toEqual([[WAITS], [], 1]);
});

it("has no lock for what is in a game or what somebody wrote until the Privacy page says so, and has the one for their photo", async () => {
  const at = new Date("2026-12-20T10:00:00Z"),
    photo = "photos/00000000000000c1.jpg",
    locks = async () => [
      (await view<Review>(inCheck, rae, { slug })).locks,
      (await view<Reported>(onReport, rae, { slug })).locks,
    ];
  await db.gameReport.create({
    data: { gameId: "moonhop", userId: "help", reason: "other", madeAt: new Date(), changedAt: new Date() },
  });
  await db.makerPage.create({ data: { userId: "leo", name: "Leo", handle: "leo", photoKey: photo } });
  await files.put(photo, plain);
  const { id } = await db.talk.create({
    data: { gameId: "moonhop", userId: "leo", title: "Any tips?", madeAt: at, changedAt: at },
  });
  expect(await locks()).toEqual([true, true]);
  postLockSince = null;
  expect(await locks()).toEqual([false, false]);
  expect([await lock(CLIP), await lock(CLIP, ava, "reports"), await lock(PICTURE)]).toEqual([404, 404, 404]);
  expect((await press(lockUp, rae, { room: "reports", kind: "talk", id, version: at.toISOString() })).status).toBe(404);
  expect([
    await db.childSafetyCase.count(),
    (await game()).clips.length,
    (await db.talk.findUniqueOrThrow({ where: { id } })).hiddenAt,
  ]).toEqual([0, 1, null]);
  expect((await press(lockUp, rae, { room: "find", account: "leo", kind: "photo", key: photo })).status).toBe(204);
  expect(await caseOf(photo)).toMatchObject({ kind: "photo", uploaderId: "leo", lockedById: "rae" });
});

it("gives the lock to those who may decide, on a game or its report, and never on their own game", async () => {
  await db.gameReport.create({
    data: { gameId: "moonhop", userId: "help", reason: "other", madeAt: new Date(), changedAt: new Date() },
  });
  const locksOf = async (staff: Staff) => [
    (await view<Review>(inCheck, staff, { slug })).lock,
    (await view<Reported>(onReport, staff, { slug })).lock,
  ];
  expect(await locksOf(rae)).toEqual(["yes", "yes"]);
  expect(await locksOf(ava)).toEqual(["owner", "owner"]);
  const seen = await view<Review>(inCheck, rae, { slug });
  expect([seen.clips.map(({ key }) => key), seen.pictures.map(({ key }) => key)]).toEqual([
    [WAITS, CLIP],
    [BANNER, PICTURE],
  ]);
  expect(await lock(CLIP, helper)).toBe(404);
  await db.game.update({ where: { id: "moonhop" }, data: { makerUserId: "rae" } });
  expect(await locksOf(rae)).toEqual([null, null]);
  expect(await lock(CLIP)).toBe(404);
  // Only a clip or a picture of a game has this press.
  for (const file of ["photos/00000000000000a1.jpg", sizesOf(CLIP)[0]!, "locked/00000000000000a1.mp4", ""])
    expect(await lock(file, ava), file).toBe(400);
  expect((await press(lockUp, ava, { file: CLIP, room: "held" })).status).toBe(400);
  expect(await db.childSafetyCase.count()).toBe(0);
  expect(await lock(CLIP, ava, "reports")).toBe(204);
  expect(await db.staffRecord.findMany({ where: { action: "child_safety.lock" } })).toMatchObject([
    { actorId: "ava", room: "reports" },
  ]);
});

it("puts a wrong one back where it was, up for players or waiting for its check", async () => {
  for (const key of [CLIP, WAITS, PICTURE, BANNER, NEWS]) await lock(key);
  // Nobody says what a clip is that they never opened.
  expect(await (await notHarm(CLIP)).json()).toEqual({ result: "unseen" });
  for (const key of [CLIP, WAITS, PICTURE, BANNER, NEWS]) {
    await looked(key);
    expect((await opens(key)).pageGone, key).toBe(false);
    // An older tab that showed another answer changes nothing.
    expect((await notHarm(key, true)).status, key).toBe(409);
    expect(await (await notHarm(key)).json(), key).toEqual({ result: "back" });
    expect(files.keys(), key).toContain(key);
  }
  const back = await game();
  expect([back.clips, back.heldClips, back.pictures]).toMatchObject([
    [{ key: CLIP, shape: "wide", position: 0, ladder: [], encodedAt: null }],
    [{ key: WAITS, shape: "upright", contentType: "video/quicktime", encodedAt: null }],
    [{ key: PICTURE, position: 0, alt: "The moon", contentType: "image/jpeg" }],
  ]);
  expect([back.bannerKey, back.updates[0]!.pictureKey, await notices()]).toEqual([BANNER, NEWS, []]);
  for (const key of [PICTURE, BANNER, NEWS]) expect(await serves(key), key).toEqual([200]);
  // Another clip took the place of one that was locked, so it gets the next.
  await lock(CLIP);
  await db.gameClip.create({
    data: { gameId: "moonhop", shape: "wide", key: CLIP.replace("a1", "a9"), contentType: "video/mp4", bytes: 4 },
  });
  await looked(CLIP);
  expect(await (await notHarm(CLIP)).json()).toEqual({ result: "back" });
  expect((await db.gameClip.findUniqueOrThrow({ where: { key: CLIP } })).position).toBe(1);
});

it("keeps a wrong one locked when its game is gone or has no place for it", async () => {
  await lock(CLIP);
  await lock(PICTURE);
  await db.gameClip.createMany({
    data: [0, 1, 2, 3, 4].map(position => ({
      gameId: "moonhop",
      shape: "wide" as const,
      position,
      key: CLIP.replace("a1", "c" + position),
      contentType: "video/mp4",
      bytes: 4,
    })),
  });
  await looked(CLIP);
  expect((await opens(CLIP)).pageGone).toBe(true);
  expect((await notHarm(CLIP)).status).toBe(409);
  expect(await (await notHarm(CLIP, true)).json()).toEqual({ result: "kept" });
  await db.game.update({ where: { id: "moonhop" }, data: { state: "thrown_away" } });
  await looked(PICTURE);
  expect(await (await notHarm(PICTURE, true)).json()).toEqual({ result: "kept" });
  for (const key of [CLIP, PICTURE])
    expect([files.keys().includes(key), files.keys().includes((await caseOf(key)).lockedKey)], key).toEqual([
      false,
      true,
    ]);
  expect(await db.gameClip.count({ where: { key: CLIP } })).toBe(0);
});

it("takes one that is reported after all out of its game again", async () => {
  for (const key of [CLIP, BANNER]) {
    await lock(key);
    await looked(key);
    expect(await (await notHarm(key)).json()).toEqual({ result: "back" });
    const { id } = await caseOf(key);
    expect((await press(answer, ava, { do: "report", number: "123456789" }, id)).status).toBe(204);
    expect(await caseOf(key)).toMatchObject({ id, reportNumber: "123456789", notHarmAt: null });
    expect([stored(key), await serves(key)], key).toEqual([[], [404]]);
  }
  const left = await game();
  expect([left.clips, left.bannerKey]).toEqual([[], null]);
});

it("locks for our AI with its own line, and tells the maker only about what players had", async () => {
  const { id: aiCallId } = await db.aiCall.create({
    data: { at: new Date(), port: "pictures", adapter: "fake", purpose: "clip" },
  });
  for (const key of [WAITS, PICTURE]) {
    expect(await lockGameFile(key, { aiCallId }, "child_safety")).toMatchObject({ result: "done" });
    expect(await caseOf(key)).toMatchObject({ lockedById: "ai", aiCallId });
    expect(await opens(key)).toMatchObject({ byAi: true, lockedBy: null, moving: false, post: null });
    expect(stored(key)).toEqual([]);
  }
  expect(
    await db.staffRecord.findMany({ where: { action: "child_safety.lock" }, orderBy: { at: "asc" } }),
  ).toMatchObject(
    [WAITS, PICTURE].map(key => ({
      actor: "ai",
      actorId: null,
      room: "child_safety",
      subjectId: fileIdOf(key),
      aiCallId,
    })),
  );
  expect(await notices()).toEqual([["leo", "post_hidden"]]);
  expect(await lockGameFile(PICTURE, { aiCallId }, "child_safety")).toEqual({ result: "gone" });
});

it("takes the picture of an extra out of the store and off what waits for a check, and leaves the extra to buy and with whoever bought it", async () => {
  await sells();
  // One that nobody let in yet is only for its maker and staff.
  expect([await serves(SOLD), await serves(KEPT), await serves(DRAWN)]).toEqual([[200], [200], [404, 200]]);
  for (const [key, isUp] of [
    [SOLD, true],
    [KEPT, true],
    [DRAWN, false],
  ] as const) {
    expect(await lock(key), key).toBe(204);
    const row = await caseOf(key);
    expect(row, key).toMatchObject({
      kind: "game_picture",
      subjectId: fileIdOf(key),
      wasUp: isUp,
      uploaderId: "leo",
      settledAt: expect.any(Date),
      facts: { post: { game: "Moon Hop" } },
    });
    expect(
      [await serves(key), await serves(row.lockedKey), stored(key), files.keys().includes(row.lockedKey)],
      key,
    ).toEqual([[404], [404], [], true]);
    expect(await lock(key), key).toBe(409);
  }
  expect(await pictured()).toEqual({ boots: null, hats: null, flags: null, hatsnext: null });
  const buyer = {
    userId: "help",
    sessionId: "test",
    name: "Help",
    handle: null,
    ageBand: "adult" as const,
    ageVerified: true,
    isMember: true,
    isStaff: false,
  };
  const store = await storeOf(
    slug,
    buyer,
    { payments: { name: "fake" }, paused: async () => false },
    new TestClock("2026-12-21T12:00:00Z"),
  );
  expect([store?.state, store?.step, store?.rows.map(({ id, owned, picture }) => [id, owned, picture])]).toEqual([
    "open",
    "card",
    [
      ["boots", true, null],
      ["hats", false, null],
    ],
  ]);
  // What waits still waits, and its maker hears nothing.
  expect([
    await db.extraDraft.count({ where: { state: "waiting" } }),
    await db.extraPurchase.count(),
    await notices(),
  ]).toEqual([2, 1, []]);
});

it("puts the picture of an extra back in each place it was in, and never in the store when nobody let it in there", async () => {
  await sells();
  for (const key of [SOLD, KEPT, DRAWN]) {
    await lock(key);
    await looked(key);
    expect((await opens(key)).pageGone, key).toBe(false);
    expect(await (await notHarm(key)).json(), key).toEqual({ result: "back" });
  }
  expect(await pictured()).toEqual({ boots: SOLD, hats: KEPT, flags: DRAWN, hatsnext: KEPT });
  expect([await serves(SOLD), await serves(KEPT), await serves(DRAWN)]).toEqual([[200], [200], [404, 200]]);
  // Whoever has the check of one open saw no picture there, so their answer isn't about this one.
  const versions = await db.extraDraft.findMany({ select: { id: true, version: true }, orderBy: { id: "asc" } });
  expect(versions).toEqual([
    { id: "flags", version: 2 },
    { id: "hatsnext", version: 3 },
  ]);
  // One was let in without its picture meanwhile, and one has another picture by now.
  await lock(DRAWN);
  await lock(SOLD);
  await db.extraDraft.delete({ where: { id: "flags" } });
  await db.gameExtra.create({ data: { ...accepted, id: "flags", code: "flags", position: 2 } });
  await db.gameExtra.update({ where: { id: "boots" }, data: { pictureKey: PICTURE } });
  for (const key of [DRAWN, SOLD]) {
    await looked(key);
    expect((await opens(key)).pageGone, key).toBe(true);
    expect((await notHarm(key)).status, key).toBe(409);
    expect(await (await notHarm(key, true)).json(), key).toEqual({ result: "kept" });
    expect([files.keys().includes(key), files.keys().includes((await caseOf(key)).lockedKey)], key).toEqual([
      false,
      true,
    ]);
  }
  expect(await pictured()).toEqual({ boots: PICTURE, hats: KEPT, flags: null, hatsnext: KEPT });
});

it("shows staff the pictures of what a game sells, on its pages and where one waits, with the lock that the game's own have", async () => {
  await sells();
  await db.gameReport.create({
    data: { gameId: "moonhop", userId: "help", reason: "other", madeAt: new Date(), changedAt: new Date() },
  });
  const waits = (listing: string, staff = rae) => view<Listing>(extraWaits, staff, { listing });
  for (const load of [inCheck, onReport])
    expect((await view<Review | Reported>(load, rae, { slug })).pictures.filter(({ extra }) => extra)).toMatchObject([
      { key: SOLD, extra: "Moon boots", held: false },
      { key: KEPT, extra: "Moon boots", held: false },
    ]);
  expect(await waits("flags")).toMatchObject({
    lock: "yes",
    locks: true,
    pictures: [{ key: DRAWN, src: "/media/" + DRAWN, held: true }],
  });
  // A change that keeps its picture has it once.
  expect(await waits("hatsnext", ava)).toMatchObject({ lock: "owner", pictures: [{ key: KEPT, held: false }] });
  await lock(KEPT);
  expect((await waits("hatsnext")).pictures).toEqual([]);
  postLockSince = null;
  expect((await waits("flags")).locks).toBe(false);
  expect([await lock(DRAWN), await lock(SOLD, ava, "reports"), (await pictured()).flags]).toEqual([404, 404, DRAWN]);
  postLockSince = "2027-01-31";
  await db.game.update({ where: { id: "moonhop" }, data: { makerUserId: "rae" } });
  expect(await waits("flags")).toMatchObject({ lock: null, own: "yours", pictures: [{ key: DRAWN }] });
  expect(await lock(DRAWN)).toBe(404);
});

it("goes one way when a lock and a wrong call or another lock land at once", async () => {
  expect((await Promise.all([lock(CLIP), lock(CLIP, ava)])).sort()).toEqual([204, 409]);
  expect(await db.childSafetyCase.count()).toBe(1);
  await looked(CLIP);
  const { id } = await caseOf(CLIP),
    said = await Promise.all([notHarm(CLIP), notHarm(CLIP)]);
  expect(said.filter(({ status }) => status === 200)).toHaveLength(1);
  expect([
    await db.gameClip.count({ where: { key: CLIP } }),
    (await db.childSafetyCase.findUniqueOrThrow({ where: { id } })).notHarmAt,
  ]).toEqual([1, expect.any(Date)]);
});
