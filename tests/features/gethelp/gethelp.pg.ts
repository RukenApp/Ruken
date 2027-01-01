import { answer, forGame, forMaker, studioInboxCount, threadForMaker } from "../../../src/features/gethelp/gethelp.ts";
import { markSeen } from "../../../src/features/inbox/inbox.ts";
import { expect, it } from "bun:test";
import { GAMES, seed } from "../../../scripts/seed-preview.ts";
import { ask, helpShut, openThreadId, setState, threadForAsker, write } from "../../../src/features/gethelp/gethelp.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import type { PrismaClient } from "../../support/generated/prisma/client.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase } from "../accounts/database.ts";

it("serializes competing asks and reopens, hides moderated answers and gates every read and write", async () => {
  const database = await startTestDatabase();
  const db = database.prisma;
  const handle = databasePerRequest(
    () => db,
    () => {},
  );
  const clock = new TestClock("2026-12-20T12:00Z");
  const viewer = { userId: "asker", ageBand: "under16" as const };
  const { slug, id: gameId, makerUserId } = GAMES[0];
  const key = () => crypto.randomUUID();
  try {
    await seed(db as unknown as PrismaClient);
    await db.user.create({ data: { id: viewer.userId, name: "Player", email: "asker@example.test" } });
    await db.makerPage.update({ where: { userId: makerUserId }, data: { name: "The studio" } });
    await db.game.update({ where: { id: gameId }, data: { ageRating: "age_3" } });
    await handle({
      event: {} as never,
      resolve: async () => {
        const create = () => ask(viewer, key(), slug, "save", "My save", clock);
        const results = await Promise.all([create(), create()]);
        const id = (await openThreadId(viewer, slug))!;
        expect(results).toContainEqual({ result: { threadId: id, existing: false } });
        expect(results).toContainEqual({ result: { threadId: id, existing: true } });
        expect(await db.helpMessage.count({ where: { threadId: id } })).toBe(1);
        clock.advance({ hours: 48 });
        expect(await threadForAsker(viewer, id, clock)).toMatchObject({ waiting: true, maker: "The studio" });
        await db.makerPage.update({
          where: { userId: makerUserId },
          data: { listed: true, photoKey: "photos/studio.jpg" },
        });
        const setAge = (adultOn: string) =>
          db.user.update({ where: { id: makerUserId }, data: { adultOn: new Date(adultOn) } });
        await setAge("2027-01-01");
        expect((await threadForAsker(viewer, id, clock))?.photo).toBeUndefined();
        await setAge("2000-01-01");
        expect((await threadForAsker(viewer, id, clock))?.photo).toBe("/media/photos/studio.jpg");
        await db.makerPage.update({ where: { userId: makerUserId }, data: { listed: false } });
        expect((await threadForAsker(viewer, id, clock))?.photo).toBeUndefined();
        const now = new Date(clock.epochMs());
        await db.helpMessage.create({
          data: {
            threadId: id,
            userId: makerUserId,
            fromMaker: true,
            words: "secret",
            madeAt: now,
            hiddenAt: now,
            hiddenReason: "other",
          },
        });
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
        const target = (await db.helpMessage.count({ where: { threadId: winner, fromMaker: true } })) ? 4 : 3;
        for (let i = 0; i < target; i++) {
          clock.advance(1);
          expect(await write(viewer, key(), winner, "More", clock)).toHaveProperty("result.messageId");
        }
        clock.advance(1);
        const writes = await Promise.all([key(), key()].map(id => write(viewer, id, winner, "Last", clock)));
        expect(writes.filter(answer => typeof answer !== "number" && "result" in answer)).toHaveLength(1);
        expect(writes).toContainEqual({ limited: 3600 });
        expect(await db.commandReceipt.count({ where: { userId: viewer.userId, kind: "help-write" } })).toBe(
          target + 1,
        );
        async function denied(player: typeof viewer) {
          expect(await threadForAsker(player, winner, clock)).toBeNull();
          expect(await write(player, key(), winner, "more", clock)).toBe(404);
          expect(await setState(player, key(), winner, "fixed", clock)).toBe(404);
        }
        await denied({ ...viewer, userId: makerUserId });
        await db.game.update({ where: { id: gameId }, data: { ageRating: "age_18", contentMarks: ["sex_or_nudity"] } });
        await denied(viewer);
        expect(await create()).toBe(404);
        await db.game.update({
          where: { id: gameId },
          data: { ageRating: "age_3", contentMarks: [], state: "taken_off" },
        });
        await denied(viewer);
        expect(await create()).toBe(404);
        return new Response();
      },
    });
  } finally {
    await database.stop();
  }
}, 60_000);

