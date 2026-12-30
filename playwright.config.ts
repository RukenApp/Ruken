// The catalogue test: every story of the built catalogue (`pnpm build`) in a real browser. CI runs Chromium
// and WebKit on Linux; run WebKit on a Mac before merging a screen change. One wait budget for the suite, set here.
import { defineConfig, devices } from "@playwright/test";
import { WAIT_BUDGET_MS } from "./src/lib/machines/budget.ts";

export default defineConfig({
  testDir: "tests/stories",
  testMatch: "**/*.pw.ts",
  fullyParallel: true,
  retries: 0,
  forbidOnly: true,
  timeout: WAIT_BUDGET_MS * 12,
  expect: { timeout: WAIT_BUDGET_MS },
  reporter: process.env.CI ? [["list"], ["github"]] : "list",
  use: { baseURL: "http://localhost:6007", trace: "off", actionTimeout: WAIT_BUDGET_MS },
  webServer: {
    command: "node scripts/serve-catalogue.ts",
    url: "http://localhost:6007/index.json",
    reuseExistingServer: !process.env.CI,
  },
  projects: [
    // A cloud container brings its own Chromium build (PW_CHROMIUM names it); CI uses the image's.
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        launchOptions: process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {},
      },
    },
    { name: "webkit", testIgnore: "long-words.pw.ts", use: { ...devices["Desktop Safari"] } },
  ],
});
