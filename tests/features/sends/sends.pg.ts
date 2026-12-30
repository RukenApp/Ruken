import { setLimit } from "../../../src/features/people/people.ts";
import { afterAll, beforeAll, expect, it } from "bun:test";
import { GAMES, MAKERS, MEMBERS, seed } from "../../../scripts/seed-preview.ts";
import { undoCommand } from "../../../src/features/actions/actions.ts";
import { friendOf, friendsOf, removeFromYourTurn, sendGame, yourTurn } from "../../../src/features/sends/sends.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import type { PrismaClient } from "../../support/generated/prisma/client.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";
import { key } from "../actions/handlers.ts";
import { call, rules } from "./handlers.ts";

let database: TestDatabase;
const db = () => database.prisma;
const handle = databasePerRequest(db, () => {});
const inside = async (work: () => Promise<void>) =>
  handle({
    event: {} as never,
    resolve: async () => {
      await work();
      return new Response();
    },
  });
const [one, two, teen] = MEMBERS;
const [pixel, moss] = MAKERS;
const [orbit, garden, tide] = GAMES;
const game = garden.slug;
const clock = new TestClock("2026-12-19T12:00:00Z");
const adult = (userId: string) => ({ userId, ageBand: "adult" as const });

beforeAll(async () => {
  database = await startTestDatabase();
  await seed(db() as unknown as PrismaClient);
}, 60000);
afterAll(async () => {
  await database?.stop();
});

it("lists active mutual friends newest first, hides young faces and skips unlisted pages", () =>
  inside(async () => {
    await db().makerPage.update({ where: { userId: teen.id }, data: { photoKey: "young" } });
    await db().makerPage.update({ where: { userId: one.id }, data: { photoKey: "adult" } });
    await db().makerFollow.updateMany({
      where: { followerId: teen.id, makerId: two.id },
      data: { followedAt: new Date("2030-01-01") },
    });
    expect(await (await call("friends", 200)).json()).toEqual({
      friends: [
        { name: teen.name, handle: teen.handle, photoKey: null },
        { name: one.name, handle: one.handle, photoKey: "adult" },
      ],
    });
    expect(await friendOf(two.id, teen.handle)).toEqual({ userId: teen.id });
    expect(await friendOf(moss.id, pixel.handle)).toBeNull();
    expect(await friendsOf(moss.id)).toEqual([]);
    await db().makerPage.update({ where: { userId: one.id }, data: { listed: false } });
    await db().user.update({ where: { id: teen.id }, data: { status: "pending_deletion" } });
    try {
      expect(await friendsOf(two.id)).toEqual([]);
      for (const to of [[one.handle], [teen.handle]]) await call("send", 403, { body: { game, to } });
    } finally {
      await db().makerPage.update({ where: { userId: one.id }, data: { listed: true } });
      await db().user.update({ where: { id: teen.id }, data: { status: "active" } });
    }
  }));

it("refuses a stranger, self, unknown or one-way friend alike without saving a send or receipt", () =>
  inside(async () => {
    const before = await db().gameSend.count();
    for (const invalid of [pixel.handle, two.handle, "no-such-handle"])
      await call("send", 403, { body: { game, to: [one.handle, invalid] } });
    await call("send", 403, { userId: moss.id, body: { game, to: [pixel.handle] } });
    for (const slug of ["test-draft", "test-night", "no-such-game"])
      await call("send", 404, { ageBand: "under16", body: { game: slug, to: [one.handle] } });
    expect(await db().gameSend.count()).toBe(before);
    expect(await db().commandReceipt.count()).toBe(0);
  }));