it("scopes maker reads and receipts and counts needs independently of Studio news", async () => {
  const database = await startTestDatabase();
  const db = database.prisma,
    clock = new TestClock("2026-12-20T12:00Z");
  const handle = databasePerRequest(
    () => db,
    () => {},
  );
  const { makerUserId: owner, slug, id: gameId } = GAMES[0];
  const player = { userId: "private-asker", ageBand: "adult" as const };
  const maker = { ...player, userId: owner };
  const key = () => crypto.randomUUID();
  try {
    await seed(db as unknown as PrismaClient);
    await db.helpThread.deleteMany({ where: { game: { makerUserId: owner } } });
    await db.user.create({
      data: {
        id: player.userId,
        name: "Private",
        email: "ava@example.test",
        makerPage: { create: { name: "Ava", listed: true, handle: "ava" } },
      },
    });
    await handle({
      event: {} as never,
      resolve: async () => {
        await ask(player, key(), slug, "save", "Lost it", clock);
        const id = (await openThreadId(player, slug))!;
        expect((await forMaker(owner, { clock, show: "needs" })).rows).toMatchObject([
          { id, player: "Ava", photo: null, quote: "Lost it" },
        ]);
        // Their photo comes with their name once they have one, and only a grown-up's does.
        const face = async (adultOn: string) => {
          await db.user.update({
            where: { id: player.userId },
            data: { adultOn: new Date(adultOn), makerPage: { update: { photoKey: "photos/00000000000000c1.png" } } },
          });
          return (await forMaker(owner, { clock, show: "needs" })).rows[0]!.photo;
        };
        expect(await face("2099-01-01")).toBeNull();
        expect(await face("2000-01-01")).toBe("/media/photos/00000000000000c1.png");
        expect(await studioInboxCount(owner, clock)).toBe(1);
        expect(await threadForMaker(player.userId, id)).toBeNull();
        expect(await threadForMaker(owner, id, { gameId: "wrong" })).toBeNull();
        expect(await forGame(player.userId, gameId)).toBeNull();
        expect(await answer(player.userId, key(), id, "Hello", { clock })).toBe(404);
        expect(await answer(owner, key(), id, "Hello", { clock, gameId: "wrong" })).toBe(404);
        const read = await threadForMaker(owner, id);
        expect(read).toMatchObject({ player: "Ava", needsAnswer: true });
        expect(JSON.stringify([read, await forGame(owner, gameId)])).not.toMatch(
          /userId|private-asker|email|phone|ageBand|reported/i,
        );
        await markSeen(maker, new Date(clock.epochMs()), clock, true);
        expect(await studioInboxCount(owner, clock)).toBe(1);
        clock.advance({ hours: 1 });
        const receipt = key(),
          send = () => answer(owner, receipt, id, "Try again", { clock, gameId });
        const result = await send();
        expect(await send()).toEqual(result);
        const messages = await db.helpMessage.findMany({ where: { threadId: id, fromMaker: true } });
        expect(messages).toHaveLength(1);
        const messageId = messages[0]!.id;
        const saved = await db.commandReceipt.findFirstOrThrow({ where: { id: receipt } });
        expect(saved.kind).toBe("help-answer");
        expect(saved.result).toEqual({ messageId });
        expect(result).toEqual({ result: { messageId } });
        expect(await studioInboxCount(owner, clock)).toBe(0);
        await setState(player, key(), id, "fixed", clock);
        expect(await answer(owner, key(), id, "Hello", { clock })).toBe(409);
        expect((await forMaker(owner, { clock, show: "news" })).rows).toMatchObject([{ id, quote: null }]);
        expect(await studioInboxCount(owner, clock)).toBe(1);
        const at = new Date(clock.epochMs());
        await markSeen(maker, at, clock, true);
        await markSeen(maker, new Date(0), clock, true);
        expect(await db.inboxState.findUnique({ where: { userId: owner } })).toMatchObject({
          seenAt: new Date(0),
          studioSeenAt: at,
        });
        expect(await studioInboxCount(owner, clock)).toBe(0);
        clock.advance({ hours: 31 * 24 });
        expect((await forMaker(owner, { clock })).rows).toEqual([]);
        await setState(player, key(), id, "open", clock);
        await write(player, key(), id, "Still lost", clock);
        expect(await studioInboxCount(owner, clock)).toBe(1);
        await db.user.update({ where: { id: player.userId }, data: { status: "pending_deletion" } });
        expect(await studioInboxCount(owner, clock)).toBe(0);
        expect((await forMaker(owner, { clock })).rows).toEqual([]);
        expect(await forGame(owner, gameId)).toEqual([]);
        expect(await threadForMaker(owner, id)).toBeNull();
        expect(await answer(owner, key(), id, "Hello", { clock })).toBe(404);
        return new Response();
      },
    });
  } finally {
    await database.stop();
  }
}, 60_000);

