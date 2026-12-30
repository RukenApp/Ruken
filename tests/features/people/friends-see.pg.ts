import { afterAll, beforeAll, expect, it } from "bun:test";
import { GAMES, seed } from "../../../scripts/seed-preview.ts";
import { friendsSee, setFriendsSee } from "../../../src/features/people/people.ts";
import { makerPage } from "../../../src/features/profiles/profiles.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { played } from "../../support/activity.ts";
import type { PrismaClient } from "../../support/generated/prisma/client.ts";
import { TestClock } from "../../support/test-clock.ts";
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
const owner = { userId: "owner", ageBand: "adult" } as const;
const viewer = { userId: "reader", ageBand: "adult" } as const;
const now = new Date("2026-12-21T12:00:00Z");
const clock = new TestClock(now.toISOString());
const page = () => makerPage("owner", viewer, clock, undefined, undefined, true);
const settings = true;
const body = '{"playing":false}';
beforeAll(async () => {
  database = await startTestDatabase();
  const client = db() as unknown as PrismaClient;
  await seed(client);
  for (const id of ["owner", "reader", "viewer", "quota", "tabs", "stranger"]) {
    await db().user.create({
      data: {
        id,
        name: id,
        email: id + "@example.test",
        adultOn: now,
        makerPage: { create: { handle: id, name: id, listed: true } },
      },
    });
  }
  await db().makerFollow.createMany({
    data: [
      { followerId: "reader", makerId: "owner", followedAt: now },
      { followerId: "owner", makerId: "reader", followedAt: now },
    ],
  });
  for (const [i, index] of [0, 1, 1, 2, 3, 4].entries())
    await played(client, "owner", GAMES[index]!.id, new Date(+now - i * 1000), i === 0 ? now : undefined);
  for (const [i, code] of ["hidden", "retired", "visible"].entries()) {
    await db().gameAchievement.create({
      data: {
        gameId: GAMES[0].id,
        code,
        title: code,
        description: code,
        position: 50 + i,
        hidden: i === 0,
        retired: i === 1,
        players: { create: { userId: "owner", earnedAt: new Date(+now - i) } },
      },
    });
  }
}, 60000);
afterAll(async () => {
  await database?.stop();
});

it("defaults on, replays even after another write and conflicts on changed key or value", () =>
  inside(async () => {
    expect(await friendsSee("viewer")).toEqual({ playing: true, played: true, earned: true });
    const id = crypto.randomUUID();
    expect(await (await call(200, { settings, id, body: body.padEnd(8192) })).json()).toEqual({ on: false });
    expect((await friendsSee("viewer")).playing).toBeFalse();
    await call(200, { settings, body: '{"playing":true}' });
    expect(await (await call(200, { settings, body, id })).json()).toEqual({ on: false });
    expect((await friendsSee("viewer")).playing).toBeTrue();
    for (const changed of ['{"playing":true}', '{"played":false}', '{"earned":false}'])
      await call(409, { settings, body: changed, id });
  }));

it("charges actions then the 30 per minute switch limit before any write", () =>
  inside(async () => {
    for (const [key, count] of [
      ["api:actions:quota", 300],
      ["api:people:see:quota", 30],
    ] as const) {
      await db().rateLimit.create({ data: { key, count, lastRequest: BigInt(Date.now()) } });
      await call(429, { settings, body, user: "quota" });
      if (count === 300) expect(await db().rateLimit.count({ where: { key: "api:people:see:quota" } })).toBe(0);
      await db().rateLimit.deleteMany({ where: { key: { endsWith: ":quota" } } });
    }
    expect(await db().commandReceipt.count({ where: { userId: "quota" } })).toBe(0);
    expect(await db().friendSettings.count({ where: { userId: "quota" } })).toBe(0);
  }));

it("serializes overlapping flips on a new row, preserving the last write and its clock", async () => {
  const later = new Date(+now + 1);
  let second!: Promise<unknown>;
  await db().$transaction(async tx => {
    await setFriendsSee(tx, "tabs", "playing", false, now);
    second = db().$transaction(other => setFriendsSee(other, "tabs", "playing", true, later));
  });
  await second;
  expect(await db().friendSettings.findMany({ where: { userId: "tabs" } })).toEqual([
    { userId: "tabs", showPlaying: true, showPlayed: true, showEarned: true, changedAt: later },
  ]);
});

