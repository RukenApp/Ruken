import { afterAll, beforeAll, beforeEach, expect, it } from "bun:test";
import { purgeDueAccounts, requestDeletion, restoreOnSignIn } from "../../../src/features/accounts/deletion.ts";
import { leavers } from "../../../src/features/money/store/leaving.ts";
import { checksRepository, createChecks } from "../../../src/features/checks/checks.ts";
import { lockGameFile, settleCase } from "../../../src/features/childsafety/repository.ts";
import { fileIdOf, finishRemovals } from "../../../src/features/games/games.ts";
import { gamesRepository } from "../../../src/features/games/repository.ts";
import { applyDecision, undoTakeDown } from "../../../src/features/games/service.ts";
import { databasePerRequest, type PrismaClient } from "../../../src/lib/server/db.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { played, pressBy } from "../../support/press.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "./database.ts";

// A purge that is cut short leaves the account open, and the next run deletes every file it missed.

/** A bucket that can fail, or let something else happen, just before it deletes a file or a folder. */
class Bucket extends MemoryFileStore {
  before: (path: string) => Promise<void> = () => Promise.resolve();
  override async delete(key: string) {
    await this.before(key);
    await super.delete(key);
  }
  override async deleteAll(folder: string) {
    await this.before(folder);
    return super.deleteAll(folder);
  }
}

const at = new Date("2026-12-01T12:00:00Z"),
  HOUR_MS = 3_600_000,
  DAY_MS = 86_400_000;
let database: TestDatabase,
  db: PrismaClient,
  files: Bucket,
  clock: TestClock,
  made = 0;

beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
});
afterAll(() => database?.stop());
beforeEach(async () => {
  files = new Bucket();
  clock = new TestClock(at.toISOString());
  // No account an earlier test left open comes due in this one.
  await db.deletionRequest.updateMany({ where: { cancelledAt: null, purgedAt: null }, data: { cancelledAt: at } });
  // Nor does a version one left to be deleted.
  await db.gameVersion.updateMany({ where: { goneAt: { not: null } }, data: { goneAt: new Date(0) } });
});

async function person() {
  const id = `leaver${++made}`;
  await db.user.create({
    data: {
      id,
      name: "Leaving",
      email: `${id}@test.ruken.invalid`,
      phoneNumber: `+1312555${String(made).padStart(4, "0")}`,
    },
  });
  return id;
}

const store = async (key: string) => {
  await files.put(key, new Uint8Array([1]));
  return key;
};

/** A game with its files, a clip and a picture. A live one also has a pull waiting for staff, and one that waits has only that. */
async function game(makerUserId: string, state: "live" | "taken_off" | "taken_down" | "waiting") {
  const publicId = "left" + [...String(++made).padStart(6, "0")].map(digit => "abcdefghij"[Number(digit)]).join("");
  const { id } = await db.game.create({
    data: {
      publicId,
      slug: publicId,
      makerUserId,
      name: "A game",
      oneLine: "A game about a thing.",
      playsOn: "phone_and_computer",
      repoFullName: "acme/game",
      ageRating: "age_12",
    },
  });
  const pull = { gameId: id, commitSha: "a".repeat(40), fileCount: 1, totalBytes: 10n, connectHosts: [], pulledAt: at };
  const up = await db.gamePull.create({ data: { ...pull, id: crypto.randomUUID() } });
  const next = await db.gamePull.create({ data: { ...pull, id: crypto.randomUUID() } });
  await db.game.update({
    where: { id },
    data: {
      state,
      ...(state !== "waiting" && { livePullId: up.id }),
      ...(["live", "waiting"].includes(state) && { pendingPullId: next.id, pendingSince: at }),
    },
  });
  let names = 0;
  const name = () => String(++names).padStart(16, "0");
  const picture = () => store(`pictures/${publicId}/${name()}.jpg`);
  const clip = async () => {
    const shape = `upright-${name()}`;
    for (const made of ["mp4/360.mp4", "hls/360/0.ts"])
      await store(`clips/${publicId}/${made.replace("/", `/${shape}/`)}`);
    return store(`clips/${publicId}/${shape}.mp4`);
  };
  if (state !== "waiting") await store(`files/${publicId}/${up.id}/index.html`);
  if (["live", "waiting"].includes(state)) await store(`files/${publicId}/${next.id}/index.html`);
  await db.gameClip.create({
    data: { gameId: id, shape: "upright", key: await clip(), contentType: "video/mp4", bytes: 1 },
  });
  await db.gamePicture.create({
    data: { gameId: id, key: await picture(), position: 0, contentType: "image/jpeg", bytes: 1, alt: "Up" },
  });
  return { id, publicId, livePullId: up.id, pendingPullId: next.id, picture, clip };
}
type Game = Awaited<ReturnType<typeof game>>;

