// The journeys (spec slice 1, criteria 4, 6 and 12): a person's paths through the built app, served by `wrangler dev`,
// the Workers runtime the real site runs in, over a real Postgres (TEST_DATABASE_URL). CI runs Chromium and
// WebKit on Linux, each at the four layouts; only phone tests using Chromium's DevTools protocol run separately.
// One wait budget for the suite, set here. `pnpm journeys --project='chromium*'` runs one engine.
import { defineConfig, devices } from "@playwright/test";
import { fileURLToPath } from "node:url";
import { WAIT_BUDGET_MS } from "../../src/lib/machines/budget.ts";
import { BOOKS_ORIGIN, BOOKS_PORT, booksDatabase } from "../support/books-app.ts";
import { GAMES_PORT, LOCAL_PASS_SECRET } from "../support/games-gate.ts";
import { LAYOUTS } from "../support/phone.ts";
import { STAND_IN_POSTHOG_KEY, STAND_IN_SENTRY_DSN, STAND_IN_SENTRY_PORT } from "../support/stand-ins.ts";

// The servers run from the repo's root, where the build, Prisma and wrangler.jsonc live.
const ROOT = fileURLToPath(new URL("../..", import.meta.url));
const DATABASE = process.env.TEST_DATABASE_URL ?? "";
const BOOKS_DATABASE = booksDatabase(DATABASE);
// Nothing listens on port 9 (discard), so this app's database is down: /health's failing journey runs against it.
const NO_DATABASE = "postgres://ruken:ruken@127.0.0.1:9/ruken";
// tests/support/silent-db.ts listens here, takes the connection and never answers: a database that hangs.
const SILENT_DATABASE = "postgres://ruken:ruken@127.0.0.1:4175/ruken";
// A cloud container brings its own Chromium build (PW_CHROMIUM names it); CI uses the image's.
const chromium = process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {};

const engines = [
  { engine: "chromium", device: devices["Desktop Chrome"], launchOptions: chromium },
  { engine: "webkit", device: devices["Desktop Safari"], launchOptions: {} },
] as const;

/**
 * One `wrangler dev` of the built app (cloudflare/worker.ts) on a port and a local storage folder of its own. Its
 * Sentry address is the stand-in's and its PostHog key a made-up one, so no journey reaches either service. Double
 * quotes, because Windows' cmd.exe passes single ones on to the app.
 */
const app = (port: number, state: string) =>
  `pnpm exec wrangler dev cloudflare/worker.ts --local --port ${port} --persist-to .wrangler/${state}` +
  ` --var JOBS_SECRET:local-journeys-only --var PLAY_PASS_SECRET:${LOCAL_PASS_SECRET} --var "GAME_ADDRESS_PATTERN:http://localhost:${GAMES_PORT}/{name}"` +
  ` --var SITE_ORIGIN:http://localhost:${port}` +
  ` --var SENTRY_DSN:${STAND_IN_SENTRY_DSN} --var PUBLIC_POSTHOG_KEY:${STAND_IN_POSTHOG_KEY}`;

export default defineConfig({
  testDir: ".",
  testMatch: "**/*.pw.ts",
  fullyParallel: true,
  retries: 0,
  forbidOnly: true,
  timeout: WAIT_BUDGET_MS * 12,
  expect: { timeout: WAIT_BUDGET_MS },
  reporter: process.env.CI ? [["list"], ["github"]] : "list",
  use: { baseURL: "http://localhost:4173", trace: "off", actionTimeout: WAIT_BUDGET_MS },
  webServer: [
    {
      // The stand-in Sentry the apps report to (tests/support/stand-in-sentry.ts).
      command: `node tests/support/stand-in-sentry.ts ${STAND_IN_SENTRY_PORT}`,
      url: `http://127.0.0.1:${STAND_IN_SENTRY_PORT}/seen`,
      cwd: ROOT,
      reuseExistingServer: !process.env.CI,
      timeout: WAIT_BUDGET_MS * 4,
    },
    {
      // The database is migrated first, as the deploy does, then the app is built and served.
      command: `pnpm exec prisma migrate deploy && pnpm build:app && node tests/support/local-bucket.ts && ${app(4173, "journeys")}`,
      url: "http://localhost:4173/health",
      cwd: ROOT,
      reuseExistingServer: !process.env.CI,
      timeout: WAIT_BUDGET_MS * 18,
      env: {
        DATABASE_URL: DATABASE,
        DIRECT_DATABASE_URL: DATABASE,
        // Where `wrangler dev` points the Worker's Hyperdrive binding: the journeys' own database, and no other.
        CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE: DATABASE,
      },
    },
    {
      // The app seeds the shared local bucket before this separate origin opens it.
      command: "node tests/support/when-up.ts http://localhost:4173/health && node tests/support/games-gate.ts",
      url: `http://localhost:${GAMES_PORT}/__ruken/health`,
      cwd: ROOT,
      reuseExistingServer: !process.env.CI,
      timeout: WAIT_BUDGET_MS * 24,
    },
    {
      // The same build, over a database that is down. It starts once the first is up, so it never builds at once with it.
      command: `node tests/support/when-up.ts http://localhost:4173/health && ${app(4174, "journeys-no-db")}`,
      url: "http://localhost:4174/",
      cwd: ROOT,
      reuseExistingServer: !process.env.CI,
      timeout: WAIT_BUDGET_MS * 24,
      env: { CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE: NO_DATABASE },
    },
    {
      // The same build, over a database that takes the connection and never answers.
      command: `node tests/support/when-up.ts http://localhost:4174/ && node tests/support/silent-db.ts 4175 ${app(4176, "journeys-silent-db")}`,
      url: "http://localhost:4176/",
      cwd: ROOT,
      reuseExistingServer: !process.env.CI,
      timeout: WAIT_BUDGET_MS * 30,
      env: { CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE: SILENT_DATABASE },
    },
    {
      // The same build, over books of its own: what staff press there changes no other journey's money (tests/support/own-books.ts).
      // It is invite only too, as in the private beta. Everyone in the money journeys has an account, so only private-beta.pw.ts notices.
      command: `node tests/support/when-up.ts http://localhost:4173/health && node tests/support/books-database.ts && pnpm exec prisma migrate deploy && ${app(BOOKS_PORT, "journeys-books")} --var INVITE_ONLY:yes`,
      url: `${BOOKS_ORIGIN}/health`,
      cwd: ROOT,
      reuseExistingServer: !process.env.CI,
      timeout: WAIT_BUDGET_MS * 30,
      env: {
        DATABASE_URL: BOOKS_DATABASE,
        DIRECT_DATABASE_URL: BOOKS_DATABASE,
        CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE: BOOKS_DATABASE,
      },
    },
  ],
  projects: [
    ...engines.flatMap(({ engine, device, launchOptions }) =>
      Object.entries(LAYOUTS).map(([layout, size]) => ({
        name: `${engine} ${layout}`,
        testIgnore: "site/*-budget.pw.ts",
        use: { ...device, ...size, launchOptions },
      })),
    ),
    {
      name: "chromium site",
      testMatch: "site/*-budget.pw.ts",
      use: { ...devices["Desktop Chrome"], ...LAYOUTS.phone, launchOptions: chromium },
    },
  ],
});