it("omits the whole section for a guest, a stranger and a one-way follower", () =>
  inside(async () => {
    const stranger = { ...viewer, userId: "stranger" };
    for (const visitor of [null, stranger])
      expect((await makerPage("owner", visitor, clock, undefined, undefined, true))?.sections).not.toContain(
        "activity",
      );
    await db().makerFollow.create({ data: { followerId: "stranger", makerId: "owner", followedAt: now } });
    expect((await makerPage("owner", stranger, clock, undefined, undefined, true))?.activity).toBeUndefined();
  }));

it("shows owner and friend the same newest beat, three distinct other games and only the newest public award", () =>
  inside(async () => {
    const result = await page();
    expect(result?.activity).toEqual((await makerPage("owner", owner, clock, undefined, undefined, true))?.activity);
    expect(result?.activity?.map(line => [line.kind, line.slug])).toEqual([
      ["playing", GAMES[0].slug],
      ["played", GAMES[1].slug],
      ["played", GAMES[2].slug],
      ["played", GAMES[3].slug],
      ["earned", GAMES[0].slug],
    ]);
    expect(result?.activity?.at(-1)).toMatchObject({ title: "visible" });
    expect(JSON.stringify(result)).not.toMatch(/"hidden"|"retired"/);
  }));

it("shows no award while nobody can earn one, not even to the owner", () =>
  inside(async () => {
    for (const who of [viewer, owner]) {
      const activity = (await makerPage("owner", who, clock))?.activity;
      expect(activity?.map(line => line.kind)).toEqual(["playing", "played", "played", "played"]);
    }
  }));

it("expires beats after 120 seconds and sessions and awards after seven days", () =>
  inside(async () => {
    const time = new TestClock(now.toISOString());
    const read = async () => (await makerPage("owner", viewer, time, undefined, undefined, true))?.activity;
    time.advance(120000);
    expect((await read())?.[0]?.kind).toBe("playing");
    time.advance(1);
    expect((await read())?.[0]).toMatchObject({ kind: "played", slug: GAMES[0].slug });
    time.advance({ hours: 168 });
    expect(await read()).toBeUndefined();
  }));

for (const key of ["playing", "played", "earned"] as const)
  it("hides only " + key, () =>
    inside(async () => {
      const flip = (on: boolean) => db().$transaction(tx => setFriendsSee(tx, "owner", key, on, now));
      await flip(false);
      try {
        const kinds = new Set((await page())?.activity?.map(line => line.kind));
        expect(kinds.has(key)).toBeFalse();
        expect(kinds.size).toBe(2);
      } finally {
        await flip(true);
      }
    }),
  );

for (const [reason, data] of [
  ["not live", { state: "taken_off" }],
  ["unreleased", { releasedAt: new Date(+now + 1) }],
  ["18+", { ageRating: "age_18", contentMarks: ["sex_or_nudity"] }],
] as const)
  it("filters all lines when the game is " + reason, () =>
    inside(async () => {
      const where = { id: GAMES[0].id };
      const { state, releasedAt, ageRating, contentMarks } = await db().game.findUniqueOrThrow({ where });
      await db().game.update({
        where,
        data: "ageRating" in data ? { ...data, contentMarks: [...data.contentMarks] } : data,
      });
      try {
        const result = await makerPage("owner", { ...viewer, ageBand: "under18" }, clock, undefined, undefined, true);
        expect(result?.activity?.some(line => line.slug === GAMES[0].slug)).toBeFalse();
        if (reason === "18+") expect((await page())?.activity?.[0]?.kind).toBe("playing");
      } finally {
        await db().game.update({ where, data: { state, releasedAt, ageRating, contentMarks } });
      }
    }),
  );

it("places activity where the owner put it and omits the payload when the section is hidden", () =>
  inside(async () => {
    const { id: pageId } = await db().makerPage.findUniqueOrThrow({ where: { userId: "owner" } });
    await db().pageExtra.create({ data: { pageId, sections: ["reviews", "activity", "links"], changedAt: now } });
    try {
      expect((await page())?.sections).toEqual(["reviews", "activity", "links"]);
      await db().pageExtra.update({ where: { pageId }, data: { sections: ["reviews"] } });
      const hidden = await page();
      expect(hidden?.sections).toEqual(["reviews"]);
      expect(hidden).not.toHaveProperty("activity");
    } finally {
      await db().pageExtra.delete({ where: { pageId } });
    }
  }));