/** The folder of the version that waits for staff. */
const waitingFiles = ({ publicId, pendingPullId }: Game) => `files/${publicId}/${pendingPullId}/`;
const holdPicture = (gameId: string, key: string, position = 0) =>
  db.gameHeldPicture.create({ data: { gameId, key, position, contentType: "image/jpeg", bytes: 1, alt: "Held" } });
const post = (gameId: string, more: { pictureKey?: string; heldPictureKey?: string; waiting?: boolean }) =>
  db.gameUpdate.create({ data: { gameId, title: "News", body: "Some news.", publishedAt: at, ...more } });

/** One of every kind of file that can wait on a live game, and the key of each that a purge deletes by itself. */
async function holdAll({ id, picture, clip }: Game) {
  const held = {
    banner: await picture(),
    clip: await clip(),
    picture: await picture(),
    post: await picture(),
    waiting: await picture(),
  };
  await db.game.update({ where: { id }, data: { bannerKey: await picture(), heldBannerKey: held.banner } });
  await db.gameHeldClip.create({
    data: { gameId: id, shape: "upright", key: held.clip, contentType: "video/mp4", bytes: 1 },
  });
  await holdPicture(id, held.picture);
  await post(id, { pictureKey: await picture(), heldPictureKey: held.post });
  await post(id, { pictureKey: held.waiting, waiting: true });
  return held;
}
const heldRows = (gameId: string) =>
  Promise.all([
    db.gameHeldClip.count({ where: { gameId } }),
    db.gameHeldPicture.count({ where: { gameId } }),
    db.gameUpdate.count({ where: { gameId, OR: [{ waiting: true }, { heldPictureKey: { not: null } }] } }),
    db.game.count({ where: { id: gameId, heldBannerKey: { not: null } } }),
  ]);

/** The files that wait on a game by what its rows say, which is what the next run deletes. */
async function waitsOn(id: string) {
  const keyed = { select: { key: true } };
  const { heldBannerKey, heldClips, heldPictures, updates } = await db.game.findUniqueOrThrow({
    where: { id },
    select: {
      heldBannerKey: true,
      heldClips: keyed,
      heldPictures: keyed,
      updates: { select: { waiting: true, pictureKey: true, heldPictureKey: true } },
    },
  });
  return [
    heldBannerKey,
    ...[...heldClips, ...heldPictures].map(({ key }) => key),
    ...updates.flatMap(post => [post.heldPictureKey, post.waiting ? post.pictureKey : null]),
  ]
    .filter(key => key !== null)
    .toSorted();
}
/** The part of the hourly job that deletes what had to stay. */
const hourly = () =>
  databasePerRequest(
    () => db,
    () => {},
  )({
    event: {} as never,
    resolve: async () => {
      await finishRemovals(files, clock);
      return new Response();
    },
  });

const purge = () =>
  purgeDueAccounts({
    prisma: db,
    clock,
    files,
    secret: "test-secret-that-is-long-enough",
    money: leavers(false, clock, db),
  });
async function due(userId: string) {
  await requestDeletion({ prisma: db, clock }, userId);
  clock.advance(15 * DAY_MS);
}
/** Until this many wait for a lock. */
async function waits(count = 1) {
  for (const end = Date.now() + 5000; ; await Bun.sleep(5)) {
    const [row] = await db.$queryRaw<
      { n: number }[]
    >`SELECT count(*)::int AS n FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'`;
    if (row!.n >= count) return;
    if (Date.now() > end) throw new Error(`${row!.n} wait, not ${count}`);
  }
}
const takeDown = ({ id, livePullId }: Game, repository = gamesRepository(db)) =>
  applyDecision(
    id,
    { state: "live", pullId: livePullId, seen: null, decision: "taken_down", reason: "Bad" },
    clock,
    repository,
  );
/** Runs `act` once, just before the purge deletes `path`. */
function during(path: string, act: () => Promise<unknown>) {
  let ran = false;
  files.before = async next => {
    if (ran || next !== path) return;
    ran = true;
    await act();
  };
  return () => ran;
}
const statusOf = async (id: string) => (await db.user.findUniqueOrThrow({ where: { id } })).status;
const FAILED = "1 account(s) could not be deleted; 0 were.";

