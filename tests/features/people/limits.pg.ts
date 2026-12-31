import { afterAll, beforeAll, expect, it, spyOn } from "bun:test";
import { GAMES, seed } from "../../../scripts/seed-preview.ts";
import { actionRepository, undoCommand } from "../../../src/features/actions/actions.ts";
import { apartOf, apartSql, notApart, relationTo, setLimit } from "../../../src/features/people/people.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { Prisma } from "../../../src/lib/server/generated/prisma/client.ts";
import type { PrismaClient } from "../../support/generated/prisma/client.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";
import { call } from "./routes.ts";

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
const now = new Date("2026-12-20T12:00:00Z");
const viewer = { userId: "viewer", ageBand: "adult" } as const;
const ids = ["viewer", "target", "third", "tabs", "quota", "large", "ruken-custodian"];

/** A restriction from when there were any. */
const restricted = (userId: string, otherId: string) =>
  db().personLimit.create({ data: { userId, otherId, kind: "restrict", madeAt: now } });

beforeAll(async () => {
  database = await startTestDatabase();
  await seed(db() as unknown as PrismaClient);
  await db().user.createMany({
    skipDuplicates: true,
    data: ids.map(id => ({ id, name: id, email: id + "@example.test" })),
  });
  await db().makerPage.createMany({
    skipDuplicates: true,
    data: ids.map(id => ({ userId: id, handle: id, name: id })),
  });
}, 60000);
afterAll(async () => {
  await database?.stop();
});

it("ends the open ask for shares that names someone the maker blocks, and only with a block that was saved", () =>
  inside(async () => {
    const askedAt = new Date(),
      of = (userId: string) => ({ userId, percent: 50 });
    const { id } = await db().shareAsk.create({
      data: {
        studioUserId: "tabs",
        askedAt,
        parts: { create: [{ ...of("tabs"), answer: "yes", answeredAt: askedAt }, of("large")] },
      },
    });
    const state = async () => (await db().shareAsk.findUnique({ where: { id } }))?.state;
    await call(200, { user: "tabs", handle: "large" });
    await call(200, { user: "tabs", handle: "large", kind: "block", body: '{"on":false}' });
    await call(404, { user: "tabs", handle: "missing", kind: "block" });
    await call(200, { user: "tabs", handle: "third", kind: "block" });
    expect(await state()).toBe("open");
    await call(200, { user: "tabs", handle: "large", kind: "block" });
    expect(await state()).toBe("taken_back");
    // The block is saved and says so, also when nothing could be done about the ask.
    const report = spyOn(console, "error").mockImplementation(() => {});
    await db().$executeRaw`ALTER TABLE "ShareAsk" RENAME TO "ShareAskAway"`;
    try {
      await call(200, { user: "tabs", handle: "target", kind: "block" });
      expect(report.mock.calls.map(([what]) => what as string)).toEqual(["shares:block"]);
    } finally {
      await db().$executeRaw`ALTER TABLE "ShareAskAway" RENAME TO "ShareAsk"`;
      report.mockRestore();
    }
    expect(await db().personLimit.count({ where: { userId: "tabs", otherId: "target", kind: "block" } })).toBe(1);
    for (const handle of ["large", "third", "target"])
      await call(200, { user: "tabs", handle, kind: "block", body: '{"on":false}' });
    await call(200, { user: "tabs", handle: "large", body: '{"on":false}' });
  }));

