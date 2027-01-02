import { afterAll, beforeAll, expect, it, spyOn } from "bun:test";
import * as sentry from "@sentry/sveltekit";
import { isHttpError } from "@sveltejs/kit";
import { PrismaPg } from "@prisma/adapter-pg";
import { seed } from "../../../scripts/seed-preview.ts";
import { storeId } from "../../../scripts/seed-store.ts";
import type { Viewer } from "../../../src/features/accounts/accounts.ts";
import { gamePage } from "../../../src/features/games/games.ts";
import { COVERED_SINCE } from "../../../src/features/kit/kit.ts";
import { setLimit } from "../../../src/features/people/people.ts";
import { ownedCodes, storeOf, tileOf } from "../../../src/features/store/store.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { words as w } from "../../../src/lib/words/store/en.ts";
import * as languages from "../../../src/features/languages/languages.ts";
import { GET as extras } from "../../../src/routes/api/games/[slug]/extras/+server.ts";
import * as buying from "../../../src/routes/api/buying.server.ts";
import { load as gameLoad } from "../../../src/routes/g/[slug]/+page.server.ts";
import { load as testLoad } from "../../../src/routes/make/[game]/play/+page.server.ts";
import { load as playLoad } from "../../../src/routes/play/[slug]/+page.server.ts";
import { load as storeLoad } from "../../../src/routes/g/[slug]/store/+page.server.ts";
import { PrismaClient } from "../../support/generated/prisma/client.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

/** Says each query it sends. */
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
  logged = logging(database.url);
  logged.$on("query", ({ query }) => {
    queries.push(query);
  });
}, 60000);
afterAll(async () => {
  await logged?.$disconnect();
  await database?.stop();
});

const slug = "test-store-frog",
  id = "seed-store-frog",
  maker = storeId("maker"),
  buyer = storeId("buyer");
const clock = new TestClock("2026-12-20T12:00:00Z"),
  open = { payments: { name: "fake" as const }, paused: async () => false },
  paused = async () => true;
const viewer: Viewer = {
  userId: buyer,
  sessionId: "test",
  name: "Player",
  handle: null,
  ageBand: "adult",
  ageVerified: true,
  isMember: true,
  isStaff: false,
};
const read = (person: Viewer | null = viewer, options: Parameters<typeof storeOf>[2] = open) =>
  storeOf(slug, person, options, clock);
const codes = async (person?: Viewer | null) => (await read(person))?.rows.map(row => row.code);
/** Changes the game for one test and puts it back. */
async function having(
  data: Parameters<TestDatabase["prisma"]["game"]["update"]>[0]["data"],
  work: () => Promise<void>,
) {
  const { state, livePullId, ageRating, contentMarks, releasedAt, makerUserId } =
    await database.prisma.game.findUniqueOrThrow({ where: { id } });
  await database.prisma.game.update({ where: { id }, data });
  try {
    await work();
  } finally {
    await database.prisma.game.update({
      where: { id },
      data: { state, livePullId, ageRating, contentMarks, releasedAt, makerUserId },
    });
  }
}

it("reads what a person can buy and has in one query, and nothing its maker took out or hasn't had accepted", () =>
  inside(async () => {
    queries = [];
    const store = (await read())!;
    expect(queries).toHaveLength(1);
    expect(store).toMatchObject({ state: "open", step: "card" });
    expect(store.rows.map(({ code, owned, over }) => [code, owned, over])).toEqual([
      ["season-2-pass", false, false],
      ["frog-island", true, false],
      ["party-hats", false, false],
      ["season-1-pass", false, true],
    ]);
    expect(store.rows[0]).toEqual({
      id: storeId("seasontwo"),
      code: "season-2-pass",
      kind: "pass",
      name: "Season 2 pass",
      says: "Every level added this season, and a gold lily pad.",
      priceCents: 499,
      version: 1,
      picture: "/media/pictures/teststore7/5eed000000000000.jpg",
      lastDay: "2099-12-31",
      owned: false,
      over: false,
      paying: null,
      pressed: false,
    });
    const stranger = (await read(null))!;
    expect(stranger.step).toBe("sign-in");
    expect(stranger.rows.some(row => row.owned)).toBe(false);
    expect(await read({ ...viewer, userId: maker })).toMatchObject({ step: "none" });
  }));