it.each([
  "banner",
  "clip",
  "its smaller sizes",
  "its old pieces",
  "picture",
  "post",
  "waiting",
  "its next version",
] as const)("deletes what waited on a live game in the next run when storage fails at the %s", async stuck => {
  const maker = await person(),
    live = await game(maker, "live");
  const before = files.keys();
  const held = await holdAll(live);
  const made = (folder: string) => held.clip.replace("/upright", `/${folder}/upright`).replace(".mp4", "/");
  const folders = {
    "its smaller sizes": made("mp4"),
    "its old pieces": made("hls"),
    "its next version": waitingFiles(live),
  };
  const waited = (key: string) =>
    Object.values(held).includes(key) || Object.values(folders).some(folder => key.startsWith(folder));
  const kept = files.keys().filter(key => !waited(key));
  expect(kept).toEqual(expect.arrayContaining(before.filter(key => !key.startsWith(waitingFiles(live)))));
  expect(kept).toContain(`files/${live.publicId}/${live.livePullId}/index.html`);
  expect(await heldRows(live.id)).toEqual([1, 1, 2, 1]);
  await due(maker);

  const broken = { ...held, ...folders }[stuck];
  files.before = path => (path === broken ? Promise.reject(new Error("the bucket is down")) : Promise.resolve());
  await expect(purge()).rejects.toThrow(FAILED);
  // The rows still name the one that failed and each that is left, so the next run finds them. What is gone isn't in the game any more.
  expect(await statusOf(maker)).toBe("pending_deletion");
  const failed = stuck in held ? broken : stuck === "its next version" ? null : held.clip;
  expect(await waitsOn(live.id)).toEqual(
    Object.values(held)
      .filter(key => key === failed || files.keys().includes(key))
      .toSorted(),
  );
  expect(files.keys().some(key => key.startsWith(broken))).toBe(true);
  // Staff can't let in what is half deleted.
  await expect(
    applyDecision(
      live.id,
      { state: "live", pullId: live.pendingPullId, seen: null, decision: "accepted" },
      clock,
      gamesRepository(db),
    ),
  ).rejects.toMatchObject({ status: 409 });

  files.before = () => Promise.resolve();
  expect(await purge()).toBe(1);
  expect(await statusOf(maker)).toBe("deleted");
  expect(files.keys().toSorted()).toEqual(kept.toSorted());
  expect(await heldRows(live.id)).toEqual([0, 0, 0, 0]);
  expect(await db.game.findUniqueOrThrow({ where: { id: live.id } })).toMatchObject({
    state: "live",
    makerUserId: "ruken-custodian",
    livePullId: live.livePullId,
    pendingPullId: null,
  });
  expect(await purge()).toBe(0);
});

it("keeps only the files players have of a live game: every older, unsent and half copied version goes", async () => {
  const maker = await person(),
    other = await person(),
    mine = await game(maker, "live"),
    others = await game(other, "live");
  // Staff let in the version that waits, so the one before it is an older one.
  for (const one of [mine, others]) {
    await applyDecision(
      one.id,
      { state: "live", pullId: one.pendingPullId, seen: null, decision: "accepted" },
      clock,
      gamesRepository(db),
    );
    expect(files.keys()).toContain(`files/${one.publicId}/${one.livePullId}/index.html`);
  }
  // One that was copied and never sent, and one whose copy stopped halfway, which no row names.
  const unsent = await db.gamePull.create({
    data: {
      id: crypto.randomUUID(),
      gameId: mine.id,
      commitSha: "b".repeat(40),
      fileCount: 1,
      totalBytes: 10n,
      connectHosts: [],
      pulledAt: at,
    },
  });
  const halfway = crypto.randomUUID();
  for (const id of [unsent.id, halfway, mine.pendingPullId]) await store(`files/${mine.publicId}/${id}/art/one.png`);
  const theirs = files.keys().filter(key => key.includes(`/${others.publicId}/`));
  await due(maker);

  // The bucket fails at one of them, so the next run has to find what is left.
  files.before = path =>
    path === `files/${mine.publicId}/${mine.livePullId}/`
      ? Promise.reject(new Error("the bucket is down"))
      : Promise.resolve();
  await expect(purge()).rejects.toThrow(FAILED);
  expect(await statusOf(maker)).toBe("pending_deletion");
  files.before = () => Promise.resolve();
  expect(await purge()).toBe(1);

  expect(
    files
      .keys()
      .filter(key => key.startsWith(`files/${mine.publicId}/`))
      .toSorted(),
  ).toEqual(["art/one.png", "index.html"].map(name => `files/${mine.publicId}/${mine.pendingPullId}/${name}`));
  expect(await db.game.findUniqueOrThrow({ where: { id: mine.id } })).toMatchObject({
    state: "live",
    makerUserId: "ruken-custodian",
    livePullId: mine.pendingPullId,
    pendingPullId: null,
  });
  // The versions say so too.
  const gone = async (gameId: string) =>
    Object.fromEntries(
      (await db.gameVersion.findMany({ where: { gameId } })).map(row => [row.pullId, row.goneAt !== null]),
    );
  expect(await gone(mine.id)).toEqual({ [mine.livePullId]: true, [mine.pendingPullId]: false });
  expect(await gone(others.id)).toEqual({ [others.livePullId]: false, [others.pendingPullId]: false });
  expect(files.keys().filter(key => key.includes(`/${others.publicId}/`))).toEqual(theirs);
});

