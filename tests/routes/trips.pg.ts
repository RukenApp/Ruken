// How many times a page goes to the database and back. Trips add up: a page that asks one thing at a time is slow for
// everybody and slower the further away the database is. The limits here are what the pages make now. What is read side by side shares
// four connections, and which question gets one first can differ, so a game's page may need one trip less.
import { afterAll, beforeAll, expect, mock, spyOn, test } from "bun:test";
import { makeSignature } from "better-auth/crypto";
import { seed } from "../../scripts/seed-preview.ts";
import { accountsOf, cookiePolicy } from "../../src/features/accounts/accounts.ts";
import { hiddenNow } from "../../src/lib/hidden.ts";
import { readConsent } from "../../src/features/shell/consent.ts";
import { staffOf } from "../../src/features/staff/staff.ts";
import { createSharedClient, databasePerRequest } from "../../src/lib/server/db.ts";
import { connectRequest } from "../../src/lib/server/pool.ts";
import { load as feed } from "../../src/routes/feed/+page.server.ts";
import { load as gameFrame } from "../../src/routes/g/[slug]/+layout.server.ts";
import { load as gamePage } from "../../src/routes/g/[slug]/+page.server.ts";
import { startTestDatabase, type TestDatabase } from "../features/accounts/database.ts";
import { farDatabase } from "../support/far-database.ts";
import { PrismaClient } from "../support/generated/prisma/client.ts";

// SvelteKit makes this module when it builds the app.
mock.module("$app/env", () => ({ version: "test" }));
const { load: everyPage } = await import("../../src/routes/+layout.server.ts");

const baseURL = "http://localhost:4173",
  secret = "trips-test-secret-trips-test-secret";
const token = "trips-session";
let database: TestDatabase, far: Awaited<ReturnType<typeof farDatabase>>;
let client: ReturnType<typeof createSharedClient>;

beforeAll(async () => {
  database = await startTestDatabase();
  await seed(database.prisma as unknown as PrismaClient);
  const now = Date.now();
  await database.prisma.session.create({
    data: {
      id: token,
      token,
      userId: "seed-member-one",
      createdAt: new Date(now),
      updatedAt: new Date(now),
      expiresAt: new Date(now + 6e7),
    },
  });
  far = await farDatabase(database.url);
  client = createSharedClient(
    () =>
      connectRequest(far.url, why => {
        throw why;
      }),
    PrismaClient as never,
  );
}, 60_000);
afterAll(async () => {
  far?.stop();
  await database?.stop();
});

const root = {
  feedPublic: "",
  privateFeed: () => null,
  opensAt: null,
  hides: new Set(),
  auth: { production: false, baseURL, secret },
  ageCheck: {},
  services: { sentryDsn: "", posthogKey: "", visitsToken: "" },
  texter: {},
  mailer: {},
  looker: { name: "off" },
  translator: { name: "off" },
  runInBackground: () => {},
  placeOf: () => ({ city: null, country: "US", regionCode: "IL" }),
};

type Load = (event: never) => unknown;

/** Opens a page as SvelteKit does: who is asking first, then every part of the page side by side. */
async function open(
  path: string,
  signedIn: boolean,
  frames: Load[],
  page: Load,
  params = {},
  language = "en",
  asLive = false,
) {
  const jar = new Map<string, string>();
  if (signedIn)
    jar.set(
      cookiePolicy(baseURL).sessionCookieName,
      encodeURIComponent(token + "." + (await makeSignature(token, secret))),
    );
  const headers = new Headers({ cookie: [...jar].map(pair => pair.join("=")).join("; "), "accept-language": language });
  const cookies = { get: (name: string) => jar.get(name), set() {}, delete() {} };
  const closing: Promise<unknown>[] = [];
  let answer: Record<string, unknown> = {};
  const trips = await far.during(
    () =>
      databasePerRequest(
        () => client,
        work => closing.push(work),
      )({
        event: {} as never,
        resolve: async () => {
          const identity = signedIn ? (await accountsOf(root as never).session(headers))?.identity : null;
          if (signedIn && !identity) throw new Error("not signed in");
          const viewer = identity && { ...identity, isMember: false },
            hides = asLive ? hiddenNow(true) : root.hides,
            locals = {
              root: { ...root, hides },
              hides,
              viewer,
              person: viewer,
              staff: null,
              consent: readConsent(undefined),
            };
          locals.staff = (await staffOf(locals.viewer as never, cookies, false)) as never;
          const event = {
            locals,
            params,
            cookies,
            request: new Request(baseURL + path, { headers }),
            url: new URL(baseURL + path),
            depends() {},
            setHeaders() {},
            untrack: <T>(read: () => T) => read(),
            isDataRequest: true,
          };
          const above: Promise<unknown>[] = [];
          for (const frame of frames) {
            const over = [...above];
            above.push(
              Promise.resolve(
                frame({ ...event, parent: async () => Object.assign({}, ...(await Promise.all(over))) } as never),
              ),
            );
          }
          const parent = async () => Object.assign({}, ...(await Promise.all(above)));
          const own = page({ ...event, parent } as never) as Promise<object>;
          // As SvelteKit does: a part above that fails is what the page says, whatever becomes of this one.
          own.catch(() => {});
          answer = { ...(await parent()), ...(await own) };
          return new Response();
        },
      }) as Promise<unknown>,
  );
  await Promise.all(closing);
  return { trips, answer };
}