it("shows a person the payment they started, also once the extra has left the store, and nobody else", () =>
  inside(async () => {
    const hats = { gameId_code: { gameId: id, code: "party-hats" } },
      { id: extraId } = await database.prisma.gameExtra.findUniqueOrThrow({ where: hats });
    const { id: checkout } = await database.prisma.extraCheckout.create({
      data: {
        userId: buyer,
        extraId,
        extraVersion: 1,
        priceCents: 99,
        provider: "fake",
        providerSessionId: "started",
        state: "paying",
        openedAt: new Date(clock.epochMs()),
      },
    });
    const paying = async (person: Viewer | null, options = open) =>
      (await read(person, options))?.rows.find(row => row.code === "party-hats")?.paying;
    try {
      expect(await paying(viewer)).toEqual({ version: 1, priceCents: 99 });
      expect(await paying(null)).toBeNull();
      // It can't be finished while buying is off for everyone, and is still unknown.
      expect(await paying(viewer, { ...open, paused })).toEqual({ version: 1, priceCents: 99 });
      await database.prisma.gameExtra.update({ where: hats, data: { offAt: new Date("2026-12-19T12:00:00Z") } });
      expect(await paying(viewer)).toEqual({ version: 1, priceCents: 99 });
      expect(await codes(null)).not.toContain("party-hats");
    } finally {
      await database.prisma.gameExtra.update({ where: hats, data: { offAt: null } });
      await database.prisma.extraCheckout.delete({ where: { id: checkout } });
    }
  }));

it("says when a press of Pay hasn't ended, to that person and for the version it was for", () =>
  inside(async () => {
    const hats = { gameId_code: { gameId: id, code: "party-hats" } },
      { id: extraId } = await database.prisma.gameExtra.findUniqueOrThrow({ where: hats });
    const { id: checkout } = await database.prisma.extraCheckout.create({
      data: {
        userId: buyer,
        extraId,
        extraVersion: 1,
        priceCents: 199,
        provider: "fake",
        state: "open",
        openedAt: new Date(clock.epochMs()),
      },
    });
    const row = async (person: Viewer | null) => (await read(person))?.rows.find(row => row.code === "party-hats");
    try {
      expect(await row(viewer)).toMatchObject({ pressed: true, paying: null });
      expect(await row(null)).toMatchObject({ pressed: false });
      // After a minute it has started or never will, so a card that was turned down leaves no doubt behind.
      const pressedAgo = (ms: number) =>
        database.prisma.extraCheckout.update({
          where: { id: checkout },
          data: { openedAt: new Date(clock.epochMs() - ms) },
        });
      await pressedAgo(60_000);
      expect(await row(viewer)).toMatchObject({ pressed: false });
      await pressedAgo(59_000);
      expect(await row(viewer)).toMatchObject({ pressed: true });
      // A checkout for an older version never starts, so it can take nothing.
      await database.prisma.gameExtra.update({ where: hats, data: { version: 2 } });
      expect(await row(viewer)).toMatchObject({ pressed: false });
    } finally {
      await database.prisma.gameExtra.update({ where: hats, data: { version: 1 } });
      await database.prisma.extraCheckout.delete({ where: { id: checkout } });
    }
  }));