it("lets someone who is mid-game on a version that was just replaced finish, and deletes it the next day", async () => {
  const maker = await person(),
    player = await person(),
    live = await game(maker, "live");
  // What an account left behind before this was kept track of. Cleaning that up is a decision of its own, so no run may touch it.
  const before = await game(maker, "live");
  await due(maker);
  const pass = (pullId: string, hours: number) =>
    db.playPass.create({
      data: {
        id: crypto.randomUUID().replaceAll("-", "").slice(0, 22),
        gameId: live.id,
        pullId,
        userId: player,
        madeAt: new Date(clock.epochMs()),
        expiresAt: new Date(clock.epochMs() + hours * HOUR_MS),
      },
    });
  await pass(live.livePullId, 23);
  await applyDecision(
    live.id,
    { state: "live", pullId: live.pendingPullId, seen: null, decision: "accepted" },
    clock,
    gamesRepository(db),
  );

  expect(await purge()).toBe(1);
  // Their details don't wait for that.
  expect(await statusOf(maker)).toBe("deleted");
  const [old, up] = [live.livePullId, live.pendingPullId].map(id => `files/${live.publicId}/${id}/index.html`) as [
    string,
    string,
  ];
  expect(files.keys()).toEqual(expect.arrayContaining([old, up]));
  const legacy = await db.gamePull.create({
    data: {
      id: crypto.randomUUID(),
      gameId: before.id,
      commitSha: "c".repeat(40),
      fileCount: 1,
      totalBytes: 10n,
      connectHosts: [],
      pulledAt: at,
    },
  });
  await db.gameVersion.create({ data: { gameId: before.id, pullId: legacy.id, number: 50, sentAt: at } });
  const left = await store(`files/${before.publicId}/${legacy.id}/index.html`);

  clock.advance(22 * HOUR_MS);
  expect(await purge()).toBe(0);
  expect(files.keys()).toContain(old);
  clock.advance(2 * HOUR_MS);
  files.before = () => Promise.reject(new Error("the bucket is down"));
  await expect(purge()).rejects.toThrow("1 old version(s) of games could not be deleted.");
  files.before = () => Promise.resolve();
  expect(await purge()).toBe(0);
  expect(files.keys()).not.toContain(old);
  expect(files.keys()).toEqual(
    expect.arrayContaining([up, left, `files/${before.publicId}/${before.livePullId}/index.html`]),
  );
});

it("keeps the files of a version players pick, and an older copy of it only while somebody plays that", async () => {
  const maker = await person(),
    player = await person(),
    live = await game(maker, "live"),
    { id: gameId, publicId } = live;
  const edition = await db.gameEdition.create({
    data: {
      gameId,
      code: "short",
      name: "Short version",
      line: "The first ten levels.",
      adults: false,
      changedAt: at,
      createdAt: at,
    },
  });
  const copy = async () => {
    const { id } = await db.gamePull.create({
      data: {
        id: crypto.randomUUID(),
        gameId,
        editionId: edition.id,
        commitSha: "e".repeat(40),
        fileCount: 1,
        totalBytes: 10n,
        connectHosts: [],
        pulledAt: at,
      },
    });
    return { id, key: await store(`files/${publicId}/${id}/index.html`) };
  };
  const [older, replaced, up, next] = [await copy(), await copy(), await copy(), await copy()];
  await db.gameEdition.update({
    where: { id: edition.id },
    data: {
      livePullId: up.id,
      liveName: "Short version",
      liveLine: "The first ten levels.",
      liveAge: "age_12",
      liveAt: at,
      newPullId: next.id,
    },
  });
  await due(maker);
  await db.playPass.create({
    data: {
      id: crypto.randomUUID().replaceAll("-", "").slice(0, 22),
      gameId,
      pullId: replaced.id,
      userId: player,
      madeAt: new Date(clock.epochMs()),
      expiresAt: new Date(clock.epochMs() + 23 * HOUR_MS),
    },
  });
  const left = () => [older, replaced, up, next].map(({ key }) => files.keys().includes(key));

  expect(await purge()).toBe(1);
  expect(left()).toEqual([false, true, true, false]);
  clock.advance(22 * HOUR_MS);
  await purge();
  expect(left()).toEqual([false, true, true, false]);
  clock.advance(2 * HOUR_MS);
  await purge();
  expect(left()).toEqual([false, false, true, false]);
  expect(files.keys()).toContain(`files/${publicId}/${live.livePullId}/index.html`);
  // Nor do the files players have go when they were last played long ago.
  clock.advance(3 * DAY_MS);
  await purge();
  expect(left()).toEqual([false, false, true, false]);
  expect(await db.gameEdition.findUniqueOrThrow({ where: { id: edition.id } })).toMatchObject({
    livePullId: up.id,
    newPullId: null,
    goneAt: null,
  });
});