it("sends to all, replays without quota, and undo keeps an earlier send to the same friend", () =>
  inside(async () => {
    const where = { fromId: two.id, gameId: garden.id };
    const to = [one.handle, teen.handle];
    const body = { game, to };
    expect(await (await call("send", 200, { body: { game, to: [one.handle] } })).json()).toEqual({ sent: 1 });
    const first = await db().gameSend.findFirstOrThrow({ where });
    const id = key();
    let reads = 0;
    const sendLimits = async () => {
      reads++;
      return rules();
    };
    for (let i = 0; i < 2; i++)
      expect(await (await call("send", 200, { id, body, sendLimits })).json()).toEqual({ sent: 2 });
    await call("send", 409, { id, body: { game, to: [teen.handle] } });
    expect(reads).toBe(1);
    const added = await db().gameSend.findFirstOrThrow({ where: { ...where, toId: teen.id } });
    const receipt = await db().commandReceipt.findFirstOrThrow({ where: { id } });
    expect(receipt.undo).toEqual({ type: "send", ids: [added.id] });
    expect(JSON.stringify(receipt)).not.toContain(teen.handle);
    expect(await undoCommand(adult(one.id), id)).toBe(404);
    for (let i = 0; i < 2; i++) expect(await undoCommand(adult(two.id), id)).toEqual({ result: { undone: true } });
    expect(await db().gameSend.findMany({ where })).toEqual([first]);
  }));

it("a sender can send an adult game to a younger friend without learning their age", () =>
  inside(async () => {
    const where = { fromId: two.id, toId: teen.id, gameId: "seed-game-night" };
    await db().gameSend.deleteMany({ where });
    const body = { game: "test-night", to: [teen.handle] };
    expect(await (await call("send", 200, { body })).json()).toEqual({ sent: 1 });
    expect(await db().gameSend.count({ where })).toBe(1);
    await call("remove", 404, { userId: teen.id, ageBand: "under16", body: { game: body.game } });
  }));

it("limits the entire batch before its effect and refuses seen and remove with retry-after", () =>
  inside(async () => {
    const sendLimits = async () => ({ rules: [{ name: "tiny", rule: { max: 1, windowMs: 60000 } }] });
    const id = key();
    await call("send", 429, { id, sendLimits, body: { game: orbit.slug, to: [one.handle, teen.handle] } });
    expect(await db().rateLimit.findUnique({ where: { key: "api:send:tiny:" + two.id } })).toMatchObject({ count: 2 });
    expect(await db().gameSend.count({ where: { gameId: orbit.id, toId: teen.id } })).toBe(0);
    expect(await db().commandReceipt.count({ where: { id } })).toBe(0);
    await db().rateLimit.create({
      data: { id: key(), key: "api:actions:" + moss.id, count: 300, lastRequest: BigInt(Date.now()) },
    });
    await call("seen", 429, { userId: moss.id });
    await call("remove", 429, { userId: moss.id, body: { game } });
  }));

it("remove keeps the sends, undo restores the earlier cutoff, and another sender brings it back", () =>
  inside(async () => {
    const userId = one.id;
    const id = key();
    await db().$transaction(tx =>
      setLimit(tx, { userId, otherId: pixel.id, kind: "mute", on: false, now: new Date(clock.epochMs()) }),
    );
    const body = { game: tide.slug };
    const where = { gameId: tide.id, toId: userId };
    const sends = await db().gameSend.findMany({ where, orderBy: { id: "asc" } });
    const incoming = async () => (await yourTurn(userId, clock)).find(row => row.gameId === tide.id);
    expect((await incoming())?.senders).toHaveLength(2);
    await call("remove", 404, { userId: two.id, body });
    await call("remove", 200, { userId, id, body });
    await call("remove", 200, { userId, id, body });
    expect(await incoming()).toBeUndefined();
    expect(await db().gameSend.findMany({ where, orderBy: { id: "asc" } })).toEqual(sends);
    await undoCommand(adult(userId), id);
    expect((await incoming())?.senders).toHaveLength(2);
    const orbitTurn = async () => (await yourTurn(userId, clock)).find(row => row.gameId === orbit.id);
    expect(await orbitTurn()).toBeUndefined();
    await sendGame(adult(pixel.id), key(), { game: orbit.slug, to: [one.handle] }, rules, clock);
    expect((await orbitTurn())?.senders.map(person => person.handle)).toEqual([pixel.handle]);
    const again = key();
    clock.advance(1000);
    await removeFromYourTurn(adult(userId), again, orbit.slug, clock);
    expect(await orbitTurn()).toBeUndefined();
    await undoCommand(adult(userId), again, clock);
    expect((await orbitTurn())?.senders.map(person => person.handle)).toEqual([pixel.handle]);
  }));

