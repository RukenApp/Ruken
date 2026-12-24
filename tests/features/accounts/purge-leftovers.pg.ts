import { afterAll, beforeAll, beforeEach, expect, it } from "bun:test";
import { purgeDueAccounts, requestDeletion } from "../../../src/features/accounts/deletion.ts";
import { gamesRepository } from "../../../src/features/games/repository.ts";
import { applyDecision, undoTakeDown } from "../../../src/features/games/service.ts";
import type { PrismaClient } from "../../../src/lib/server/db.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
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

const at = new Date("2026-12-01T12:00:00Z"), DAY_MS = 86_400_000;
let database: TestDatabase, db: PrismaClient, files: Bucket, clock: TestClock, made = 0;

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
});

async function person() {
  const id = `leaver${++made}`;
  await db.user.create({ data: { id, name: "Leaving", email: `${id}@test.ruken.invalid`, phoneNumber: `+1312555${String(made).padStart(4, "0")}` } });
  return id;
}

const store = async (key: string) => {
  await files.put(key, new Uint8Array([1]));
  return key;
};

/** A game that is or was live, with its files, a clip and a picture. A live one also has a pull waiting for staff. */
async function game(makerUserId: string, state: "live" | "taken_off" | "taken_down") {
  const publicId = "left" + [...String(++made).padStart(6, "0")].map(digit => "abcdefghij"[Number(digit)]).join("");
  const { id } = await db.game.create({ data: { publicId, slug: publicId, makerUserId, name: "A game", oneLine: "A game about a thing.",
    playsOn: "phone_and_computer", repoFullName: "acme/game", ageRating: "age_12" } });
  const pull = { gameId: id, commitSha: "a".repeat(40), fileCount: 1, totalBytes: 10n, connectHosts: [], pulledAt: at };
  const up = await db.gamePull.create({ data: { ...pull, id: crypto.randomUUID() } });
  const next = await db.gamePull.create({ data: { ...pull, id: crypto.randomUUID() } });
  await db.game.update({ where: { id }, data: { state, livePullId: up.id, ...state === "live" && { pendingPullId: next.id, pendingSince: at } } });
  let names = 0;
  const name = () => String(++names).padStart(16, "0");
  const picture = () => store(`pictures/${publicId}/${name()}.jpg`);
  const clip = async () => {
    const shape = `upright-${name()}`;
    await store(`clips/${publicId}/mp4/${shape}/360.mp4`);
    return store(`clips/${publicId}/${shape}.mp4`);
  };
  await store(`files/${publicId}/${up.id}/index.html`);
  await db.gameClip.create({ data: { gameId: id, shape: "upright", key: await clip(), contentType: "video/mp4", bytes: 1 } });
  await db.gamePicture.create({ data: { gameId: id, key: await picture(), position: 0, contentType: "image/jpeg", bytes: 1, alt: "Up" } });
  return { id, publicId, livePullId: up.id, pendingPullId: next.id, picture, clip };
}
type Game = Awaited<ReturnType<typeof game>>;

const holdPicture = (gameId: string, key: string, position = 0) =>
  db.gameHeldPicture.create({ data: { gameId, key, position, contentType: "image/jpeg", bytes: 1, alt: "Held" } });
const post = (gameId: string, more: { pictureKey?: string; heldPictureKey?: string; waiting?: boolean }) =>
  db.gameUpdate.create({ data: { gameId, title: "News", body: "Some news.", publishedAt: at, ...more } });