it("lets people press Play while the older versions are deleted", async () => {
  const maker = await person(),
    player = await person(),
    live = await game(maker, "live");
  await due(maker);
  const pressed = during(waitingFiles(live), () =>
    db.$transaction(async tx => {
      await tx.$executeRaw`SET LOCAL lock_timeout = '1s'`;
      await tx.playPass.create({
        data: {
          id: "q".repeat(22),
          gameId: live.id,
          pullId: live.livePullId,
          userId: player,
          madeAt: at,
          expiresAt: new Date(+at + HOUR_MS),
        },
      });
    }),
  );
  expect(await purge()).toBe(1);
  expect(pressed()).toBe(true);
});

it("deletes a copy that lands after its game's folder was emptied, and a .zip still going up", async () => {
  const maker = await person(),
    live = await game(maker, "live");
  await store(`uploads/${live.publicId}/1-a/0`);
  await due(maker);
  const late = crypto.randomUUID();
  const landed = during(`uploads/${live.publicId}/`, async () => {
    await db.gamePull.create({
      data: {
        id: late,
        gameId: live.id,
        commitSha: "d".repeat(40),
        fileCount: 1,
        totalBytes: 10n,
        connectHosts: [],
        pulledAt: new Date(clock.epochMs()),
      },
    });
    await store(`files/${live.publicId}/${late}/index.html`);
  });
  await expect(purge()).rejects.toThrow(FAILED);
  expect(landed()).toBe(true);
  expect(await statusOf(maker)).toBe("pending_deletion");
  clock.advance(DAY_MS);
  expect(await purge()).toBe(1);
  expect(files.keys().filter(key => /^(files|uploads)/.test(key))).toEqual([
    `files/${live.publicId}/${live.livePullId}/index.html`,
  ]);
});

it("keeps the version that became the one players have in the middle of the purge, and the one before it until nobody plays that", async () => {
  const maker = await person(),
    player = await person(),
    live = await game(maker, "live");
  await db.gameVersion.createMany({
    data: [live.livePullId, live.pendingPullId].map((pullId, number) => ({
      gameId: live.id,
      pullId,
      number,
      sentAt: at,
    })),
  });
  const photo = await store("photos/0123456789abcdef0123456789abcdef.jpg");
  await db.mediaCheck.create({ data: { ownerId: maker, kind: "photo", key: photo, state: "shown", at } });
  await due(maker);
  // The purge has marked the maker's games by then, and deletes the photo before any game's files.
  await db.playPass.create({
    data: {
      id: crypto.randomUUID().replaceAll("-", "").slice(0, 22),
      gameId: live.id,
      pullId: live.livePullId,
      userId: player,
      madeAt: new Date(clock.epochMs()),
      expiresAt: new Date(clock.epochMs() + HOUR_MS),
    },
  });
  const swapped = during(photo, () =>
    db.game.update({ where: { id: live.id }, data: { livePullId: live.pendingPullId, pendingPullId: null } }),
  );
  expect(await purge()).toBe(1);
  expect(swapped()).toBe(true);
  expect(files.keys()).toContain(`files/${live.publicId}/${live.livePullId}/index.html`);
  clock.advance(DAY_MS);
  expect(await purge()).toBe(0);
  expect(files.keys().filter(key => key.startsWith("files/"))).toEqual([
    `files/${live.publicId}/${live.pendingPullId}/index.html`,
  ]);
});

it("deletes the files of a game staff take down in the middle of its maker's purge", async () => {
  const maker = await person(),
    off = await game(maker, "taken_off"),
    live = await game(maker, "live");
  await holdAll(live);
  await due(maker);
  // The purge has marked this maker's removed games already.
  const taken = during(`files/${off.publicId}/`, () => takeDown(live));

  await expect(purge()).rejects.toThrow(FAILED);
  expect(taken()).toBe(true);
  expect(await statusOf(maker)).toBe("pending_deletion");
  expect(files.keys()).toContain(`files/${live.publicId}/${live.livePullId}/index.html`);

  expect(await purge()).toBe(1);
  expect(await statusOf(maker)).toBe("deleted");
  expect(files.keys()).toEqual([]);
  expect(await db.game.findUniqueOrThrow({ where: { id: live.id } })).toMatchObject({
    state: "taken_down",
    makerUserId: maker,
  });
  expect(await purge()).toBe(0);
});

it("deletes the files of a game whose take-down ends just before the purge", async () => {
  const maker = await person(),
    live = await game(maker, "live");
  await due(maker);
  let purged!: Promise<number>;
  await db.$transaction(
    async tx => {
      await takeDown(live, gamesRepository(db, tx));
      purged = purge();
      await waits();
    },
    { timeout: 20_000 },
  );
  expect(await purged).toBe(1);
  expect(files.keys()).toEqual([]);
  expect(await db.game.findUniqueOrThrow({ where: { id: live.id } })).toMatchObject({
    state: "taken_down",
    makerUserId: maker,
  });
});