it("tells the store what an age check that comes back to an extra said", () =>
  inside(async () => {
    await having({ ageRating: "age_18", contentMarks: ["gore"] }, async () => {
      const unsure: Viewer = { ...viewer, ageVerified: false },
        game = await gamePage(slug, unsure);
      const back = async (person: Viewer, query = "?buy=frog-island&checked=1") =>
        (await storeLoad({
          url: new URL("https://ruken.test/g/" + slug + "/store" + query),
          params: { slug },
          parent: async () => ({ game, languages: ["en"] }),
          locals: { viewer: person, root: { auth: { production: false } } },
        } as never)) as { store: { step: string }; result?: string };
      const { id: attempt } = await database.prisma.ageCheckAttempt.create({
        data: { userId: buyer, provider: "fake", providerSessionId: "back", tier: "face" },
      });
      try {
        expect(await back(unsure)).toMatchObject({ store: { step: "age-check" }, result: "waiting" });
        await database.prisma.ageCheckAttempt.update({ where: { id: attempt }, data: { status: "failed" } });
        expect(await back(unsure)).toMatchObject({ store: { step: "age-check" }, result: "failed" });
        expect((await back(unsure, "?buy=frog-island")).result).toBeUndefined();
        // Once it has passed there is nothing to say, and the extra can be bought.
        const passed = await back(viewer);
        expect([passed.store.step, passed.result]).toEqual(["card", undefined]);
      } finally {
        await database.prisma.ageCheckAttempt.delete({ where: { id: attempt } });
      }
    });
  }));

it("follows the game page's own age rule", () =>
  inside(async () => {
    const teen: Viewer = { ...viewer, ageBand: "under18", ageVerified: false },
      young: Viewer = { ...teen, ageBand: "under16" };
    await having({ ageRating: "age_16" }, async () => {
      expect(await read(young)).toBeNull();
      expect(await codes(teen)).toHaveLength(4);
    });
    await having({ ageRating: "age_18", contentMarks: ["gore"] }, async () => {
      for (const person of [null, young, teen]) expect(await read(person)).toBeNull();
      // A grown-up sees the game's page before their check, so they see its store too. Buy asks for the check.
      expect(await read({ ...viewer, ageVerified: false })).toMatchObject({ step: "age-check" });
      expect(await read()).toMatchObject({ step: "card" });
    });
  }));

it("changes nothing for someone who blocked the maker, as on the game page", () =>
  inside(async () => {
    const limit = (on: boolean) =>
      database.prisma.$transaction(tx =>
        setLimit(tx, { userId: buyer, otherId: maker, kind: "block", on, now: new Date(clock.epochMs()) }),
      );
    await limit(true);
    try {
      expect((await gamePage(slug, viewer)).state).toBe("ready");
      expect(await codes()).toHaveLength(4);
      expect(await ownedCodes(buyer, id)).toEqual(["frog-island"]);
    } finally {
      await limit(false);
    }
  }));

it("has no store for a game that left, isn't out yet or is Ruken's own, and what was bought stays", () =>
  inside(async () => {
    for (const data of [
      { state: "taken_off", livePullId: null },
      { state: "taken_down", livePullId: null },
      { releasedAt: new Date("2027-01-01T00:00:00Z") },
      { makerUserId: "ruken-custodian" },
    ] as const)
      await having(data, async () => {
        expect(await read(), JSON.stringify(data)).toBeNull();
        expect(await ownedCodes(buyer, id)).toEqual(["frog-island"]);
      });
    expect(await storeOf("test-store-lap", viewer, open, clock)).toBeNull();
    expect(await ownedCodes(buyer, "seed-store-lap")).toEqual(["night-track"]);
    expect(await storeOf("missing", viewer, open, clock)).toBeNull();
  }));

it("shows prices and no Buy while buying is paused, and only what you own while this store is off", () =>
  inside(async () => {
    expect(await read(viewer, { ...open, paused })).toMatchObject({
      state: "paused",
      step: "none",
      rows: [{}, {}, {}, {}],
    });
    await database.prisma.gameStoreOff.create({
      data: { gameId: id, why: "test", byId: "seed-staff-lead", at: new Date(clock.epochMs()) },
    });
    try {
      expect(await read()).toMatchObject({
        state: "store-off",
        step: "none",
        rows: [{ code: "frog-island", owned: true }],
      });
      expect(tileOf((await read())!, "Test Maker", w, "en")).toMatchObject({
        heading: w.paused,
        more: "1 extra",
        extras: [{ code: "frog-island", state: "owned" }],
      });
      const stranger = (await read(null))!;
      expect(stranger).toMatchObject({ state: "store-off", rows: [] });
      expect(tileOf(stranger, "Test Maker", w, "en")).toBeNull();
    } finally {
      await database.prisma.gameStoreOff.delete({ where: { gameId: id } });
    }
  }));

