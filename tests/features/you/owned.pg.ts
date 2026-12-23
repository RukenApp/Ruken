import { afterAll, beforeAll, expect, it } from "bun:test";
import { isHttpError } from "@sveltejs/kit";
import { seed } from "../../../scripts/seed-preview.ts";
import { storeId } from "../../../scripts/seed-store.ts";
import type { Viewer } from "../../../src/features/accounts/accounts.ts";
import { home, owned } from "../../../src/features/you/you.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { load as youLoad } from "../../../src/routes/me/+page.server.ts";
import { load as ownedLoad } from "../../../src/routes/me/owned/+page.server.ts";
import type { PrismaClient } from "../../support/generated/prisma/client.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

let database: TestDatabase;
const handle = databasePerRequest(() => database.prisma, () => {});
const inside = (work: () => Promise<void>) => handle({ event: {} as never, resolve: async () => { await work(); return new Response(); } });
beforeAll(async () => {
  database = await startTestDatabase();
  await seed(database.prisma as unknown as PrismaClient);
  await database.prisma.user.upsert({ where: { id: "ruken-custodian" }, update: {}, create: { id: "ruken-custodian", name: "Ruken", email: "custodian@example.test" } });
}, 60000);
afterAll(async () => { await database?.stop(); });

// The seeded buyer has one extra of a game that is up, and one of a game that left.
const frog = "seed-store-frog", maker = storeId("maker"), now = new Date("2026-12-20T12:00:00Z");
const buyer: Viewer = { userId: storeId("buyer"), sessionId: "test", name: "Player", handle: null, ageBand: "adult", ageVerified: true, isMember: true, isStaff: false };
const other: Viewer = { ...buyer, userId: storeId("refunded") };
const names = async (viewer = buyer, buying = true) => (await owned(viewer, buying, now))?.rows.map(row => row.name);
const both = ["Frog Island", "Night track"];
/** Changes the game for one test and puts it back. */
async function having(data: Parameters<TestDatabase["prisma"]["game"]["update"]>[0]["data"], work: () => Promise<void>) {
  const where = { id: frog }, { state, livePullId, ageRating, makerUserId } = await database.prisma.game.findUniqueOrThrow({ where });
  await database.prisma.game.update({ where, data });
  try { await work(); } finally { await database.prisma.game.update({ where, data: { state, livePullId, ageRating, makerUserId } }); }
}

it("lists everything a person bought, newest first, also from a game that left, and no price", () => inside(async () => {
  expect(await owned(buyer, true, now)).toEqual({ now, older: false, rows: [
    { id: storeId("island"), name: "Frog Island", kind: "keep", boughtAt: new Date("2026-12-06T12:00:00Z"), game: { name: "Test Frog Hop", slug: "test-store-frog", poster: null } },
    { id: storeId("track"), name: "Night track", kind: "keep", boughtAt: new Date("2026-12-05T12:00:00Z"), game: { name: "Test Night Lap", slug: null, poster: null } },
  ] });
}));

it("shows it to its owner alone", () => inside(async () => {
  for (const viewer of [other, { ...buyer, userId: maker }, { ...buyer, userId: "seed-staff-lead", isStaff: true }])
    expect(await owned(viewer, true, now)).toEqual({ now, rows: [], older: false });
}));

it("keeps what was bought when the game goes, its maker leaves or the extra is taken out", () => inside(async () => {
  // Its pictures may be gone too, so the row has none.
  for (const state of ["taken_off", "taken_down", "thrown_away"] as const)
    await having({ state, livePullId: null }, async () => {
      expect((await owned(buyer, true, now))!.rows[0], state).toMatchObject({ name: "Frog Island", game: { name: "Test Frog Hop", slug: null, poster: null } });
    });
  // A maker who leaves hands a live game to Ruken, with everything out of its store. It still plays.
  const where = { id: storeId("island") };
  await database.prisma.gameExtra.update({ where, data: { offAt: now } });
  try {
    await having({ makerUserId: "ruken-custodian" }, async () => {
      expect((await owned(buyer, true, now))!.rows[0]).toMatchObject({ name: "Frog Island", game: { slug: "test-store-frog" } });
    });
  } finally { await database.prisma.gameExtra.update({ where, data: { offAt: null } }); }
}));