it("carries no question when the player, the maker or an Owner of the studio lives in Japan, and keeps what was said before", async () => {
  const database = await startTestDatabase();
  const db = database.prisma,
    clock = new TestClock("2026-12-29T12:00Z");
  const handle = databasePerRequest(
    () => db,
    () => {},
  );
  const { makerUserId: maker, slug, id: gameId } = GAMES[0];
  const player = { userId: "japan-asker", ageBand: "adult" as const };
  const key = () => crypto.randomUUID();
  const lives = (id: string, countryCode: string | null) => db.user.update({ where: { id }, data: { countryCode } });
  try {
    await seed(db as unknown as PrismaClient);
    await db.helpThread.deleteMany({ where: { gameId } });
    await db.user.create({
      data: { id: player.userId, name: "Player", email: "asker@example.test", countryCode: "US" },
    });
    await db.user.create({ data: { id: "teammate", name: "Teammate", email: "team@example.test", countryCode: "JP" } });
    await handle({
      event: {} as never,
      resolve: async () => {
        expect(await helpShut(null, slug)).toBe(false);
        expect(await helpShut(player, slug)).toBe(false);
        await ask(player, key(), slug, "save", "Lost it", clock);
        const id = (await openThreadId(player, slug))!;
        expect(await threadForAsker(player, id, clock)).not.toHaveProperty("shut");
        const shut = async () => {
          clock.advance({ hours: 1 });
          expect(await helpShut(player, slug)).toBe(true);
          expect(await ask(player, key(), slug, "save", "Again", clock)).toBe(403);
          expect(await write(player, key(), id, "More", clock)).toBe(403);
          expect(await answer(maker, key(), id, "Hello", { clock })).toBe(403);
          // It stays readable, says that nobody can write in it, and needs nothing from the maker.
          expect(await threadForAsker(player, id, clock)).toMatchObject({
            shut: true,
            waiting: false,
            messages: [{ words: "Lost it" }],
          });
          expect(await threadForMaker(maker, id)).toMatchObject({
            shut: true,
            needsAnswer: false,
            messages: [{ words: "Lost it" }],
          });
          expect(await forGame(maker, gameId)).toMatchObject([{ id, needsAnswer: false }]);
          expect([
            (await forMaker(maker, { clock, show: "needs" })).rows,
            await studioInboxCount(maker, clock),
          ]).toEqual([[], 0]);
        };
        await lives(player.userId, "JP");
        await shut();
        expect(await helpShut(null, slug)).toBe(false);
        await lives(player.userId, "US");
        await lives(maker, "JP");
        await shut();
        expect(await helpShut(null, slug)).toBe(true);
        // As a studio, only its Owners count: its own row keeps where its founder lived when it began.
        // A teammate who can't read questions changes nothing. An Owner does.
        await db.studio.create({ data: { userId: maker, startedAt: new Date(clock.epochMs()) } });
        const member = await db.studioMember.create({
          data: { studioId: maker, userId: "teammate", role: "numbers", joinedAt: new Date(clock.epochMs()) },
        });
        expect(await helpShut(player, slug)).toBe(false);
        await db.studioMember.update({
          where: { studioId_userId: { studioId: member.studioId, userId: member.userId } },
          data: { role: "owner" },
        });
        await shut();
        await lives("teammate", "US");
        expect(await write(player, key(), id, "More", clock)).toHaveProperty("result.messageId");
        expect(await answer(maker, key(), id, "Hello", { clock })).toHaveProperty("result.messageId");
        return new Response();
      },
    });
  } finally {
    await database.stop();
  }
}, 60_000);