it("still shows an owner the one extra its maker took out, after what is on sale", () =>
  inside(async () => {
    const where = { gameId_code: { gameId: id, code: "frog-island" } },
      extras = database.prisma.gameExtra;
    await extras.update({ where, data: { offAt: new Date("2026-12-19T12:00:00Z") } });
    try {
      const mine = (await read())!;
      expect(mine.rows.map(({ code, owned }) => [code, owned])).toEqual([
        ["season-2-pass", false],
        ["party-hats", false],
        ["frog-island", true],
        ["season-1-pass", false],
      ]);
      expect(tileOf(mine, "Test Maker", w, "en")!.extras).toMatchObject([
        { code: "party-hats", state: "buy" },
        { code: "frog-island", state: "owned", action: "You have this" },
      ]);
      expect(await codes(null)).toEqual(["season-2-pass", "party-hats", "season-1-pass"]);
    } finally {
      await extras.update({ where, data: { offAt: null } });
    }
  }));

it("leaves the store out of a game page with nothing in it, but not for someone who owns an extra", () =>
  inside(async () => {
    const event = async (person: Viewer | null) => {
      const game = await gamePage(slug, person);
      return {
        url: new URL("https://ruken.test/g/" + slug),
        request: new Request("https://ruken.test/g/" + slug),
        params: { slug },
        parent: async () => ({ game, languages: ["en"] }),
        untrack: <T>(read: () => T) => read(),
        locals: {
          viewer: person,
          consent: { analytics: false },
          root: {
            auth: { production: false },
            runInBackground: () => {},
            privateFeed: () => null,
            looker: { name: "off" },
          },
        },
      } as never;
    };
    const offAt = new Date("2026-12-19T12:00:00Z"),
      extras = database.prisma.gameExtra;
    await extras.updateMany({ where: { gameId: id, offAt: null }, data: { offAt } });
    try {
      expect(await gameLoad(await event(null))).toMatchObject({ storeTile: null });
      expect(await storeLoad(await event(null))).toMatchObject({ store: { state: "none", heading: "No extras yet" } });
      expect(await gameLoad(await event(viewer))).toMatchObject({
        storeTile: { more: "1 extra", extras: [{ code: "frog-island", state: "owned" }] },
      });
    } finally {
      await extras.updateMany({ where: { gameId: id, offAt }, data: { offAt: null } });
    }
  }));

it("shows no trace of a store while buying is off, and a game is still told what its player owns", () =>
  inside(async () => {
    const game = await gamePage(slug, viewer);
    const event = (production: boolean) =>
      ({
        url: new URL("https://ruken.test/g/" + slug),
        request: new Request("https://ruken.test/g/" + slug),
        params: { slug },
        parent: async () => ({ game, languages: ["en"] }),
        untrack: <T>(read: () => T) => read(),
        locals: {
          viewer,
          consent: { analytics: false },
          root: { auth: { production }, runInBackground: () => {}, privateFeed: () => null, looker: { name: "off" } },
        },
      }) as never;
    queries = [];
    expect(
      await read(viewer, {
        payments: { name: "off" },
        paused: async () => {
          throw new Error("The switch was read");
        },
      }),
    ).toBeNull();
    expect(queries).toEqual([]);

    const off = (await gameLoad(event(true))) as { storeTile: unknown };
    expect(off.storeTile).toBeNull();
    expect(JSON.stringify(off)).not.toMatch(/priceCents|season-2-pass|Frog Island|\$\d/);
    const refused = await Promise.resolve(storeLoad(event(true))).catch((thrown: unknown) => thrown);
    expect(isHttpError(refused, 404)).toBe(true);
    // Neither page asked for an extra, or for the switch.
    expect(queries.filter(query => /"GameExtra"|"StaffSwitch"/.test(query))).toEqual([]);
    expect(await ownedCodes(buyer, id)).toEqual(["frog-island"]);

    queries = [];
    expect(await gameLoad(event(false))).toMatchObject({
      storeTile: { state: "ready", more: "All 4 extras", pass: { code: "season-2-pass" } },
    });
    expect(queries.filter(query => query.includes('"GameExtra"'))).toHaveLength(1);
    expect(await storeLoad(event(false))).toMatchObject({
      store: { state: "ready", last: "Extras can't be refunded, so check before you buy." },
    });
  }));