it("replays the saved answer, hides missing and ineligible targets and lets a down page be removed", () =>
  inside(async () => {
    for (const handle of ["missing", "viewer", "ruken-custodian"]) await call(404, { handle });
    const id = crypto.randomUUID();
    const body = '{"on":true}'.padEnd(8192);
    expect(await (await call(200, { id, body })).json()).toEqual({ on: true });
    await call(409, { id, kind: "block" });
    // Nobody new is restricted. Someone restricted before can still be let go.
    await call(400, { kind: "restrict" });
    await call(409, { id, handle: "third" });
    const where = { userId: "target" };
    const photoKey = "photos/aaaaaaaaaaaaaaaa.jpg";
    await db().makerPage.update({ where, data: { photoKey } });
    const list = async () => (await call(200, { query: "kind=mute" })).json();
    const row = { handle: "target", name: "target", photo: null };
    expect(await list()).toEqual({ people: [row], next: null, restricts: false });
    await db().user.update({ where: { id: "target" }, data: { adultOn: new Date("2000-01-01") } });
    expect(await list()).toEqual({ people: [{ ...row, photo: "/media/" + photoKey }], next: null, restricts: false });
    await db().makerPage.update({ where, data: { listed: false } });
    expect(await (await call(200, { id })).json()).toEqual({ on: true });
    await call(409, { id, body: '{"on":false}' });
    await call(404);
    expect(await (await call(200, { query: "kind=mute", from: null })).json()).toEqual({
      people: [{ handle: "target", name: "target", photo: null }],
      next: null,
      restricts: false,
    });
    expect(await (await call(200, { body: '{"on":false}' })).json()).toEqual({ on: false });
    await db().makerPage.update({ where, data: { listed: true } });
    await call(200);
    await db().user.update({ where: { id: "target" }, data: { status: "pending_deletion" } });
    expect(await list()).toEqual({ people: [row], next: null, restricts: false });
    expect(await (await call(200, { body: '{"on":false}' })).json()).toEqual({ on: false });
    expect(await list()).toEqual({ people: [], next: null, restricts: false });
    await call(404, { body: '{"on":false}' });
    await call(404);
    await db().user.update({ where: { id: "target" }, data: { status: "active" } });
    for (const query of ["", "kind=other", "kind=mute&cursor=", "kind=mute&cursor=bad"]) await call(400, { query });
  }));

it("answers a page that is down as a missing one when there is nothing to take back", () =>
  inside(async () => {
    const where = { userId: "tabs" },
      body = '{"on":false}';
    for (const kind of ["mute", "restrict", "block"]) {
      expect(await (await call(200, { handle: "tabs", kind, body })).json()).toEqual({ on: false });
      await db().makerPage.update({ where, data: { listed: false } });
      const [down, missing] = [
        await call(404, { handle: "tabs", kind, body }),
        await call(404, { handle: "missing", kind, body }),
      ];
      expect([await down.text(), [...down.headers]]).toEqual([await missing.text(), [...missing.headers]]);
      await db().makerPage.update({ where, data: { listed: true } });
    }
  }));

it("removes held limits even after a reverse block and treats absent rows like missing targets", () =>
  inside(async () => {
    const handle = "third";
    const body = '{"on":false}';
    await call(200, { handle });
    await restricted("viewer", handle);
    await call(200, { user: handle, handle: "viewer", kind: "block" });
    for (const kind of ["mute", "restrict"]) {
      expect(await (await call(200, { handle, kind, body })).json()).toEqual({ on: false });
      await call(404, { handle, kind, body });
      await call(404, { handle: "missing", kind, body });
      await call(404, { handle: "viewer", kind, body });
    }
    expect(await relationTo("viewer", handle)).toEqual({
      blocked: false,
      blockedMe: true,
      muted: false,
      restricted: false,
    });
    await call(200, { user: handle, handle: "viewer", kind: "block", body });
  }));

it("rejects cursor years outside the supported ISO range", () =>
  inside(async () => {
    for (const date of ["0000-01-01T00:00:00.000Z", "-005000-01-01T00:00:00.000Z"]) {
      const cursor = btoa(date + "/target")
        .replaceAll("+", "-")
        .replaceAll("/", "_")
        .replace(/=+$/, "");
      await call(400, { query: "kind=mute&cursor=" + cursor });
    }
  }));