const openFeed = (signedIn: boolean) => open("/feed", signedIn, [everyPage as Load], feed as Load);
const openGame = (signedIn: boolean, slug = "test-bloom", language?: string, asLive?: boolean) =>
  open("/g/" + slug, signedIn, [everyPage as Load, gameFrame as Load], gamePage as Load, { slug }, language, asLive);

test.each([
  ["signed out", false, 4],
  ["signed in", true, 14],
] as const)("the feed, %s", async (_, signedIn, most) => {
  const { trips, answer } = await openFeed(signedIn);
  expect(answer).toMatchObject({
    signedIn,
    first: { clips: expect.arrayContaining([expect.objectContaining({ slug: "test-mossy-maze" })]) },
  });
  expect(trips).toBe(most);
});

test.each([
  ["signed out", false, 13],
  ["signed in", true, 24],
] as const)("a game page, %s", async (_, signedIn, most) => {
  const { trips, answer } = await openGame(signedIn);
  expect(answer).toMatchObject({
    signedIn,
    game: { state: "ready", slug: "test-bloom" },
    reviews: { slug: "test-bloom" },
    talks: { slug: "test-bloom" },
  });
  expect(trips).toBeLessThanOrEqual(most);
});

// One more signed out since playtests are read beside the game, which saves the page as ruken.io shows it, below, two trips.
test.each([
  ["signed out", false, 13],
  ["signed in", true, 24],
] as const)("the page of a game with a store, %s", async (_, signedIn, most) => {
  const { trips, answer } = await openGame(signedIn, "test-store-frog");
  expect(answer).toMatchObject({
    signedIn,
    game: { state: "ready" },
    storeTile: { state: "ready", pass: { code: "season-2-pass" } },
  });
  expect(trips).toBeLessThanOrEqual(most);
});

test.each([
  ["signed out", false, 13],
  ["signed in", true, 24],
] as const)("the same page in the language its maker added, %s", async (_, signedIn, most) => {
  const { trips, answer } = await openGame(signedIn, "test-store-frog", "fr");
  expect(answer).toMatchObject({
    signedIn,
    game: { state: "ready", about: expect.stringContaining("Traverse la mare en sautant."), aboutIn: "fr" },
    storeTile: { state: "ready", pass: { code: "season-2-pass", name: "Pass de la saison 2" } },
  });
  expect(trips).toBeLessThanOrEqual(most);
});

test.each([
  ["signed out", false, 7],
  ["signed in", true, 14],
] as const)("a game page as ruken.io shows it, %s", async (_, signedIn, most) => {
  const { trips, answer } = await openGame(signedIn, "test-bloom", "en", true);
  expect(answer).toMatchObject({ signedIn, game: { state: "ready", slug: "test-bloom" }, reviews: null, talks: null });
  expect(answer.first).toMatchObject({ clips: expect.any(Array) });
  expect(trips).toBeLessThanOrEqual(most);
});

test("a game nobody can see is missing, though the rest of its page had begun", async () => {
  const told = spyOn(console, "error");
  await expect(openGame(false, "no-such-game", "en", true)).rejects.toMatchObject({ status: 404 });
  await Bun.sleep(200);
  expect(told).not.toHaveBeenCalled();
  told.mockRestore();
});

// Last, since they change the game.
test.each([
  ["taken down", { state: "taken_down" }, { game: { state: "gone" }, actions: null, reviews: null, talks: null }],
  [
    "for grown-ups",
    { state: "live", ageRating: "age_18", contentMarks: ["gore"] },
    { game: { state: "ready", age: "age_18" } },
  ],
])("nothing read beside a game that is %s reaches a page it isn't for", async (_, data, shown) => {
  await database.prisma.game.update({ where: { slug: "test-bloom" }, data: data as never });
  const { answer } = await openGame(true);
  expect(answer).toMatchObject({ ...shown, first: null });
});