it("says the store didn't load, and the rest of the game page is as it was", () =>
  inside(async () => {
    const game = await gamePage(slug, viewer);
    const event = {
      url: new URL("https://ruken.test/g/" + slug),
      request: new Request("https://ruken.test/g/" + slug),
      params: { slug },
      parent: async () => ({ game, languages: ["en"] }),
      untrack: <T>(read: () => T) => read(),
      locals: {
        viewer,
        consent: { analytics: false },
        root: {
          auth: { production: false },
          runInBackground: () => {},
          privateFeed: () => null,
          looker: { name: "off" },
        },
      },
    } as never;
    const broken = spyOn(buying, "buyingOf").mockImplementation(() => {
      throw new Error("no answer");
    });
    try {
      const page = (await gameLoad(event)) as { storeTile: unknown; reviews: unknown };
      expect(page.storeTile).toMatchObject({ state: "failed", heading: "The store didn't load" });
      expect(page.reviews).not.toBeNull();
      expect(await storeLoad(event)).toMatchObject({ store: { state: "failed" } });
      expect(broken).toHaveBeenCalledTimes(2);
    } finally {
      broken.mockRestore();
    }
  }));

it("says what a game sells in the player's language, over the game too, and in English when that can't be read", () =>
  inside(async () => {
    const over = async (accept: string, cookie?: string) => {
      const request = new Request("https://ruken.test/api/games/" + slug + "/extras", {
        headers: { "accept-language": accept },
      });
      const answer = await extras({
        request,
        params: { slug },
        cookies: { get: () => cookie },
        locals: { viewer, root: { auth: { production: false } } },
      } as never);
      return (await answer.json()).pass as object;
    };
    const says = { name: "Pass de la saison 2", in: "fr" };
    expect(await over("fr-CA,en;q=0.5")).toMatchObject(says);
    expect(await over("en", "fr")).toMatchObject(says);
    // Ruken's own words stay English, which is all it has.
    const page = async () =>
      (
        (await storeLoad({
          url: new URL("https://ruken.test/g/" + slug),
          params: { slug },
          parent: async () => ({ game: await gamePage(slug, viewer), languages: ["en"] }),
          request: new Request("https://ruken.test/g/" + slug, { headers: { "accept-language": "fr" } }),
          cookies: { get: () => undefined },
          locals: { viewer, root: { auth: { production: false } } },
        } as never)) as { store: object }
      ).store;
    expect(await page()).toMatchObject({ pass: says });
    const english = await over("en");
    expect(english).toMatchObject({ name: "Season 2 pass" });
    expect(english).not.toHaveProperty("in");

    const broken = spyOn(languages, "spokenFor").mockRejectedValue(new Error("no answer"));
    try {
      expect(await over("fr")).toMatchObject({ name: "Season 2 pass" });
      expect(await page()).toMatchObject({ state: "ready", pass: { name: "Season 2 pass" } });
    } finally {
      broken.mockRestore();
    }
  }));

/** A play of a game, as its page asks for it. */
const playing = (person: Viewer, production = false, of = slug, consent = { analytics: false, answered: false }) => {
  const play = {
    passSecret: "example",
    siteOrigin: "https://example.test",
    gameAddressPattern: "https://{name}.games.test",
    pathHost: "",
  };
  return {
    url: new URL("https://example.test/play/" + of),
    params: { slug: of, game: of },
    parent: async () => ({ languages: ["en"] }),
    setHeaders() {},
    getClientAddress: () => "test",
    request: new Request("https://example.test/"),
    cookies: { get: () => undefined },
    locals: { viewer: person, consent, root: { auth: { production }, play, runInBackground() {} } },
  } as never;
};
type Told = { play: object; owned: string[] | null; extras?: { title: string; unread: boolean } };

