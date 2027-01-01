// The address a game's page asks for its translation: who may, for which games, and what is sent.
import { afterAll, beforeAll, beforeEach, expect, it, setDefaultTimeout } from "bun:test";
import { seed } from "../../scripts/seed-preview.ts";
import { gamePage } from "../../src/features/games/games.ts";
import type { PrismaClient } from "../../src/lib/server/db.ts";
import type { TranslationAsk } from "../../src/lib/server/translator.ts";
import { POST } from "../../src/routes/api/games/[slug]/translation/+server.ts";
import { startTestDatabase, type TestDatabase } from "../features/accounts/database.ts";
import { asRequest } from "../support/books.ts";

setDefaultTimeout(60_000);
const HERE = "https://ruken.example",
  SLUG = "test-orbit-hop",
  MEMBER = "seed-member-one";
let database: TestDatabase, db: PrismaClient;
beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  await seed(db as never);
});
afterAll(async () => {
  await database?.stop();
});
beforeEach(async () => {
  await db.pageTranslation.deleteMany();
  await db.rateLimit.deleteMany();
});

async function ask({
  slug = SLUG,
  origin = HERE,
  language = "fr",
  production = false,
  hides = [] as string[],
  viewer = null as object | null,
} = {}) {
  const sent: TranslationAsk[] = [],
    background: Promise<unknown>[] = [];
  const root = {
    auth: { production },
    hides: new Set(hides),
    runInBackground: (work: () => Promise<unknown>) => background.push(work()),
    translator: {
      name: "fake",
      translate: async (asked: TranslationAsk) => {
        sent.push(asked);
        return { got: "said", costMicros: 0, lines: asked.lines.map(({ from }) => "fr " + from) };
      },
    },
  };
  const url = new URL(`/api/games/${slug}/translation`, HERE);
  const { status } = await asRequest(
    db,
    async () =>
      (await POST({
        params: { slug },
        url,
        request: new Request(url, { method: "POST", headers: { origin, "accept-language": language } }),
        cookies: { get: () => undefined },
        locals: { root, viewer },
      } as never)) as Response,
  );
  return { status, sent, background, parts: new Set(sent.flatMap(({ lines }) => lines.map(({ part }) => part))) };
}

it("translates a live game once, in the background too, and tells the next to wait or that it is there", async () => {
  const [first, second] = [await ask(), await ask()];
  expect([first.status, first.sent.length, first.background.length]).toEqual([200, 1, 1]);
  expect(first.parts).toContain("achievement");
  expect([second.status, second.sent.length]).toEqual([200, 0]);
  await db.pageTranslation.deleteMany();
  expect(await ask()).toMatchObject({ status: 202, sent: [] });
});

it("sends nothing for another site, English, or a game that isn't out", async () => {
  expect(await ask({ origin: "https://elsewhere.example" })).toMatchObject({ status: 403, sent: [], background: [] });
  expect(await ask({ language: "en" })).toMatchObject({ status: 204, sent: [] });
  for (const slug of ["not-a-game", "%%"]) expect(await ask({ slug })).toMatchObject({ status: 404, sent: [] });
  for (const state of ["taken_down", "taken_off"] as const) {
    const { state: was } = await db.game.findUniqueOrThrow({ where: { slug: SLUG } });
    await db.game.update({ where: { slug: SLUG }, data: { state } });
    expect(await ask()).toMatchObject({ status: 404, sent: [] });
    await db.game.update({ where: { slug: SLUG }, data: { state: was } });
  }
  expect(await db.pageTranslation.count()).toBe(0);
});

it("sends no achievement where nobody can earn one or they are hidden, and never a secret one that this person earned", async () => {
  for (const [language, where] of [
    ["fr", { production: true }],
    ["es", { hides: ["store"] }],
  ] as const) {
    const live = await ask({ language, ...where, hides: "hides" in where ? [...where.hides] : [] });
    expect(live.status).toBe(200);
    expect(live.parts).not.toContain("achievement");
  }

  const viewer = { userId: MEMBER, ageBand: "adult" as const },
    secret = await db.gameAchievement.findFirstOrThrow({ where: { game: { slug: SLUG }, hidden: true } }),
    theirs = await asRequest(db, () => gamePage(SLUG, viewer as never));
  // Their own page says it, so only the address keeps it from going out.
  expect(theirs.state === "ready" && theirs.achievements.map(({ title }) => title)).toContain(secret.title);
  const { sent } = await ask({ language: "ja", viewer });
  const words = sent.flatMap(({ lines }) => lines.map(({ from }) => from));
  expect(words.length).toBeGreaterThan(2);
  expect(words).not.toContain(secret.title);
  expect(words).not.toContain(secret.description);
});
