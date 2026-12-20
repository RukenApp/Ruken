import { expect, it } from "bun:test";
import { GAMES, seed } from "../../../scripts/seed-preview.ts";
import { ask, openThreadId, setState, threadForAsker, write } from "../../../src/features/gethelp/gethelp.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import type { PrismaClient } from "../../support/generated/prisma/client.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase } from "../accounts/database.ts";

it("serializes competing asks and reopens, hides moderated answers and gates every read and write", async () => {
  const database = await startTestDatabase();
  const db = database.prisma;
  const handle = databasePerRequest(() => db, () => {});
  const clock = new TestClock("2026-12-20T12:00Z");
  const viewer = { userId: "asker", ageBand: "under16" as const };
  const { slug, id: gameId, makerUserId } = GAMES[0];
  const key = () => crypto.randomUUID();
  try {
    await seed(db as unknown as PrismaClient);
    await db.user.create({ data: { id: viewer.userId, name: "Player", email: "asker@example.test" } });
    await db.makerPage.update({ where: { userId: makerUserId }, data: { name: "The studio" } });
    await db.game.update({ where: { id: gameId }, data: { ageRating: "age_3" } });
    await handle({ event: {} as never, resolve: async () => {
      const create = () => ask(viewer, key(), slug, "save", "My save", clock);
      const results = await Promise.all([create(), create()]);
      const id = (await openThreadId(viewer, slug))!;
      expect(results).toContainEqual({ result: { threadId: id, existing: false } });
      expect(results).toContainEqual({ result: { threadId: id, existing: true } });
      expect(await db.helpMessage.count({ where: { threadId: id } })).toBe(1);
      clock.advance({ hours: 48 });
      expect(await threadForAsker(viewer, id, clock)).toMatchObject({ waiting: true, maker: "The studio" });
      await db.makerPage.update({ where: { userId: makerUserId }, data: { listed: true, photoKey: "photos/studio.jpg" } });
      const setAge = (adultOn: string) => db.user.update({ where: { id: makerUserId }, data: { adultOn: new Date(adultOn) } });
      await setAge("2027-01-01");
      expect((await threadForAsker(viewer, id, clock))?.photo).toBeUndefined();
      await setAge("2000-01-01");
      expect((await threadForAsker(viewer, id, clock))?.photo).toBe("/media/photos/studio.jpg");
      await db.makerPage.update({ where: { userId: makerUserId }, data: { listed: false } });
      expect((await threadForAsker(viewer, id, clock))?.photo).toBeUndefined();
      const now = new Date(clock.epochMs());
      await db.helpMessage.create({ data: { threadId: id, userId: makerUserId, fromMaker: true, words: "secret",
        madeAt: now, hiddenAt: now, hiddenReason: "other" } });
      const thread = await threadForAsker(viewer, id, clock);
      expect(thread?.messages.at(-1)).toMatchObject({ hidden: true, words: null });
      expect(JSON.stringify(thread)).not.toContain("secret");
      expect(await setState(viewer, key(), id, "fixed", clock)).toEqual({ result: { fixed: true } });
      expect(await write(viewer, key(), id, "more", clock)).toBe(409);
      await create();
      const next = (await openThreadId(viewer, slug))!;
      expect(next).not.toBe(id);
      await setState(viewer, key(), next, "fixed", clock);
      const reopened = await Promise.all([id, next].map(target => setState(viewer, key(), target, "open", clock)));
      const winner = (await openThreadId(viewer, slug))!;
      expect(reopened).toContainEqual({ result: { fixed: false } });
      expect(reopened).toContainEqual({ result: { threadId: winner, existing: true } });
      // Four consecutive messages (including the question) leave just one slot for racing writes.
      const target = await db.helpMessage.count({ where: { threadId: winner, fromMaker: true } }) ? 4 : 3;
      for (let i = 0; i < target; i++) {
        clock.advance(1);
        expect(await write(viewer, key(), winner, "More", clock)).toHaveProperty("result.messageId");
      }
      clock.advance(1);
      const writes = await Promise.all([key(), key()].map(id => write(viewer, id, winner, "Last", clock)));
      expect(writes.filter(answer => typeof answer !== "number" && "result" in answer)).toHaveLength(1);
      expect(writes).toContainEqual({ limited: 3600 });
      expect(await db.commandReceipt.count({ where: { userId: viewer.userId, kind: "help-write" } })).toBe(target + 1);
      async function denied(player: typeof viewer) {
        expect(await threadForAsker(player, winner, clock)).toBeNull();
        expect(await write(player, key(), winner, "more", clock)).toBe(404);
        expect(await setState(player, key(), winner, "fixed", clock)).toBe(404);
      }
      await denied({ ...viewer, userId: makerUserId });
      await db.game.update({ where: { id: gameId }, data: { ageRating: "age_18", contentMarks: ["sex_or_nudity"] } });
      await denied(viewer);
      expect(await create()).toBe(404);
      await db.game.update({ where: { id: gameId }, data: { ageRating: "age_3", contentMarks: [], state: "taken_off" } });
      await denied(viewer);
      expect(await create()).toBe(404);
      return new Response();
    } });
  } finally { await database.stop(); }
}, 60_000);
