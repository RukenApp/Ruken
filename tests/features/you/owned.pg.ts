import { afterAll, beforeAll, expect, it } from "bun:test";
import { PrismaPg } from "@prisma/adapter-pg";
import { isHttpError } from "@sveltejs/kit";
import { seed } from "../../../scripts/seed-preview.ts";
import { storeId } from "../../../scripts/seed-store.ts";
import type { Viewer } from "../../../src/features/accounts/accounts.ts";
import { purgeDueAccounts, requestDeletion } from "../../../src/features/accounts/deletion.ts";
import { leavers } from "../../../src/features/money/store/leaving.ts";
import { home, owned, ownedRow } from "../../../src/features/you/you.ts";
import { ownedCodes } from "../../../src/features/store/store.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { load as youLoad } from "../../../src/routes/me/+page.server.ts";
import { load as ownedLoad } from "../../../src/routes/me/owned/+page.server.ts";
import { PrismaClient } from "../../support/generated/prisma/client.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

const logging = (connectionString: string) =>
  new PrismaClient({ adapter: new PrismaPg({ connectionString }), log: [{ emit: "event", level: "query" }] });
let database: TestDatabase,
  logged: ReturnType<typeof logging>,
  queries: string[] = [];
const handle = databasePerRequest(
  () => logged as unknown as TestDatabase["prisma"],
  () => {},
);
const inside = async (work: () => Promise<void>) => {
  await handle({
    event: {} as never,
    resolve: async () => {
      await work();
      return new Response();
    },
  });
};
beforeAll(async () => {
  database = await startTestDatabase();
  await seed(database.prisma as unknown as PrismaClient);
  await database.prisma.user.upsert({
    where: { id: "ruken-custodian" },
    update: {},
    create: { id: "ruken-custodian", name: "Ruken", email: "custodian@example.test" },
  });
  logged = logging(database.url);
  logged.$on("query", ({ query }) => {
    queries.push(query);
  });
}, 60000);
afterAll(async () => {
  await logged?.$disconnect();
  await database?.stop();
});

// The seeded buyer has one extra of a game that is up, and one of a game that left.
const frog = "seed-store-frog",
  maker = storeId("maker"),
  now = new Date("2026-12-20T12:00:00Z");
const buyer: Viewer = {
  userId: storeId("buyer"),
  sessionId: "test",
  name: "Player",
  handle: null,
  ageBand: "adult",
  ageVerified: true,
  isMember: true,
  isStaff: false,
};
const other: Viewer = { ...buyer, userId: storeId("refunded") };
const names = async (viewer = buyer, buying = true) => (await owned(viewer, buying, now))?.rows.map(row => row.name);
const both = ["Frog Island", "Night track"];
/** A page asked for by one person, in production, where nobody can buy, or on a preview, where anyone can. */
const event = (viewer: Viewer | null, production: boolean) =>
  ({
    url: new URL("https://ruken.test/me/owned"),
    setHeaders: () => {},
    locals: { viewer, root: { opensAt: null, auth: { production } } },
  }) as never;
/** Changes the game for one test and puts it back. */
async function having(
  data: Parameters<TestDatabase["prisma"]["game"]["update"]>[0]["data"],
  work: () => Promise<void>,
) {
  const where = { id: frog },
    { state, livePullId, ageRating, makerUserId } = await database.prisma.game.findUniqueOrThrow({ where });
  await database.prisma.game.update({ where, data });
  try {
    await work();
  } finally {
    await database.prisma.game.update({ where, data: { state, livePullId, ageRating, makerUserId } });
  }
}

it("lists everything a person bought, newest first, also from a game that left, and no price", () =>
  inside(async () => {
    expect(await owned(buyer, true, now)).toEqual({
      now,
      older: false,
      rows: [
        {
          id: storeId("island"),
          name: "Frog Island",
          kind: "keep",
          boughtAt: new Date("2026-12-06T12:00:00Z"),
          game: { name: "Test Frog Hop", slug: "test-store-frog", poster: null },
        },
        {
          id: storeId("track"),
          name: "Night track",
          kind: "keep",
          boughtAt: new Date("2026-12-05T12:00:00Z"),
          game: { name: "Test Night Lap", slug: null, poster: null },
        },
      ],
    });
  }));