/** Starts a play while these reads of extras fail, or never end. */
async function without(
  { owned, store }: { owned?: () => Promise<never>; store?: () => Promise<never> },
  production = false,
) {
  const client = new Proxy({} as typeof logged, {
    get(_, name) {
      if (name === "gameExtra" && owned) return { findMany: owned };
      const value: unknown = Reflect.get(logged, name);
      if (name === "$queryRaw" && store)
        return (query: { sql?: string }, ...rest: unknown[]) =>
          query.sql?.includes('"GameExtra"')
            ? store()
            : (value as (...all: unknown[]) => unknown).call(logged, query, ...rest);
      return typeof value === "function" ? value.bind(logged) : value;
    },
  });
  let told!: Told;
  await databasePerRequest(
    () => client as unknown as TestDatabase["prisma"],
    () => {},
  )({
    event: {} as never,
    resolve: async () => {
      told = (await playLoad(playing(viewer, production))) as Told;
      return new Response();
    },
  });
  return told;
}

it("starts a game whose store can't be read, or is slow, and says that it doesn't know", async () => {
  const fails = async () => {
      throw new Error("no answer");
    },
    hangs = () => new Promise<never>(() => {});
  for (const read of [fails, hangs]) {
    const began = Date.now(),
      told = await without({ owned: read, store: read });
    expect(Date.now() - began).toBeLessThan(3000);
    expect(told).toMatchObject({ play: { game: { slug } }, owned: null, extras: { title: "Extras", unread: true } });
    // The store says what they own as well.
    expect(await without({ owned: read })).toMatchObject({ owned: ["frog-island"], extras: { unread: false } });
    expect(await without({ store: read })).toMatchObject({ owned: ["frog-island"], extras: { unread: true } });
  }
  // While buying isn't open there is no store, which is known without reading one.
  const off = await without({ owned: fails, store: fails }, true);
  expect([off.owned, off.extras]).toEqual([null, undefined]);
}, 20_000);

it("has a play send stats and events that count: none in a test play or while Privacy doesn't cover them, and events only after a yes", () =>
  inside(async () => {
    const yes = { analytics: true, answered: true };
    const sends = async (person: Viewer, production = false, consent?: typeof yes) =>
      ((await playLoad(playing(person, production, slug, consent))) as { reports?: object }).reports;
    expect(await sends(viewer)).toEqual({ stats: true, events: false });
    expect(await sends(viewer, false, yes)).toEqual({ stats: true, events: true });
    // In a test play the page still sends an achievement, so its maker sees the note.
    expect(await sends({ ...viewer, userId: maker }, false, yes)).toEqual({ stats: false, events: false });
    expect(await sends(viewer, true, yes)).toEqual(COVERED_SINCE === null ? undefined : { stats: true, events: true });
  }));

