// Signed in while the database is down or never answers (playwright.config.ts runs the same build over both). Ruken can't
// say who asks, so it says the page didn't load; it never shows a bare error, and never takes them for a stranger.
import { expect, test, type Page } from "@playwright/test";
import { WAIT_BUDGET_MS } from "../../src/lib/machines/budget.ts";
import type { WordsShape } from "../../src/lib/words/index.ts";
import { words as en } from "../../src/lib/words/en.ts";
import { words as es } from "../../src/lib/words/es.ts";
import { layoutProblems } from "../support/layout.ts";
import { presetConsent } from "../support/phone.ts";
import { player } from "../support/playing.ts";

const DOWN = "http://localhost:4174",
  SILENT = "http://localhost:4176";
// Leave room for the answer after the database's own budget ends.
test.use({ actionTimeout: WAIT_BUDGET_MS * 2 });
const title = (page: Page, words: WordsShape = en) =>
  page.getByRole("heading", { level: 1, name: words.pageBroke.title });

async function comesBack(page: Page, app: string) {
  await presetConsent(page);
  await player(page);
  const answer = await page.goto(app + "/settings");
  expect(answer?.status()).toBe(503);
  expect(answer?.headers()["cache-control"]).toBe("private, no-store");
  await expect(title(page)).toBeVisible();
  await expect(page.getByText(en.pageBroke.line)).toBeVisible();
  expect(await layoutProblems(page)).toEqual([]);
  // The database is back: the same address, over the one that works.
  await page.route(app + "/settings", async route => {
    await route.fulfill({ response: await route.fetch({ url: "http://localhost:4173/settings" }) });
  });
  await page.getByRole("link", { name: en.common.tryAgain }).click();
  await expect(title(page)).toHaveCount(0);
  await expect(page.locator("main")).toHaveCount(1);
}

test("signed in while the database is down, a page says it didn't load and Try again brings it back", async ({
  page,
}) => {
  await comesBack(page, DOWN);
});

test("signed in while the database never answers, a page says it didn't load and Try again brings it back", async ({
  page,
}) => {
  await comesBack(page, SILENT);
});

test("signed in while the database is down, the page speaks their language", async ({ browser }) => {
  const context = await browser.newContext({ locale: "es-ES" });
  const page = await context.newPage();
  await player(page);
  await page.goto(DOWN + "/settings");
  await expect(title(page, es)).toBeVisible();
  await expect(page.getByRole("link", { name: es.common.tryAgain })).toBeVisible();
  await context.close();
});

test("signed in while the database is down, what needs no account still answers, and signing out works", async ({
  page,
}) => {
  await presetConsent(page);
  await player(page);
  const { request } = page.context();
  expect((await request.get(DOWN + "/terms")).status()).toBe(200);
  expect(await (await request.get(DOWN + "/health")).json()).toEqual({ ok: false, db: "failed" });
  const api = await request.get(DOWN + "/api/feed");
  expect(api.status()).toBe(503);
  expect(await api.json()).toEqual({ message: "unavailable" });
  const out = await request.post(DOWN + "/sign-out", { headers: { origin: DOWN }, maxRedirects: 0 });
  expect(out.status()).toBe(303);
  expect((await page.context().cookies()).filter(cookie => cookie.name === "rk_session")).toEqual([]);
});