it("charges actions, hour and day in order and bounds list reads", () =>
  inside(async () => {
    const user = "quota";
    for (const [key, count] of [
      ["api:actions:quota", 300],
      ["api:people:limit:hour:quota", 60],
      ["api:people:limit:day:quota", 200],
      ["api:people:list:quota", 120],
    ] as const) {
      await db().rateLimit.create({ data: { key, count, lastRequest: BigInt(Date.now()) } });
      await call(429, { user, query: count === 120 ? "kind=mute" : undefined });
      if (key === "api:actions:quota") {
        expect(
          await db().rateLimit.count({
            where: { key: { in: ["api:people:limit:hour:quota", "api:people:limit:day:quota"] } },
          }),
        ).toBe(0);
      }
      await db().rateLimit.deleteMany({ where: { key: { endsWith: ":quota" } } });
    }
    expect(await db().commandReceipt.count({ where: { userId: user } })).toBe(0);
  }));

it("rolls back the whole block, then commits both directions of deletes and never restores them on undo", () =>
  inside(async () => {
    const userId = "viewer",
      otherId = "target";
    const pair = [
      { fromId: userId, toId: otherId },
      { fromId: otherId, toId: userId },
    ];
    const gameId = GAMES[0]!.id;
    const talk = await db().talk.create({ data: { gameId, userId, title: "A question", madeAt: now, changedAt: now } });
    await db().makerFollow.createMany({
      data: pair.map(({ fromId, toId }) => ({
        followerId: fromId,
        makerId: toId,
        followedAt: now,
      })),
    });
    await db().gameSend.createMany({ data: pair.map(row => ({ ...row, gameId, sentAt: now })) });
    await db().talkSend.createMany({ data: pair.map(row => ({ ...row, talkId: talk.id, sentAt: now })) });
    await call(200);
    await restricted(userId, otherId);
    const counts = () =>
      Promise.all([
        db().makerFollow.count({ where: { followerId: { in: [userId, otherId] } } }),
        db().gameSend.count({ where: { OR: pair } }),
        db().talkSend.count({ where: { OR: pair } }),
      ]);
    await expect(
      db().$transaction(async tx => {
        await setLimit(tx, { userId, otherId, kind: "block", on: true, now });
        throw new Error("rollback");
      }),
    ).rejects.toThrow("rollback");
    expect(await counts()).toEqual([2, 2, 2]);
    expect(await relationTo(userId, otherId)).toMatchObject({ muted: true, restricted: true, blocked: false });
    const id = crypto.randomUUID();
    await call(200, { id, kind: "block" });
    expect(await counts()).toEqual([0, 0, 0]);
    expect(await relationTo(userId, otherId)).toEqual({
      muted: false,
      restricted: false,
      blocked: true,
      blockedMe: false,
    });
    expect((await relationTo(otherId, userId)).blockedMe).toBe(true);
    await call(404, { user: otherId, handle: userId });
    expect((await apartOf(userId)).apart.has(otherId)).toBe(true);
    expect((await apartOf(otherId)).apart.has(userId)).toBe(true);
    for (const [a, b] of [
      [userId, otherId],
      [otherId, userId],
    ] as const) {
      expect(await db().user.count({ where: { id: b, ...notApart(a) } })).toBe(0);
      const filter = apartSql(a, Prisma.sql`u.id`);
      expect(await db().$queryRaw(Prisma.sql`SELECT u.id FROM "User" u WHERE u.id = ${b} AND ${filter}`)).toEqual([]);
    }
    expect(await undoCommand(viewer, id)).toEqual({ result: { undone: true } });
    expect((await apartOf(userId)).apart.size).toBe(0);
    expect(await counts()).toEqual([0, 0, 0]);
  }));