it("tells a play what its player owns, whether or not anyone can buy, and gives Extras to a game that has some for them", () =>
  inside(async () => {
    const event = playing,
      other: Viewer = { ...viewer, userId: storeId("leaver") },
      title = "Extras";
    queries = [];
    expect(await playLoad(event(viewer))).toMatchObject({
      play: { game: { slug } },
      owned: ["frog-island"],
      extras: { title, whole: "The whole store" },
    });
    // One read of the store and one of what they own.
    expect(queries.filter(query => query.includes('"GameExtra"'))).toHaveLength(2);
    expect(await playLoad(event(other))).toMatchObject({ owned: [], extras: { title } });
    // While buying isn't open, an owner still has theirs, and nothing says that there is a store.
    const off = (await playLoad(event(viewer, true))) as { extras?: unknown };
    expect(off).toMatchObject({ owned: ["frog-island"] });
    expect(off.extras).toBeUndefined();
    expect(JSON.stringify(off)).not.toMatch(/priceCents|Frog Island|\$\d/);
    expect((await extras(event(viewer, true))).status).toBe(404);

    const answer = await extras(event(viewer));
    expect(answer.headers.get("cache-control")).toBe("private, no-store");
    expect(await answer.json()).toMatchObject({
      state: "ready",
      step: "card",
      pass: { code: "season-2-pass", state: "buy" },
      extras: [
        { code: "frog-island", state: "owned" },
        { code: "party-hats" },
        { code: "season-1-pass", state: "season-over" },
      ],
    });
    expect((await extras(event(viewer, false, "missing"))).status).toBe(404);

    // With nothing on sale, only someone who owns something has Extras. A season that is over is no reason for it.
    const offAt = new Date("2026-12-19T12:00:00Z"),
      where = { gameId: id, offAt: null, code: { not: "season-1-pass" } };
    await database.prisma.gameExtra.updateMany({ where, data: { offAt } });
    try {
      expect(await playLoad(event(viewer))).toMatchObject({ extras: { title } });
      expect(((await playLoad(event(other))) as { extras?: unknown }).extras).toBeUndefined();
      expect(await (await extras(event(other))).json()).not.toHaveProperty("line");
    } finally {
      await database.prisma.gameExtra.updateMany({ where: { gameId: id, offAt }, data: { offAt: null } });
    }
  }));

it("gives a maker's own test every extra that is whole as they work on it, all locked, also while nobody can buy", () =>
  inside(async () => {
    const own: Viewer = { ...viewer, userId: maker };
    type Test = {
      store: {
        state: string;
        step: string;
        rows: { code: string; priceCents: number; owned: boolean; over: boolean }[];
      };
      awards: { code: string; title: string }[];
    };
    for (const production of [false, true]) {
      queries = [];
      const { store, awards } = (await testLoad(playing(own, production))) as Test;
      expect(store).toMatchObject({ state: "open", step: "card" });
      // Party hats has a change waiting, at a new price. Pond music has questions left, so it isn't in it.
      expect(store.rows.map(({ code, priceCents, over }) => [code, priceCents, over])).toEqual([
        ["season-2-pass", 499, false],
        ["frog-island", 299, false],
        ["party-hats", 299, false],
        ["rain-levels", 99, false],
        ["season-1-pass", 299, expect.any(Boolean)],
        ["gold-frog", 999, false],
        ["sky-levels", 299, false],
      ]);
      expect(store.rows.some(row => row.owned)).toBe(false);
      // Nobody asked whether buying is on.
      expect(queries.filter(query => query.includes('"StaffSwitch"'))).toEqual([]);
      const codes = awards.map(({ code }) => code);
      if (production && COVERED_SINCE === null) expect(codes).toEqual([]);
      else expect(codes).toContain("dry-feet");
      expect(codes).not.toContain("first-pond");
    }
    const refused = await Promise.resolve(testLoad(playing(viewer))).catch((thrown: unknown) => thrown);
    expect(isHttpError(refused, 404)).toBe(true);
  }));

it("still lets a maker play their game when its extras or its achievements can't be read, and reports it", () =>
  inside(async () => {
    const own: Viewer = { ...viewer, userId: maker },
      reported = spyOn(sentry, "captureException").mockImplementation(() => "");
    try {
      for (const [table, extras, awards] of [
        ["ExtraDraft", false, true],
        ["AchievementDraft", true, false],
      ] as const) {
        await database.prisma.$executeRawUnsafe(`ALTER TABLE "${table}" RENAME TO "Away"`);
        try {
          const loaded = (await testLoad(playing(own))) as {
            play: { game: { slug: string } };
            store: { state: string; rows: object[] };
            awards: object[];
          };
          expect(loaded, table).toMatchObject({ play: { game: { slug } }, store: { state: "open" } });
          expect([loaded.store.rows.length > 0, loaded.awards.length > 0], table).toEqual([extras, awards]);
        } finally {
          await database.prisma.$executeRawUnsafe(`ALTER TABLE "Away" RENAME TO "${table}"`);
        }
      }
      expect(reported).toHaveBeenCalledTimes(2);
    } finally {
      reported.mockRestore();
    }
  }));