it("shows a blocked or muted maker's extras too, whoever blocked whom", () => inside(async () => {
  for (const [kind, userId, otherId] of [["block", buyer.userId, maker], ["mute", buyer.userId, maker], ["block", maker, buyer.userId]] as const) {
    await database.prisma.personLimit.create({ data: { userId, otherId, kind, madeAt: now } });
    try { expect(await names(), kind).toEqual(both); } finally { await database.prisma.personLimit.deleteMany({ where: { userId, otherId } }); }
  }
}));

it("leaves out a game above the person's age until they are old enough, and says so", () => inside(async () => {
  const young: Viewer = { ...buyer, ageBand: "under16", ageVerified: false };
  await having({ ageRating: "age_16" }, async () => {
    expect(await owned(young, true, now)).toMatchObject({ older: true, rows: [{ name: "Night track" }] });
    expect(await home(young, null, true)).toMatchObject({ owned: { count: 1, older: true } });
    expect(await owned(buyer, true, now)).toMatchObject({ older: false, rows: [{ name: "Frog Island" }, { name: "Night track" }] });
    const where = { id: "seed-store-lap" }, { ageRating } = await database.prisma.game.findUniqueOrThrow({ where });
    await database.prisma.game.update({ where, data: { ageRating: "age_16" } });
    try {
      for (const buying of [true, false]) {
        expect(await owned(young, buying, now)).toEqual({ now, rows: [], older: true });
        expect(await home(young, null, buying)).toMatchObject({ owned: { count: 0, older: true } });
      }
    } finally { await database.prisma.game.update({ where, data: { ageRating } }); }
  });
  expect(await owned(young, true, now)).toMatchObject({ older: false, rows: [{ name: "Frog Island" }, { name: "Night track" }] });
}));

it("shows an owner everything while buying is off, and nothing at all to someone who owns nothing", () => inside(async () => {
  const event = (viewer: Viewer | null, production: boolean) => ({
    url: new URL("https://ruken.test/me/owned"), setHeaders: () => {}, locals: { viewer, root: { opensAt: null, auth: { production } } },
  }) as never;
  const refused = (load: () => unknown) => Promise.resolve().then(load).catch((thrown: unknown) => thrown);
  expect(await names(buyer, false)).toEqual(both);
  expect(await owned(other, false, now)).toBeNull();
  expect(await ownedLoad(event(buyer, true))).toMatchObject({ screen: { older: false, rows: [{ name: "Frog Island" }, { name: "Night track" }] } });
  expect(await youLoad(event(buyer, true))).toMatchObject({ screen: { owned: { count: 2, older: false } } });
  expect(isHttpError(await refused(() => ownedLoad(event(other, true))), 404)).toBe(true);
  expect(await youLoad(event(other, true))).toMatchObject({ screen: { owned: null } });
  // Once anyone can buy, it says there is nothing yet.
  expect(await ownedLoad(event(other, false))).toMatchObject({ screen: { older: false, rows: [] } });
  expect(await youLoad(event(other, false))).toMatchObject({ screen: { owned: { count: 0, older: false } } });
  expect(await refused(() => ownedLoad(event(null, true)))).toMatchObject({ status: 303, location: "/sign-in?next=%2Fme%2Fowned" });
}));

it("says it didn't load, and never that nothing was bought", () => inside(async () => {
  // The database takes no such id, so the read fails.
  const event = { url: new URL("https://ruken.test/me/owned"), setHeaders: () => {}, locals: { viewer: { ...buyer, userId: "\0" }, root: { auth: { production: true } } } } as never;
  expect(await ownedLoad(event)).toMatchObject({ screen: { load: "failed" } });
}));