it(
  "admits only one last slot and pages equal timestamps without duplicates",
  () =>
    inside(async () => {
      const rows = Array.from({ length: 999 }, (_, i) => "child-" + String(i));
      await db().user.createMany({ data: rows.map(id => ({ id, name: id, email: id + "@example.test" })) });
      await db().makerPage.createMany({ data: rows.map(id => ({ userId: id, handle: id, name: id })) });
      await db().personLimit.createMany({
        data: rows.map(otherId => ({
          userId: "tabs",
          otherId,
          kind: "mute" as const,
          madeAt: now,
        })),
      });
      const player = { ...viewer, userId: "tabs" };
      const save = (otherId: string) =>
        actionRepository().save(player, crypto.randomUUID(), {
          kind: "person-limit",
          otherId,
          limit: "mute",
          on: true,
        });
      const answers = await Promise.all([save("target"), save("third")]);
      expect(answers).toContain(409);
      expect(answers).toContainEqual({ result: { on: true } });
      expect(await db().personLimit.count({ where: { userId: "tabs", kind: "mute" } })).toBe(1000);
      await call(409, { user: "tabs", handle: "viewer" });
      const page = async (suffix: string) =>
        (await call(200, { user: "tabs", query: "kind=mute" + suffix })).json() as Promise<{
          people: { handle: string; photo: string | null }[];
          next: string;
        }>;
      const first = await page("");
      const second = await page("&cursor=" + first.next);
      expect(new Set([...first.people, ...second.people].map(row => row.handle)).size).toBe(40);
      expect(first.people.slice(1).every(row => row.photo === null)).toBe(true);
    }),
  30000,
);

it(
  "bounds each set independently and reads restrictions in the incoming direction",
  () =>
    inside(async () => {
      await db().$executeRaw`INSERT INTO "User" (id, name, email, "updatedAt")
    SELECT 'bulk-' || i, 'Bulk', 'bulk-' || i || '@example.test', NOW() FROM generate_series(1,5001) i`;
      await db().$executeRaw`INSERT INTO "PersonLimit" ("userId", "otherId", kind, "madeAt")
    SELECT id, 'large', 'restrict'::"PersonLimitKind", NOW() FROM "User" WHERE id LIKE 'bulk-%'
    UNION ALL SELECT id, 'large', 'block', NOW() FROM "User" WHERE id LIKE 'bulk-%'
    UNION ALL SELECT 'large', id, 'mute', NOW() FROM "User" WHERE id LIKE 'bulk-%'`;
      const sets = await apartOf("large");
      expect([sets.apart.size, sets.muted.size, sets.restrictedBy.size]).toEqual([5000, 5000, 5000]);
      expect((await apartOf("bulk-1")).restrictedBy.size).toBe(0);
    }),
  30000,
);

it("continues past a removed cursor row and ends on the older page", () =>
  inside(async () => {
    const user = "cursor-viewer";
    const ids = Array.from({ length: 21 }, (_, i) => "cursor-" + String(i).padStart(2, "0"));
    await db().user.createMany({ data: [user, ...ids].map(id => ({ id, name: id, email: id + "@example.test" })) });
    await db().makerPage.createMany({ data: ids.map(id => ({ userId: id, handle: id, name: id })) });
    await db().personLimit.createMany({
      data: ids.map(otherId => ({
        userId: user,
        otherId,
        kind: "restrict" as const,
        madeAt: otherId === ids[0] ? new Date(0) : now,
      })),
    });
    const query = "kind=restrict";
    const first = (await (await call(200, { user, query, from: null })).json()) as {
      next: string;
      people: { handle: string }[];
    };
    expect(first.people.map(person => person.handle)).toEqual(ids.slice(1).reverse());
    await db().personLimit.deleteMany({ where: { userId: user, otherId: ids[1]! } });
    const last = await call(200, { user, query: query + "&cursor=" + first.next, from: null });
    expect(await last.json()).toEqual({
      people: [{ name: ids[0], handle: ids[0], photo: null }],
      next: null,
      restricts: true,
    });
    await call(400, { user, query: query + "&cursor=" + first.next + "%3D" });
  }));