/** One of every kind of file that can wait on a live game, and the key of each that a purge deletes by itself. */
async function holdAll({ id, picture, clip }: Game) {
  const held = { banner: await picture(), clip: await clip(), picture: await picture(), post: await picture(), waiting: await picture() };
  await db.game.update({ where: { id }, data: { bannerKey: await picture(), heldBannerKey: held.banner } });
  await db.gameHeldClip.create({ data: { gameId: id, shape: "upright", key: held.clip, contentType: "video/mp4", bytes: 1 } });
  await holdPicture(id, held.picture);
  await post(id, { pictureKey: await picture(), heldPictureKey: held.post });
  await post(id, { pictureKey: held.waiting, waiting: true });
  return held;
}
const heldRows = (gameId: string) => Promise.all([
  db.gameHeldClip.count({ where: { gameId } }), db.gameHeldPicture.count({ where: { gameId } }),
  db.gameUpdate.count({ where: { gameId, OR: [{ waiting: true }, { heldPictureKey: { not: null } }] } }),
  db.game.count({ where: { id: gameId, heldBannerKey: { not: null } } }),
]);

const purge = () => purgeDueAccounts({ prisma: db, clock, files, secret: "test-secret-that-is-long-enough" });
async function due(userId: string) {
  await requestDeletion({ prisma: db, clock }, userId);
  clock.advance(15 * DAY_MS);
}
/** Until something waits for a lock. */
async function waits() {
  for (const end = Date.now() + 5000; ; await Bun.sleep(5)) {
    const [row] = await db.$queryRaw<{ n: number }[]>`SELECT count(*)::int AS n FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'`;
    if (row!.n) return;
    if (Date.now() > end) throw new Error("Nothing waits");
  }
}
const takeDown = ({ id, livePullId }: Game, repository = gamesRepository(db)) =>
  applyDecision(id, { state: "live", pullId: livePullId, seen: null, decision: "taken_down", reason: "Bad" }, clock, repository);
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

it.each(["banner", "clip", "its smaller sizes", "picture", "post", "waiting"] as const)(
  "deletes what waited on a live game in the next run when storage fails at the %s", async stuck => {
    const maker = await person(), live = await game(maker, "live");
    const before = files.keys();
    const held = await holdAll(live);
    const ladder = held.clip.replace("/upright", "/mp4/upright").replace(".mp4", "/");
    const waited = (key: string) => Object.values(held).includes(key) || key.startsWith(ladder);
    const kept = files.keys().filter(key => !waited(key));
    expect(kept).toEqual(expect.arrayContaining(before));
    const rows = await heldRows(live.id);
    expect(rows).toEqual([1, 1, 2, 1]);
    await due(maker);

    const broken = stuck === "its smaller sizes" ? ladder : held[stuck];
    files.before = path => path === broken ? Promise.reject(new Error("the bucket is down")) : Promise.resolve();
    await expect(purge()).rejects.toThrow(FAILED);
    // The rows still name the files, so the next run can find them.
    expect(await statusOf(maker)).toBe("pending_deletion");
    expect(await heldRows(live.id)).toEqual(rows);
    expect(files.keys().some(key => key.startsWith(broken))).toBe(true);
    // Staff can't let in what is half deleted.
    await expect(applyDecision(live.id, { state: "live", pullId: live.pendingPullId, seen: null, decision: "accepted" }, clock, gamesRepository(db)))
      .rejects.toMatchObject({ status: 409 });

    files.before = () => Promise.resolve();
    expect(await purge()).toBe(1);
    expect(await statusOf(maker)).toBe("deleted");
    expect(files.keys().toSorted()).toEqual(kept.toSorted());
    expect(await heldRows(live.id)).toEqual([0, 0, 0, 0]);
    expect(await db.game.findUniqueOrThrow({ where: { id: live.id } }))
      .toMatchObject({ state: "live", makerUserId: "ruken-custodian", livePullId: live.livePullId, pendingPullId: null });
    expect(await purge()).toBe(0);
  });

it("deletes the files of a game staff take down in the middle of its maker's purge", async () => {
  const maker = await person(), off = await game(maker, "taken_off"), live = await game(maker, "live");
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
  expect(await db.game.findUniqueOrThrow({ where: { id: live.id } })).toMatchObject({ state: "taken_down", makerUserId: maker });
  expect(await purge()).toBe(0);
});