it("shows it to its owner alone", () =>
  inside(async () => {
    for (const viewer of [other, { ...buyer, userId: maker }, { ...buyer, userId: "seed-staff-lead", isStaff: true }])
      expect(await owned(viewer, true, now)).toEqual({ now, rows: [], older: false });
  }));

it("keeps what was bought when the game goes", () =>
  inside(async () => {
    // Its pictures may be gone too, so the row has none.
    for (const state of ["taken_off", "taken_down", "thrown_away"] as const)
      await having({ state, livePullId: null }, async () => {
        expect((await owned(buyer, true, now))!.rows[0], state).toMatchObject({
          name: "Frog Island",
          game: { name: "Test Frog Hop", slug: null, poster: null },
        });
      });
  }));

it("keeps what was bought when it leaves the store, when its season ends, and when the membership does", () =>
  inside(async () => {
    const where = { id: storeId("island") },
      { kind, lastDay, offAt } = await database.prisma.gameExtra.findUniqueOrThrow({ where });
    for (const data of [{ offAt: now }, { kind: "pass", lastDay: new Date("2026-12-14T00:00:00Z") }] as const) {
      await database.prisma.gameExtra.update({ where, data });
      try {
        expect(await names(), Object.keys(data)[0]).toEqual(both);
        // The game goes on hearing it too.
        expect(await ownedCodes(buyer.userId, frog), Object.keys(data)[0]).toEqual(["frog-island"]);
      } finally {
        await database.prisma.gameExtra.update({ where, data: { kind, lastDay, offAt } });
      }
    }
    expect(await names({ ...buyer, isMember: false })).toEqual(both);
  }));

it("shows a blocked or muted maker's extras too, whoever blocked whom", () =>
  inside(async () => {
    for (const [kind, userId, otherId] of [
      ["block", buyer.userId, maker],
      ["mute", buyer.userId, maker],
      ["block", maker, buyer.userId],
    ] as const) {
      await database.prisma.personLimit.create({ data: { userId, otherId, kind, madeAt: now } });
      try {
        expect(await names(), kind).toEqual(both);
      } finally {
        await database.prisma.personLimit.deleteMany({ where: { userId, otherId } });
      }
    }
  }));

it("leaves out a game above the person's age until they are old enough, and says so", () =>
  inside(async () => {
    const young: Viewer = { ...buyer, ageBand: "under16", ageVerified: false };
    await having({ ageRating: "age_16" }, async () => {
      expect(await owned(young, true, now)).toMatchObject({ older: true, rows: [{ name: "Night track" }] });
      expect(await ownedRow(young, true)).toEqual({ count: 1 });
      expect(await owned(buyer, true, now)).toMatchObject({
        older: false,
        rows: [{ name: "Frog Island" }, { name: "Night track" }],
      });
      const where = { id: "seed-store-lap" },
        { ageRating } = await database.prisma.game.findUniqueOrThrow({ where });
      await database.prisma.game.update({ where, data: { ageRating: "age_16" } });
      try {
        for (const buying of [true, false]) {
          expect(await owned(young, buying, now)).toEqual({ now, rows: [], older: true });
          expect(await ownedRow(young, buying)).toEqual({ count: null });
        }
      } finally {
        await database.prisma.game.update({ where, data: { ageRating } });
      }
    });
    expect(await owned(young, true, now)).toMatchObject({
      older: false,
      rows: [{ name: "Frog Island" }, { name: "Night track" }],
    });
  }));