it("never puts a game up again once its files are being deleted", async () => {
  const maker = await person(),
    down = await game(maker, "taken_down");
  await due(maker);
  const undone = during(`pictures/${down.publicId}/`, () => undoTakeDown(down.id, true, gamesRepository(db)));
  expect(await purge()).toBe(1);
  expect(undone()).toBe(true);
  expect(files.keys()).toEqual([]);
  expect(await db.game.findUniqueOrThrow({ where: { id: down.id } })).toMatchObject({
    state: "taken_off",
    makerUserId: maker,
    livePullId: null,
  });
});

it("hands over a game whole when its take-down is taken back just before the purge", async () => {
  const maker = await person(),
    down = await game(maker, "taken_down"),
    kept = files.keys();
  await due(maker);
  let purged!: Promise<number>;
  await db.$transaction(
    async tx => {
      await undoTakeDown(down.id, true, gamesRepository(db, tx));
      purged = purge();
      await waits();
    },
    { timeout: 20_000 },
  );
  expect(await purged).toBe(1);
  expect(files.keys()).toEqual(kept);
  expect(await db.game.findUniqueOrThrow({ where: { id: down.id } })).toMatchObject({
    state: "live",
    makerUserId: "ruken-custodian",
    livePullId: down.livePullId,
  });
});

it("hands over a game whole when it is taken down and put back in the middle of the purge", async () => {
  const maker = await person(),
    off = await game(maker, "taken_off"),
    live = await game(maker, "live");
  const kept = files.keys().filter(key => key.includes(live.publicId) && !key.startsWith(waitingFiles(live)));
  await due(maker);
  const back = during(`files/${off.publicId}/`, async () => {
    await takeDown(live);
    await undoTakeDown(live.id, true, gamesRepository(db));
  });
  expect(await purge()).toBe(1);
  expect(back()).toBe(true);
  expect(files.keys()).toEqual(kept);
  expect(await db.game.findUniqueOrThrow({ where: { id: live.id } })).toMatchObject({
    state: "live",
    makerUserId: "ruken-custodian",
  });
});

it("keeps a waiting file that is also up, on another game, held by another game, or in a child-safety case", async () => {
  const maker = await person(),
    live = await game(maker, "live"),
    other = await game(await person(), "live");
  const [alone, up, elsewhere, waitsElsewhere, cased] = [
    await live.picture(),
    await live.picture(),
    await live.picture(),
    await live.picture(),
    await live.picture(),
  ] as const;
  for (const [position, key] of [alone, up, elsewhere, waitsElsewhere, cased].entries())
    await holdPicture(live.id, key, position);
  await post(live.id, { pictureKey: up });
  await post(other.id, { pictureKey: elsewhere });
  await post(other.id, { heldPictureKey: waitsElsewhere });
  const lockedKey = await store(`locked/${live.publicId}.jpg`);
  await db.childSafetyCase.create({
    data: {
      kind: "banner",
      subjectId: live.id,
      key: cased,
      lockedKey,
      wasUp: false,
      uploaderId: maker,
      facts: { name: "Leaving" },
      lockedAt: at,
      lockedById: "staff",
    },
  });
  const cases = await db.childSafetyCase.findMany();
  const kept = files.keys().filter(key => key !== alone && !key.startsWith(waitingFiles(live)));
  await due(maker);

  expect(await purge()).toBe(1);
  expect(await statusOf(maker)).toBe("deleted");
  expect(files.keys()).toEqual(kept);
  expect(await db.childSafetyCase.findMany()).toEqual(cases);
});