it("deletes the files of a game whose take-down ends just before the purge", async () => {
  const maker = await person(), live = await game(maker, "live");
  await due(maker);
  let purged!: Promise<number>;
  await db.$transaction(async tx => {
    await takeDown(live, gamesRepository(db, tx));
    purged = purge();
    await waits();
  }, { timeout: 20_000 });
  expect(await purged).toBe(1);
  expect(files.keys()).toEqual([]);
  expect(await db.game.findUniqueOrThrow({ where: { id: live.id } })).toMatchObject({ state: "taken_down", makerUserId: maker });
});

it("never puts a game up again once its files are being deleted", async () => {
  const maker = await person(), down = await game(maker, "taken_down");
  await due(maker);
  const undone = during(`pictures/${down.publicId}/`, () => undoTakeDown(down.id, true, gamesRepository(db)));
  expect(await purge()).toBe(1);
  expect(undone()).toBe(true);
  expect(files.keys()).toEqual([]);
  expect(await db.game.findUniqueOrThrow({ where: { id: down.id } })).toMatchObject({ state: "taken_off", makerUserId: maker, livePullId: null });
});

it("hands over a game whole when its take-down is taken back just before the purge", async () => {
  const maker = await person(), down = await game(maker, "taken_down"), kept = files.keys();
  await due(maker);
  let purged!: Promise<number>;
  await db.$transaction(async tx => {
    await undoTakeDown(down.id, true, gamesRepository(db, tx));
    purged = purge();
    await waits();
  }, { timeout: 20_000 });
  expect(await purged).toBe(1);
  expect(files.keys()).toEqual(kept);
  expect(await db.game.findUniqueOrThrow({ where: { id: down.id } }))
    .toMatchObject({ state: "live", makerUserId: "ruken-custodian", livePullId: down.livePullId });
});

it("hands over a game whole when it is taken down and put back in the middle of the purge", async () => {
  const maker = await person(), off = await game(maker, "taken_off"), live = await game(maker, "live");
  const kept = files.keys().filter(key => key.includes(live.publicId));
  await due(maker);
  const back = during(`files/${off.publicId}/`, async () => {
    await takeDown(live);
    await undoTakeDown(live.id, true, gamesRepository(db));
  });
  expect(await purge()).toBe(1);
  expect(back()).toBe(true);
  expect(files.keys()).toEqual(kept);
  expect(await db.game.findUniqueOrThrow({ where: { id: live.id } })).toMatchObject({ state: "live", makerUserId: "ruken-custodian" });
});

it("keeps a waiting file that is also up, on another game, held by another game, or in a child-safety case", async () => {
  const maker = await person(), live = await game(maker, "live"), other = await game(await person(), "live");
  const [alone, up, elsewhere, waitsElsewhere, cased] =
    [await live.picture(), await live.picture(), await live.picture(), await live.picture(), await live.picture()] as const;
  for (const [position, key] of [alone, up, elsewhere, waitsElsewhere, cased].entries()) await holdPicture(live.id, key, position);
  await post(live.id, { pictureKey: up });
  await post(other.id, { pictureKey: elsewhere });
  await post(other.id, { heldPictureKey: waitsElsewhere });
  const lockedKey = await store(`locked/${live.publicId}.jpg`);
  await db.childSafetyCase.create({ data: { kind: "banner", subjectId: live.id, key: cased, lockedKey, wasUp: false, uploaderId: maker,
    facts: { name: "Leaving" }, lockedAt: at, lockedById: "staff" } });
  const cases = await db.childSafetyCase.findMany();
  const kept = files.keys().filter(key => key !== alone);
  await due(maker);

  expect(await purge()).toBe(1);
  expect(await statusOf(maker)).toBe("deleted");
  expect(files.keys()).toEqual(kept);
  expect(await db.childSafetyCase.findMany()).toEqual(cases);
});