it("seen takes no key or body, stamps only null rows for the viewer and creates no receipt", () =>
  inside(async () => {
    const userId = one.id;
    const where = { toId: userId };
    const count = await db().commandReceipt.count();
    const timestamps = () => db().gameSend.findMany({ where, select: { seenAt: true }, orderBy: { id: "asc" } });
    await call("seen", 200, { userId });
    const seen = await timestamps();
    expect(seen.every(row => row.seenAt !== null)).toBe(true);
    await call("seen", 200, { userId });
    expect(await timestamps()).toEqual(seen);
    expect(await db().gameSend.count({ where: { toId: teen.id, seenAt: null } })).toBeGreaterThan(0);
    expect(await db().commandReceipt.count()).toBe(count);
  }));

it("shows only the newest 200 and charges simultaneous 50-friend commands as two whole batches", () =>
  inside(async () => {
    const people = Array.from({ length: 201 }, (_, i) => "friend-" + i);
    await db().user.createMany({ data: people.map(id => ({ id, name: id, email: id + "@example.test" })) });
    await db().makerPage.createMany({ data: people.map(userId => ({ userId, handle: userId, name: userId })) });
    await db().makerFollow.createMany({
      data: people.flatMap((person, i) => [
        { makerId: person, followerId: moss.id, followedAt: new Date(0) },
        { makerId: moss.id, followerId: person, followedAt: new Date(i + 1) },
      ]),
    });
    const friends = await friendsOf(moss.id, clock);
    expect(friends.map(friend => friend.handle)).toEqual(people.slice(1).reverse());
    const limits = async () => ({ rules: [{ name: "race", rule: { max: 60, windowMs: 3600000 } }] });
    const batch = (to: string[]) => sendGame(adult(moss.id), key(), { game, to }, limits, clock);
    const results = await Promise.all([batch(people.slice(1, 51)), batch(people.slice(51, 101))]);
    expect(results).toContainEqual({ result: { sent: 50 } });
    expect(results).toContainEqual({ limited: 3600 });
    expect(await db().gameSend.count({ where: { fromId: moss.id } })).toBe(50);
    expect(await db().commandReceipt.count({ where: { userId: moss.id } })).toBe(1);
  }));

it("checks talk visibility, refuses the whole list, replays and shares the game send limit", () =>
  inside(async () => {
    const body = { to: [one.handle] },
      id = key();
    const now = new Date();
    const { id: talk } = await db().talk.create({
      data: {
        gameId: orbit.id,
        userId: two.id,
        title: "Shortcut",
        madeAt: now,
        changedAt: now,
        hiddenAt: now,
        hiddenReason: "other",
      },
    });
    await call("talkSend", 404, { talk: "missing", body });
    await call("talkSend", 404, { talk, body });
    await db().talk.update({
      where: { id: talk },
      data: { hiddenAt: null, hiddenReason: null, gameId: "seed-game-night" },
    });
    await call("talkSend", 404, { talk, ageBand: "under16", body });
    const receipts = await db().commandReceipt.count();
    for (const invalid of [two.handle, pixel.handle, "unknown-pal"])
      await call("talkSend", 403, { talk, body: { to: [one.handle, invalid] } });
    expect(await db().talkSend.count({ where: { talkId: talk } })).toBe(0);
    expect(await db().commandReceipt.count()).toBe(receipts);
    const sendLimits = async () => ({ rules: [{ name: "shared", rule: { max: 1, windowMs: 3600000 } }] });
    for (let i = 0; i < 2; i++)
      expect(await (await call("talkSend", 200, { talk, id, body, sendLimits })).json()).toEqual({ sent: 1 });
    await call("talkSend", 409, { talk, id, body: { to: [teen.handle] } });
    await call("talkSend", 409, { id, body });
    await call("talkSend", 429, { talk, body, sendLimits });
    await call("send", 429, { body: { game, ...body }, sendLimits });
    expect(await db().talkSend.count({ where: { talkId: talk } })).toBe(1);
  }));