it("shows an owner everything while buying is off, and nothing at all to someone who owns nothing", () =>
  inside(async () => {
    const refused = (load: () => unknown) =>
      Promise.resolve()
        .then(load)
        .catch((thrown: unknown) => thrown);
    expect(await names(buyer, false)).toEqual(both);
    expect(await owned(other, false, now)).toBeNull();
    expect(await ownedLoad(event(buyer, true))).toMatchObject({
      screen: { older: false, rows: [{ name: "Frog Island" }, { name: "Night track" }] },
    });
    expect(await youLoad(event(buyer, true))).toMatchObject({ screen: { owned: { count: 2 } } });
    expect(isHttpError(await refused(() => ownedLoad(event(other, true))), 404)).toBe(true);
    expect(await youLoad(event(other, true))).toMatchObject({ screen: { owned: null } });
    // Once anyone can buy, it says there is nothing yet.
    expect(await ownedLoad(event(other, false))).toMatchObject({ screen: { older: false, rows: [] } });
    expect(await youLoad(event(other, false))).toMatchObject({ screen: { owned: { count: 0 } } });
    expect(await refused(() => ownedLoad(event(null, true)))).toMatchObject({
      status: 303,
      location: "/sign-in?next=%2Fme%2Fowned",
    });
  }));

it("says it didn't load, and never that nothing was bought", () =>
  inside(async () => {
    // The database takes no such id, so the read fails.
    expect(await ownedLoad(event({ ...buyer, userId: "\0" }, true))).toMatchObject({ screen: { load: "failed" } });
  }));

it("draws the rest of the You page when only the store can't be read, and hints at nothing while nobody can buy", () =>
  inside(async () => {
    const rest = await home(buyer, null);
    await database.prisma.$executeRawUnsafe('ALTER TABLE "ExtraPurchase" RENAME TO "ExtraPurchaseAway"');
    try {
      for (const viewer of [buyer, other]) {
        const [preview, production] = [await youLoad(event(viewer, false)), await youLoad(event(viewer, true))] as {
          screen: object;
        }[];
        // The row is there with no number, which isn't "None yet".
        expect(preview!.screen).toMatchObject({ owned: { count: null } });
        expect(production!.screen).toMatchObject({ owned: null });
        for (const { screen } of [preview!, production!]) expect(screen).not.toHaveProperty("load");
      }
      expect(await youLoad(event(buyer, false))).toEqual({ hides: [], screen: { ...rest, owned: { count: null } } });
    } finally {
      await database.prisma.$executeRawUnsafe('ALTER TABLE "ExtraPurchaseAway" RENAME TO "ExtraPurchase"');
    }
    expect(await youLoad(event(buyer, false))).toMatchObject({ screen: { owned: { count: 2 } } });
  }));

it("asks the database one thing more on the You page for someone who owns nothing, and no more for each extra", () =>
  inside(async () => {
    const asked = async (work: () => unknown) => {
      queries = [];
      await work();
      return queries.length;
    };
    const more = async (viewer: Viewer, production: boolean) =>
      (await asked(() => youLoad(event(viewer, production)))) - (await asked(() => home(viewer, null)));
    for (const production of [true, false]) {
      expect(await more(other, production)).toBe(1);
      // The sales, their extras, and the games with their clips. Two extras of two games ask no more than one would.
      expect(await more(buyer, production)).toBeLessThanOrEqual(4);
    }
    queries = [];
    await youLoad(event(buyer, true));
    expect(queries.filter(query => query.includes('"ExtraPurchase"'))).toHaveLength(1);
  }));

// Last, because nothing brings the maker back.
it("keeps what was bought after its maker's account is deleted, and the game still plays", () =>
  inside(async () => {
    const clock = new TestClock(now.toISOString()),
      { prisma } = database;
    await requestDeletion({ prisma, clock }, maker);
    clock.advance(15 * 86_400_000);
    expect(
      await purgeDueAccounts({
        prisma,
        clock,
        files: new MemoryFileStore(),
        secret: "test-secret-that-is-long-enough",
        money: leavers(false, clock, prisma),
      }),
    ).toBe(1);
    expect(await prisma.game.findUniqueOrThrow({ where: { id: frog } })).toMatchObject({
      makerUserId: "ruken-custodian",
      state: "live",
    });
    expect((await prisma.gameExtra.findUniqueOrThrow({ where: { id: storeId("island") } })).offAt).not.toBeNull();
    expect((await owned(buyer, true, now))!.rows).toMatchObject([
      { name: "Frog Island", game: { name: "Test Frog Hop", slug: "test-store-frog" } },
      { name: "Night track", game: { name: "Test Night Lap", slug: null } },
    ]);
    expect(await ownedRow(buyer, false)).toEqual({ count: 2 });
  }));