it("never deletes a locked clip that hasn't moved yet, and empties the rest of its game's folders", async () => {
  const maker = await person(),
    off = await game(maker, "taken_off"),
    { key } = await db.gameClip.findFirstOrThrow({ where: { gameId: off.id } });
  // The lock took it out of its game, and stopped before its file moved.
  await db.gameClip.delete({ where: { key } });
  const { id, lockedKey } = await db.childSafetyCase.create({
    data: {
      kind: "clip",
      subjectId: fileIdOf(key),
      key,
      lockedKey: `locked/${off.publicId}.mp4`,
      wasUp: false,
      uploaderId: maker,
      facts: { name: "Leaving" },
      lockedAt: at,
      lockedById: "staff",
    },
  });
  await due(maker);
  const gone: string[] = [];
  files.before = path => {
    gone.push(path);
    return Promise.resolve();
  };
  expect(await purge()).toBe(1);
  // It is written down that the clip still has to go, so the encoder makes no new sizes of it.
  expect([await statusOf(maker), files.keys()]).toEqual(["deleted", [key, expect.stringMatching(/^undo\/later\//)]]);
  // A clip can have many sizes, and one call takes them all.
  expect(gone.filter(path => path.includes("/mp4/"))).toEqual([`clips/${off.publicId}/mp4/`]);
  await hourly();
  expect(files.keys()).toContain(key);
  await settleCase(id, files, clock, db);
  await hourly();
  expect(files.keys()).toEqual([lockedKey]);
});

it("deletes a clip that came back to waiting once the Owner found no harm in it, like all else that waits", async () => {
  const maker = await person(),
    live = await game(maker, "live"),
    held = await holdAll(live),
    lockedKey = await store(`locked/${live.publicId}.mp4`);
  const { id } = await db.childSafetyCase.create({
    data: {
      kind: "clip",
      subjectId: fileIdOf(held.clip),
      key: held.clip,
      lockedKey,
      wasUp: false,
      uploaderId: maker,
      facts: { name: "Leaving" },
      lockedAt: at,
      lockedById: "staff",
      settledAt: at,
      notHarmAt: at,
      notHarmById: "owner",
      clearsAt: new Date(+at + 30 * DAY_MS),
    },
  });
  await due(maker);
  expect(await purge()).toBe(1);
  // Its sizes are served to anyone, so none of those stays either.
  const name = held.clip.split("/").at(-1)!.replace(".mp4", "");
  expect([await statusOf(maker), files.keys().filter(key => key.includes(`/${name}`))]).toEqual(["deleted", []]);
  // The locked copy goes when its own time is over.
  expect([files.keys().includes(lockedKey), await db.childSafetyCase.count({ where: { id } })]).toEqual([true, 1]);
});

it("tells a lock that waited while the purge deleted its file that the file is gone, and opens no case", async () => {
  const maker = await person(),
    live = await game(maker, "live"),
    held = await holdAll(live);
  await due(maker);
  let locked!: ReturnType<typeof lockGameFile>;
  const pressed = during(held.clip, async () => {
    locked = lockGameFile(held.clip, { aiCallId: null }, "child_safety", clock, db);
    void locked.catch(() => {});
    await waits();
  });
  expect(await purge()).toBe(1);
  expect([pressed(), await locked, await statusOf(maker)]).toEqual([true, { result: "gone" }, "deleted"]);
  expect([files.keys().includes(held.clip), await db.childSafetyCase.count({ where: { key: held.clip } })]).toEqual([
    false,
    0,
  ]);
});

it("never deletes what waited on a live game and was locked in the middle of the purge", async () => {
  const maker = await person(),
    live = await game(maker, "live"),
    held = await holdAll(live),
    photoKey = await store(`photos/${String(++made).padStart(16, "0")}.jpg`);
  await db.makerPage.create({ data: { userId: maker, name: "Leaving", handle: maker, photoKey } });
  await due(maker);
  // By then the purge has read which files wait, and the photo goes before them.
  let locked: Awaited<ReturnType<typeof lockGameFile>> | undefined;
  const between = during(photoKey, async () => {
    locked = await lockGameFile(held.clip, { aiCallId: null }, "child_safety", clock, db);
  });
  expect(await purge()).toBe(1);
  expect([between(), locked?.result, await statusOf(maker)]).toEqual([true, "done", "deleted"]);
  expect(files.keys()).toContain(held.clip);
  // What wasn't locked is gone.
  for (const key of [photoKey, held.banner, held.picture, held.post, held.waiting])
    expect(files.keys()).not.toContain(key);
  const { id, lockedKey } = await db.childSafetyCase.findFirstOrThrow({ where: { key: held.clip } });
  await settleCase(id, files, clock, db);
  expect(files.keys()).toContain(lockedKey);
  expect(files.keys()).not.toContain(held.clip);
});

it("deletes nothing while our AI looks at something of theirs, or found possible harm to a child in it and the Owner hasn't it yet", async () => {
  for (const goesOn of ["look", "harm"]) {
    const maker = await person(),
      off = await game(maker, "taken_off"),
      { key } = await db.gamePicture.findFirstOrThrow({ where: { gameId: off.id } });
    const kept = files.keys(),
      one = { kind: "game_picture", thingId: fileIdOf(key) };
    await due(maker);
    await db.aiLook.create({
      data: {
        ...one,
        personId: maker,
        state: "waiting",
        dueAt: at,
        at,
        ...(goesOn === "look" ? { leaseUntil: new Date(clock.epochMs() + 120_000) } : { scores: { harm: [{}] } }),
      },
    });
    expect([await purge(), await statusOf(maker), files.keys()], goesOn).toEqual([0, "pending_deletion", kept]);
    // The Owner has it by then, or our AI found nothing.
    await db.aiLook.update({
      where: { kind_thingId: one },
      data: { state: "done", doneAt: at, leaseUntil: null, scores: {} },
    });
    expect([await purge(), await statusOf(maker), files.keys()], goesOn).toEqual([1, "deleted", []]);
  }
});

/** A sign-in that began an hour before the wait was over. */
const comesBack = (userId: string) =>
  restoreOnSignIn(db, new TestClock(new Date(+at + 14 * DAY_MS - HOUR_MS).toISOString()), userId);

it("deletes nothing when the person comes back just before the purge", async () => {
  const maker = await person(),
    off = await game(maker, "taken_off"),
    live = await game(maker, "live");
  await holdAll(live);
  const kept = files.keys();
  await due(maker);
  let both!: Promise<[boolean, number]>;
  await db.$transaction(
    async tx => {
      await tx.$queryRaw`SELECT id FROM "DeletionRequest" WHERE "userId" = ${maker} FOR UPDATE`;
      const back = comesBack(maker);
      void back.catch(() => {});
      await waits(1);
      // The purge has read that the request is open, and now waits behind the sign-in.
      both = Promise.all([back, purge()]);
      void both.catch(() => {});
      await waits(2);
    },
    { timeout: 20_000 },
  );
  expect(await both).toEqual([true, 0]);
  expect(await statusOf(maker)).toBe("active");
  expect(files.keys()).toEqual(kept);
  expect(await db.game.findUniqueOrThrow({ where: { id: off.id } })).toMatchObject({ livePullId: off.livePullId });
  expect(await db.game.findUniqueOrThrow({ where: { id: live.id } })).toMatchObject({
    pendingPullId: live.pendingPullId,
    pendingSince: at,
  });
});

it("tells a person who comes back once the purge has started that it is too late", async () => {
  const maker = await person(),
    off = await game(maker, "taken_off");
  await due(maker);
  const answers: boolean[] = [];
  files.before = async () => {
    answers.push(await comesBack(maker));
    throw new Error("the bucket is down");
  };
  await expect(purge()).rejects.toThrow(FAILED);
  answers.push(await comesBack(maker));
  expect(answers).toEqual([false, false]);
  expect(await statusOf(maker)).toBe("pending_deletion");

  files.before = () => Promise.resolve();
  expect(await purge()).toBe(1);
  expect(await statusOf(maker)).toBe("deleted");
  expect(files.keys().filter(key => key.includes(off.publicId))).toEqual([]);
});

/** Staff, and a maker whose game waits for its first check with the account due to be deleted. */
async function firstCheck() {
  const maker = await person(),
    staff = await person(),
    waiting = await game(maker, "waiting");
  await db.staffAssignment.create({ data: { userId: staff, role: "curator" } });
  await due(maker);
  const checks = createChecks(
    {
      play: {
        siteOrigin: "https://example.test",
        gameAddressPattern: "https://{name}.games.test",
        pathHost: "",
        passSecret: "example",
      },
      files,
    },
    clock,
    checksRepository(clock, db),
  );
  const read = await checks.gameForReview(staff, waiting.publicId);
  await played(db, { kind: "game", id: waiting.id }, [staff], new Date(clock.epochMs()));
  return {
    maker,
    waiting,
    checks,
    accept: () => checks.decide(pressBy(staff), read, { do: "accept", seen: undefined }),
  };
}

it("refuses staff who let in a game that waits for its first check while it is being deleted", async () => {
  const { maker, waiting, accept } = await firstCheck();
  let refused: unknown;
  const pressed = during(`files/${waiting.publicId}/`, async () => {
    refused = await accept().catch((error: unknown) => error);
  });
  expect(await purge()).toBe(1);
  expect(pressed()).toBe(true);
  expect(refused).toMatchObject({ status: 409 });
  expect(files.keys()).toEqual([]);
  expect(await db.gameReview.count({ where: { gameId: waiting.id } })).toBe(0);
  expect(await db.game.findUniqueOrThrow({ where: { id: waiting.id } })).toMatchObject({
    state: "taken_off",
    makerUserId: maker,
    livePullId: null,
  });
});

it("lets no game in on a decision day that falls in the middle of its maker's purge", async () => {
  const { maker, waiting, checks, accept } = await firstCheck();
  await accept();
  const review = await db.gameReview.findFirstOrThrow({ where: { gameId: waiting.id } });
  clock.set(new Date(+review.goesOutOn! + DAY_MS).toISOString());
  let says: string[] = [];
  const sent = during(`files/${waiting.publicId}/`, async () => {
    says = await checks.sendOutDecisionDays();
  });
  expect(await purge()).toBe(1);
  expect(sent()).toBe(true);
  expect(says.at(-1)).toContain("0 got in, 0 went back.");
  expect(await db.decisionOutcome.findMany({ where: { reviewId: review.id }, select: { result: true } })).toEqual([
    { result: "lapsed" },
  ]);
  expect(files.keys()).toEqual([]);
  expect(await db.game.findUniqueOrThrow({ where: { id: waiting.id } })).toMatchObject({
    state: "taken_off",
    makerUserId: maker,
    livePullId: null,
  });
});
