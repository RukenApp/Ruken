// How much one maker may keep, and what is taken away by itself, on a real database.
import { afterAll, beforeAll, expect, it, spyOn } from "bun:test";
import { GAMES, seed } from "../../../scripts/seed-preview.ts";
import {
  gameFilesOf,
  gameFilesRepository,
  MAX_MAKER_BYTES,
  tidyCopies,
} from "../../../src/features/gamefiles/gamefiles.ts";
import { createGames, gamesRepository, MAX_GAMES, ownGameOr404 } from "../../../src/features/games/games.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import type { PrismaClient } from "../../support/generated/prisma/client.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

let database: TestDatabase;
const maker = "seed-maker-pixel",
  DAY = 24 * 60 * 60_000,
  now = new TestClock("2026-12-31T12:00:00Z");
const request = async (work: () => Promise<void>) =>
  databasePerRequest(
    () => database.prisma,
    () => {},
  )({ event: {} as never, resolve: async () => (await work(), new Response()) });
beforeAll(async () => {
  database = await startTestDatabase();
  await seed(database.prisma as unknown as PrismaClient);
}, 60_000);
afterAll(async () => {
  await database?.stop();
});

it("takes away copies nobody can open, and keeps every one that was sent, is in use, is newest, or is still being written", () =>
  request(async () => {
    const db = database.prisma,
      files = new MemoryFileStore(),
      game = await db.game.findUniqueOrThrow({ where: { slug: GAMES[0].slug } });
    const at = (days: number) => new Date(now.epochMs() - days * DAY);
    const copy = async (id: string, days: number, row = true, editionId?: string) => {
      if (row)
        await db.gamePull.create({
          data: {
            id,
            gameId: game.id,
            fileCount: 1,
            totalBytes: 1n,
            connectHosts: [],
            pulledAt: at(days),
            ...(editionId && { editionId }),
          },
        });
      files.now = () => at(days).getTime();
      await files.put(`files/${game.publicId}/${id}/index.html`, new Uint8Array(1));
    };
    await copy("old", 40);
    await copy("old-in-use", 40);
    await copy("old-looked-at", 40);
    await copy("old-opened", 40);
    await copy("old-version", 40);
    await copy("week", 7);
    await copy("newest", 1);
    await copy("lost", 2, false);
    await copy("being-written", 0.1, false);
    const other = await db.game.findUniqueOrThrow({ where: { slug: GAMES[1].slug } });
    // The only copy of its version, however old.
    const edition = await db.gameEdition.create({
      data: {
        gameId: game.id,
        code: "x",
        name: "X",
        line: "Shorter",
        adults: false,
        createdAt: at(50),
        changedAt: at(50),
      },
    });
    await copy("edition-newest", 45, true, edition.id);
    await db.game.update({ where: { id: other.id }, data: { pendingPullId: "old-in-use" } });
    await db.gameReview.create({
      data: { gameId: game.id, pullId: "old-looked-at", staffUserId: maker, decision: "sent_back", decidedAt: at(39) },
    });
    await db.gameVersion.create({ data: { pullId: "old-version", gameId: game.id, number: 99, sentAt: at(40) } });
    await db.playPass.create({
      data: { id: "p".repeat(22), gameId: game.id, pullId: "old-opened", madeAt: at(0), expiresAt: at(-1) },
    });

    expect(await tidyCopies(files, now)).toBe(2);
    const left = files.keys().map(key => key.split("/")[2]);
    expect(left).not.toContain("old");
    expect(left).not.toContain("lost");
    expect(left).toHaveLength(8);
    expect(await tidyCopies(files, now)).toBe(0);
  }));

it("takes nothing away when the database knows no copy at all", async () => {
  const files = new MemoryFileStore();
  files.now = () => now.epochMs() - 9 * DAY;
  await files.put("files/testorbit2/a/index.html", new Uint8Array(1));
  await databasePerRequest(
    () => ({ $queryRaw: async () => [] }) as never,
    () => {},
  )({
    event: {} as never,
    resolve: async () => {
      expect(await tidyCopies(files, now)).toBe(0);
      return new Response();
    },
  });
  expect(files.keys()).toHaveLength(1);
});

it("counts what waits for a maker's other games when a new .zip starts, and stops a script", () =>
  request(async () => {
    const files = new MemoryFileStore(),
      game = await ownGameOr404(createGames(gamesRepository()), GAMES[0].slug, maker),
      others = (await gameFilesRepository().gamesOf(maker)).filter(id => id !== game.publicId);
    const { start } = gameFilesOf({ files } as never).uploads(game);
    // Half of all the room is taken, and the .zip of another game that has only begun takes the rest but 10 bytes once it is here.
    const waits = `uploads/${others[0]}/${now.epochMs()}-${"a".repeat(16)}/info`,
      begun = (landed?: object) =>
        files.put(
          waits,
          new TextEncoder().encode(JSON.stringify({ name: "b.zip", size: MAX_MAKER_BYTES / 2, landed })),
        );
    spyOn(files, "measure").mockImplementation(async folder => ({
      bytes: folder === `files/${game.publicId}/` ? MAX_MAKER_BYTES / 2 - 10 : 0,
      newest: null,
    }));
    await begun();
    await expect(start({ name: "a.zip", size: 11 })).rejects.toMatchObject({ status: 400, question: "files" });
    expect(files.keys()).toEqual([waits]);
    await start({ name: "a.zip", size: 10 });
    // Its own that waits is dropped for the next, so it doesn't count.
    await start({ name: "a.zip", size: 10 });
    await begun({ name: "b.zip", bytes: 1 });
    await start({ name: "a.zip", size: 11 });
    let last: unknown;
    for (let n = 0; n < 60 && !last; n++) await start({ name: "a.zip", size: 1 }).catch(error => (last = error));
    expect(last).toMatchObject({ status: 429 });
  }));

it("lets a maker have only so many games, and one that was thrown away makes room", () =>
  request(async () => {
    const db = database.prisma,
      userId = "seed-maker-pixel",
      games = createGames(gamesRepository()),
      has = await db.game.count({ where: { makerUserId: userId, state: { not: "thrown_away" } } });
    await db.game.createMany({
      data: Array.from({ length: MAX_GAMES - has }, (_, n) => ({
        name: "Many " + n,
        slug: "many-" + n,
        publicId:
          "many" +
          String(n)
            .padStart(6, "a")
            .replace(/\d/g, d => "abcdefghij"[Number(d)]!),
        makerUserId: userId,
      })),
    });
    await expect(games.createGame(userId, "One more")).rejects.toMatchObject({ status: 409 });
    await db.game.update({ where: { slug: "many-0" }, data: { state: "thrown_away" } });
    expect((await games.createGame(userId, "One more")).slug).toBe("one-more");
  }));
