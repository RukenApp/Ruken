import { afterAll, beforeAll, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { GAMES, HELD_CLIP, STUDIO_GAMES, seed } from "../../../scripts/seed-preview.ts";
import {
  clipsOf,
  picturesOf,
  updatesOf,
  undoRemoval,
  applyDecision,
  createGames,
  gamesRepository,
  ownGameOr404,
  gamePage,
  factsKeyOf,
  ladderFolderOf,
  failedMarkOf,
  makerPicture,
  numbers,
  setShowsPlayerCount,
  weekOf,
} from "../../../src/features/games/games.ts";
import { feedRepository } from "../../../src/features/feed/repository.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { createFakeLooker, createOffLooker, type Looker } from "../../../src/lib/server/looker.ts";
import { GET as media } from "../../../src/routes/media/[...key]/+server.ts";
import { POST as job } from "../../../src/routes/jobs/encode-clips/+server.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { chunk, PLACE, pngFile } from "../../support/picture-files.ts";
import { TestClock } from "../../support/test-clock.ts";
import type { PrismaClient } from "../../support/generated/prisma/client.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

let database: TestDatabase;
const clock = new TestClock("2027-02-20T16:00:00Z");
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

function upload(body: Buffer, type: string) {
  return new Request("https://ruken.test", {
    method: "POST",
    body: new Uint8Array(body),
    headers: { "content-length": String(body.length), "content-type": type },
  });
}
const video = readFileSync("src/stories/clips/tall.mp4");
video.writeUInt32BE(15000, video.indexOf("mvhd") + 20);
const picture = Buffer.from(pngFile({ width: 640, height: 768 }));
const files = new MemoryFileStore();
const tasks: (() => Promise<void>)[] = [];
const root = {
  files,
  looks: { postLockSince: null },
  encoder: null,
  auth: { production: false, secret: "", baseURL: "" },
  runInBackground: (task: () => Promise<void>) => tasks.push(task),
};

it("allocates distinct positions under contention and serves the fake ladder after the upload returns", async () => {
  await request(async () => {
    const { makerUserId } = GAMES[0];
    const { slug } = await games.createGame(makerUserId, "Red Moon");
    const owner = await ownGameOr404(games, slug, makerUserId);
    const clips = clipsOf(root, owner, "upright", clock);
    const add = () => clips.upload(upload(video, "video/mp4"));
    const pair = await Promise.all([add(), add()]);
    expect(pair.map(c => c.position).sort()).toEqual([0, 1]);
    expect(pair[0]).toMatchObject({ ladder: [], encodedAt: null });
    for (let i = 2; i < 5; i++) expect((await add()).position).toBe(i);
    await expect(add()).rejects.toThrow("5 clips");
    expect(await files.list("clips/")).toHaveLength(5);
    const key = pair[0]!.key;
    expect(tasks).toHaveLength(5);
    for (const task of tasks.splice(0, 2)) await task();
    const recorded = await clips.list();
    for (const clip of pair)
      expect(recorded.find(c => c.key === clip.key)).toMatchObject({
        ladder: [240, 360],
        durationMs: 15000,
        encodedAt: new Date(clock.epochMs()),
        state: "added",
      });
    for (const name of ["240.mp4", "360.mp4", "poster.jpg", "facts.json"]) {
      const served = await media({
        request: new Request("https://ruken.test"),
        locals: { root },
        params: { key: ladderFolderOf(key) + name },
      } as never);
      expect(served.status).toBe(name === "facts.json" ? 404 : 200);
      if (name === "poster.jpg")
        expect(new Uint8Array(await served.arrayBuffer()).slice(0, 2)).toEqual(new Uint8Array([255, 216]));
    }
    const mark = readFileSync("src/stories/clips/ladder/tall/facts.json");
    const third = recorded.find(c => c.position === 2)!;
    expect(third.state).toBe("encoding");
    await files.put(factsKeyOf(third.key), mark);
    expect((await clips.list()).find(c => c.key === third.key)?.state).toBe("added");
    const pending = (await clips.list()).find(c => c.state === "encoding")!;
    await files.put(failedMarkOf(pending.key), new TextEncoder().encode('{"tries":3,"at":1}'));
    expect((await clips.list()).find(c => c.key === pending.key)?.state).toBe("failed");
    await files.put(factsKeyOf(pending.key), mark);
    await expect(games.sendForReview(slug, makerUserId, files)).rejects.toMatchObject({ question: "line" });
    expect(
      (await database.prisma.gameClip.findUniqueOrThrow({ where: { key: pending.key } })).encodedAt,
    ).not.toBeNull();
    await clips.remove(key);
    expect(await files.head(key)).toBeNull();
    expect(await files.list(ladderFolderOf(key))).toEqual([]);
    expect((await add()).position).toBe(pair[0]!.position);
    const pictures = picturesOf(files, owner, clock);
    for (let n = 1; n <= 10; n++)
      expect((await pictures.upload(upload(picture, "image/png"))).alt).toBe("Red Moon, picture " + n);
    await expect(pictures.upload(upload(picture, "image/png"))).rejects.toThrow("10 pictures");
  });
}, 30000);

it("records both tables before retrying, skipping recent and final failures", async () => {
  await request(async () => {
    const db = database.prisma;
    const files = new MemoryFileStore();
    const current = await db.gameClip.findFirstOrThrow({ where: { gameId: GAMES[6].id } });
    const held = await db.gameHeldClip.update({ where: { key: HELD_CLIP.key }, data: { encodedAt: null, ladder: [] } });
    const facts = readFileSync("src/stories/clips/ladder/tall/facts.json");
    for (const row of [current, held]) await files.put(factsKeyOf(row.key), facts);
    const retry = [1, 2, 3].map(n => "clips/testcloud7/wide-" + String(n).repeat(16) + ".mp4");
    for (const [i, key] of retry.entries()) {
      await files.put(key, video);
      await files.put(
        failedMarkOf(key),
        new TextEncoder().encode(JSON.stringify({ tries: i + 1, at: i === 1 ? Number.MAX_SAFE_INTEGER : 0 })),
      );
    }
    const asked: string[] = [];
    const encoder = {
      async stream(key: string) {
        expect((await db.gameClip.findUniqueOrThrow({ where: { id: current.id } })).ladder).toEqual([240, 360]);
        expect((await db.gameHeldClip.findUniqueOrThrow({ where: { id: held.id } })).encodedAt).not.toBeNull();
        asked.push(key);
      },
    };
    const answer = await job({
      locals: { root: { files, encoder, auth: { production: true }, jobs: { secret: "test" } } },
      request: new Request("https://ruken.test", { method: "POST", headers: { authorization: "Bearer test" } }),
    } as never);
    expect(answer.status).toBe(200);
    expect(asked).toEqual([retry[0]!]);
  });
});

it("asks for a clip's stills and sound only while our AI looks at what is new, and never of a maker under 18", async () => {
  await request(async () => {
    const db = database.prisma,
      { publicId, makerUserId } = await db.game.findUniqueOrThrow({ where: { id: GAMES[0].id } });
    const files = new MemoryFileStore();
    await files.put(`clips/${publicId}/wide-${"9".repeat(16)}.mp4`, video);
    const asks = async (looker: Looker = createFakeLooker()) => {
      const wanted: unknown[] = [],
        encoder = {
          stream: async (_key: string, look?: boolean) => {
            wanted.push(look);
          },
        };
      await job({
        locals: { root: { files, encoder, looker, auth: { production: true }, jobs: { secret: "test" } } },
        request: new Request("https://ruken.test", { method: "POST", headers: { authorization: "Bearer test" } }),
      } as never);
      return wanted;
    };
    expect(await asks()).toEqual([false]);
    await db.staffSwitch.create({
      data: { name: "ai_looks", off: false, why: "A test", byId: "owner", at: new Date() },
    });
    expect([await asks(), await asks(createOffLooker())]).toEqual([[true], [false]]);
    const { adultOn } = await db.user.findUniqueOrThrow({ where: { id: makerUserId } });
    await db.user.update({ where: { id: makerUserId }, data: { adultOn: new Date("2090-01-01") } });
    expect(await asks()).toEqual([false]);
    await db.user.update({ where: { id: makerUserId }, data: { adultOn } });
    await db.staffSwitch.deleteMany();
  });
});

it("hides held clips, pictures, new posts and edits until the same approval, keeping live minimums", async () => {
  await request(async () => {
    const { id, slug, makerUserId, pullId } = GAMES[4];
    const owner = await ownGameOr404(games, slug, makerUserId);
    const pictures = picturesOf(files, owner, clock);
    const updates = updatesOf(owner, clock);
    const page = async () => {
      const result = await gamePage(slug, null, clock);
      if (result.state !== "ready") throw new Error("Missing game");
      return result;
    };
    const feed = () => feedRepository(clock).liveGameBySlug(slug);
    const before = await page();
    expect(before.updates.map(u => u.title)).not.toContain("New flowers");
    expect((await feed())?.clips.wide).toEqual([]);
    expect(before.media.filter(m => m.kind === "video")).toHaveLength(5);
    await expect(pictures.remove((await pictures.list()).public[0]!.key)).rejects.toThrow("three");
    const wide = clipsOf(root, owner, "wide", clock);
    const added = await wide.upload(upload(video, "VIDEO/MP4; codecs=avc1"));
    expect(added.contentType).toBe("video/mp4");
    expect(added.position).toBe(1);
    expect((await wide.list()).find(c => c.key === added.key)).toMatchObject({ held: true, state: "encoding" });
    expect((await feed())?.clips.wide).toEqual([]);
    await wide.remove(added.key);
    const photo = await pictures.upload(upload(picture, "image/png"));
    const post = (await updates.list()).find(u => !u.waiting)!;
    await updates.save({ title: "New title", body: "More flowers", pictureKey: photo.key }, post.id);
    await expect(updates.save({ title: "x".repeat(61), body: "x" })).rejects.toThrow("60");
    await expect(updates.save({ title: "x", body: "x".repeat(501) })).rejects.toThrow("500");
    const news = await updates.save({ title: "News", body: "Read me" });
    // Pressed again after the answer got lost.
    expect((await updates.save({ title: "News", body: "Read me" })).id).toBe(news.id);
    const told = await updates.save({ title: "News", body: "Read me", tellFollowers: true });
    expect(told).toMatchObject({ id: news.id, tellFollowers: true });
    await updates.save({ title: "News", body: "Read me", tellFollowers: false });
    expect((await updates.list()).filter(u => u.title === "News")).toHaveLength(1);
    expect(news.waiting).toBe(true);
    expect((await page()).updates).toEqual(before.updates);
    expect((await page()).media).toEqual(before.media);
    await games.sendLiveChanges(slug, makerUserId, files);
    const sent = await ownGameOr404(games, slug, makerUserId);
    await applyDecision(id, { state: "live", decision: "accepted", pullId, seen: sent.changedAt }, clock);
    expect((await feed())?.clips.wide[0]?.key).toBe(HELD_CLIP.key);
    expect((await page()).media).toHaveLength(before.media.length + 2);
    expect((await page()).updates.map(u => u.title)).toEqual(
      expect.arrayContaining(["News", "New title", "New flowers"]),
    );
    expect((await page()).updates.find(u => u.title === "New title")?.picture).toBe("/media/" + photo.key);
    await updates.remove(news.id);
    expect((await page()).updates.map(u => u.title)).not.toContain("News");
    expect((await ownGameOr404(games, slug, makerUserId)).hasHeldMedia).toBe(false);
    const one = await ownGameOr404(games, GAMES[2].slug, makerUserId);
    const clips = clipsOf(root, one, "wide", clock);
    await expect(clips.remove((await clips.list())[0]!.key)).rejects.toThrow("one clip");
  });
}, 30000);

const waiting = STUDIO_GAMES.find(game => game.state === "waiting")!;

it("lets a waiting game change media, lapses the old decision and keeps the minimums", async () => {
  await request(async () => {
    const { id, slug, makerUserId, pullId } = waiting;
    const owner = await ownGameOr404(games, slug, makerUserId);
    const pictures = picturesOf(files, owner, clock);
    const extra = await pictures.upload(upload(picture, "image/png"));
    expect((await pictures.list()).public).toContainEqual(extra);
    const edited = await ownGameOr404(games, slug, makerUserId);
    expect(Number(edited.changedAt)).toBeGreaterThan(Number(owner.changedAt));
    await expect(
      applyDecision(id, { state: "waiting", decision: "accepted", pullId, seen: owner.changedAt }, clock),
    ).rejects.toMatchObject({ status: 409 });
    await pictures.remove(extra.key);
    await expect(pictures.remove((await pictures.list()).public[0]!.key)).rejects.toThrow("three pictures");
    const clips = clipsOf(root, owner, "wide", clock);
    await expect(clips.remove((await clips.list())[0]!.key)).rejects.toThrow("one clip");
  });
});

it.each([GAMES[3], waiting])("keeps the last encoded clip when another is still encoding in $slug", async game => {
  await request(async () => {
    const owner = await ownGameOr404(games, game.slug, game.makerUserId);
    const clips = clipsOf(root, owner, "wide", clock);
    const encoded = (await clips.list())[0]!;
    const pending = await database.prisma.gameClip.create({
      data: {
        gameId: game.id,
        shape: "wide",
        position: 1,
        key: `clips/${game.publicId}/wide-0123456789abcdef.mp4`,
        contentType: "video/mp4",
        bytes: video.length,
      },
    });
    await expect(clips.remove(encoded.key)).rejects.toThrow("one clip");
    await clips.remove(pending.key);
    expect((await clips.list()).map(row => row.key)).toEqual([encoded.key]);
  });
});

it("retains a held update's picture across text edits and gallery replacements", async () => {
  await request(async () => {
    const { id, slug, makerUserId, pullId } = GAMES[2];
    const owner = await ownGameOr404(games, slug, makerUserId);
    const pictures = picturesOf(files, owner, clock);
    const updates = updatesOf(owner, clock);
    const [first, second] = await updates.list();
    const photo = await pictures.upload(upload(picture, "image/png"));
    await updates.save({ pictureKey: photo.key }, first!.id);
    await pictures.remove(photo.key);
    expect(await files.head(photo.key)).not.toBeNull();
    expect((await updates.save({ title: "A new title" }, first!.id)).heldPictureKey).toBe(photo.key);

    const old = (await pictures.list()).public[2]!;
    await updates.save({ pictureKey: old.key }, second!.id);
    const replacement = await pictures.upload(upload(picture, "image/png"));
    await database.prisma.gameHeldPicture.update({ where: { key: replacement.key }, data: { position: old.position } });
    await games.sendLiveChanges(slug, makerUserId, files);
    const sent = await ownGameOr404(games, slug, makerUserId);
    const removed = await applyDecision(
      id,
      { state: "live", decision: "accepted", pullId, seen: sent.changedAt },
      clock,
    );
    expect(removed).not.toContain(old.key);
    expect((await updates.list()).find(post => post.id === second!.id)?.pictureKey).toBe(old.key);
  });
});

it("counts eligible players, attentive time, wishlists and return days and masks small groups", async () => {
  await request(async () => {
    const db = database.prisma;
    // Drift starts with no plays. Orbit already has the social preview sessions.
    const { id: gameId, slug, makerUserId, pullId } = GAMES[3];
    expect(await numbers(slug, makerUserId, "7d", { clock })).toMatchObject({ state: "empty" });
    const ids = Array.from({ length: 13 }, (_, i) => "test-player-" + i);
    await db.user.createMany({ data: ids.map(id => ({ id, email: id + "@test.invalid", name: id })) });
    const now = clock.epochMs();
    const sessions = ids.flatMap((userId, i) =>
      [31, 30, 24, 1].map(days => {
        const id = (i + "-" + days).padStart(22, "0");
        const basis = i < 10 ? (i % 2 ? "member" : "free_game") : (["staff", "playtest", "own_game"] as const)[i - 10]!;
        return {
          userId,
          gameId,
          pullId,
          id,
          startedAt: new Date(now - days * 86400000),
          basis,
          passId: id,
          tokenHash: "a".repeat(64),
        } as const;
      }),
    );
    await db.playPass.createMany({
      data: sessions.map(({ id, userId, startedAt }) => ({
        id,
        userId,
        gameId,
        pullId,
        madeAt: startedAt,
        expiresAt: new Date(+startedAt + 60000),
      })),
    });
    await db.playSession.createMany({ data: sessions });
    await db.playBeat.createMany({
      data: sessions.flatMap(({ id, startedAt }) =>
        [30, 60, 120].map(s => ({
          sessionId: id,
          receivedAt: new Date(+startedAt + s * 1000),
          attentive: s !== 60,
        })),
      ),
    });
    await db.wishlist.createMany({
      data: ids.slice(0, 10).map(userId => ({ gameId, userId, addedAt: new Date(now - 1000) })),
    });
    for (const period of ["12m", "all"] as const)
      expect(await numbers(slug, makerUserId, period, { clock })).toMatchObject({
        peoplePlayed: 10,
        newPlayers: 10,
        cameBack: "Fewer than 10",
        newWishlists: 10,
        timePerPlayerMs: 300000,
        retention: { nextDay: 100, afterWeek: 100, afterMonth: 100 },
      });
    for (const period of ["7d", "28d"] as const)
      expect(await numbers(slug, makerUserId, period, { clock })).toMatchObject({
        peoplePlayed: 10,
        newPlayers: "Fewer than 10",
        cameBack: 10,
        timePerPlayerMs: period === "7d" ? 60_000 : 180_000,
      });
    // One line for each game of a list. The maker's own wish isn't counted, and under 10 says no number.
    await db.wishlist.create({ data: { gameId, userId: makerUserId, addedAt: new Date(now - 1000) } });
    expect((await weekOf([gameId], clock)).get(gameId)).toEqual({ played: 10, wished: 10 });
    await db.wishlist.delete({ where: { userId_gameId: { gameId, userId: ids[0]! } } });
    expect((await weekOf([gameId], clock)).get(gameId)).toEqual({ played: 10, wished: null });
    expect(await weekOf([], clock)).toEqual(new Map());
    expect(await makerPicture(makerUserId)).toContain("poster.jpg");
    expect(await makerPicture(ids[0]!)).toBeNull();
    for (const value of [true, false]) {
      await setShowsPlayerCount({ slug, makerUserId }, value);
      expect(await gamePage(slug, null, clock)).toMatchObject({ week: value ? 10 : null });
    }
  });
}, 30000);

it("leaves no undo receipt or cleanup task when removing media rolls back at commit", async () => {
  await request(async () => {
    const { makerUserId } = GAMES[0];
    const { slug } = await games.createGame(makerUserId, "Undo rollback");
    const owner = await ownGameOr404(games, slug, makerUserId);
    const pending: (() => Promise<void>)[] = [];
    const storage = {
      ...root,
      files: new MemoryFileStore(),
      runInBackground: (task: () => Promise<void>) => pending.push(task),
    };
    const pictures = picturesOf(storage.files, owner, clock);
    const clips = clipsOf(storage, owner, "wide", clock);
    const photo = await pictures.upload(upload(picture, "image/png"));
    const clip = await clips.upload(upload(video, "video/mp4"));
    await pending.pop()!();

    const db = database.prisma;
    await db.$executeRaw`CREATE TABLE "KeepMedia" (
      picture text REFERENCES "GamePicture"(key) DEFERRABLE INITIALLY DEFERRED,
      clip text REFERENCES "GameClip"(key) DEFERRABLE INITIALLY DEFERRED
    )`;
    try {
      await db.$executeRaw`INSERT INTO "KeepMedia" VALUES (${photo.key}, ${clip.key})`;
      await expect(pictures.remove(photo.key, storage)).rejects.toThrow();
      await expect(clips.remove(clip.key, true)).rejects.toThrow();
      expect((await pictures.list()).public[0]?.key).toBe(photo.key);
      expect((await clips.list())[0]?.key).toBe(clip.key);
      expect(await storage.files.list("undo/")).toEqual([]);
      expect(pending).toHaveLength(0);
    } finally {
      await db.$executeRaw`DROP TABLE "KeepMedia"`;
    }
  });
});

it("removes immediately, restores only the owner's original media, then expires unused receipts", async () => {
  await request(async () => {
    const { makerUserId } = GAMES[0];
    const { slug } = await games.createGame(makerUserId, "Undo media");
    const owner = await ownGameOr404(games, slug, makerUserId);
    const fresh = new TestClock("2027-03-01T12:00:00Z");
    const pending: (() => Promise<void>)[] = [];
    const storage = {
      ...root,
      files: new MemoryFileStore(),
      runInBackground: (task: () => Promise<void>) => pending.push(task),
    };
    const pictures = picturesOf(storage.files, owner, fresh);
    const original = await pictures.upload(upload(picture, "image/png"));
    const saved = await pictures.remove(original.key, storage);
    expect((await pictures.list()).public).toHaveLength(0);
    const another = await ownGameOr404(games, GAMES[0].slug, makerUserId);
    await expect(undoRemoval(storage, another, saved!.token, fresh)).rejects.toThrow();
    await undoRemoval(storage, owner, saved!.token, fresh);
    expect((await pictures.list()).public[0]?.key).toBe(original.key);
    await expect(undoRemoval(storage, owner, saved!.token, fresh)).rejects.toThrow();
    const clips = clipsOf(storage, owner, "wide", fresh);
    const clip = await clips.upload(upload(video, "video/mp4"));
    await pending.pop()!();
    const removed = await clips.remove(clip.key, true);
    expect(await clips.list()).toHaveLength(0);
    await undoRemoval(storage, owner, removed!.token, fresh);
    expect(await clips.list()).toMatchObject([{ key: clip.key, state: "added", position: 0 }]);
    const last = await pictures.remove(original.key, storage);
    fresh.advance(13000);
    await expect(undoRemoval(storage, owner, last!.token, fresh)).rejects.toThrow();
    for (const task of pending) await task();
    expect(await storage.files.head(original.key)).toBeNull();
    expect(await storage.files.head(clip.key)).not.toBeNull();
    expect(await storage.files.list("undo/")).toEqual([]);
  });
});

it("cleans a picture sent through the Studio before it is stored and counted, and refuses one cut inside its pixels", async () =>
  request(async () => {
    const { POST } = await import("../../../src/routes/api/make/[game]/pictures/+server.ts");
    const { makerUserId: userId } = GAMES[0],
      files = new MemoryFileStore();
    const { slug: game } = await games.createGame(userId, "Blue Moon");
    const url = new URL("https://ruken.test/api/make/" + game + "/pictures");
    const send = (body: Uint8Array<ArrayBuffer>) =>
      POST({
        url,
        params: { game },
        locals: { viewer: { userId }, root: { files } },
        request: new Request(url, {
          method: "POST",
          body,
          headers: { origin: url.origin, "content-length": String(body.length) },
        }),
      } as never);
    const short = await send(new Uint8Array(picture.subarray(0, -13)));
    expect(short.status).toBe(400);
    expect((await short.json()).problem).toContain("doesn't look like a picture");
    expect(files.keys()).toEqual([]);
    const answer = await send(pngFile({ width: 640, height: 768, before: [chunk("tEXt", PLACE)] }));
    expect(answer.status).toBe(200);
    const { key, bytes } = await answer.json();
    expect(bytes).toBe(picture.length);
    expect(new Uint8Array(await new Response((await files.get(key))!.body).arrayBuffer())).toEqual(
      new Uint8Array(picture),
    );
  }));

it("saves the browser's follower choice on POST and PATCH and rejects non-booleans", async () =>
  request(async () => {
    const { POST, PATCH } = await import("../../../src/routes/api/make/[game]/updates/+server.ts");
    const { makerUserId: userId } = GAMES[0];
    const { slug: game } = await games.createGame(userId, "Singing frogs");
    const url = new URL("https://ruken.test/api/make/" + game + "/updates");
    const save = (method: "POST" | "PATCH", tellFollowers: unknown, id?: string) =>
      (method === "POST" ? POST : PATCH)({
        request: new Request(url, {
          method,
          headers: { origin: url.origin },
          body: JSON.stringify({ title: "News", body: "Hello", tellFollowers, id }),
        }),
        url,
        params: { game },
        locals: { viewer: { userId } },
      } as never);
    expect((await save("POST", "true")).status).toBe(400);
    const post = await (await save("POST", true)).json();
    expect(post.tellFollowers).toBe(true);
    expect((await save("PATCH", null, post.id)).status).toBe(400);
    expect(await (await save("PATCH", undefined, post.id)).json()).toMatchObject({ tellFollowers: true });
    expect(await (await save("PATCH", false, post.id)).json()).toMatchObject({ tellFollowers: false });
  }));
