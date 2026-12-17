import { expect, test, type Page } from "@playwright/test";
import { openApp } from "../support/phone.ts";
import { waitForState } from "../support/wait.ts";

const feed = (page: Page) => page.locator("[data-feed]");
const ids = (page: Page) => page.locator("[data-id]").evaluateAll((nodes) => nodes.map((n) => n.getAttribute("data-id")));
async function last(page: Page) {
  await page.locator("[data-moving]").evaluate((el) => el.scrollTo({ top: el.scrollHeight, behavior: "instant" }));
}
test("repeated pages never reorder the list and Watch them again resets it", async ({ page }) => {
  await openApp(page, "/feed");
  await waitForState(feed(page), "ready");
  const before = await ids(page);
  expect(before.length).toBeGreaterThan(1);
  await last(page);
  await waitForState(feed(page), "end");
  expect(await ids(page)).toEqual(before);
  await page.getByRole("button", { name: "Watch them again" }).click();
  await waitForState(feed(page), "ready");
  await waitForState(page.locator("[data-current=true] .clip"), "playing");
  await expect(page.locator("[data-id]").first()).toHaveAttribute("data-current", "true");
});
test("going offline keeps clips and retry resumes at the end", async ({ page, context }) => {
  await openApp(page, "/feed");
  await waitForState(page.locator("[data-current=true] .clip"), "playing");
  const before = await ids(page);
  await context.setOffline(true);
  await waitForState(feed(page), "offline");
  expect(await ids(page)).toEqual(before);
  await expect(page.getByRole("alert")).toHaveCount(0);
  await last(page);
  await expect(page.getByRole("heading", { name: "No connection" })).toBeVisible();
  await context.setOffline(false);
  await page.getByRole("button", { name: "Try again" }).click();
  await waitForState(feed(page), "end");
});
test("leaving during pagination returns to a ready feed", async ({ page }) => {
  await openApp(page, "/feed");
  await waitForState(feed(page), "ready");
  await page.route("**/api/feed?*", () => {});
  await last(page);
  await waitForState(feed(page), "loadingMore");
  await page.getByRole("button", { name: "Search" }).click();
  await expect(page.getByRole("searchbox")).toBeVisible();
  await page.goBack();
  await waitForState(feed(page), "ready");
});
test("a slow first page shows loading, failure and a working retry", async ({ page }) => {
  await page.goto("http://localhost:4176/feed", { waitUntil: "commit" });
  await waitForState(feed(page), "loading");
  await waitForState(page.locator("[data-page]"), "ready");
  await waitForState(feed(page), "failed");
  await page.route("**/feed/**", async (route) => {
    const response = await route.fetch({ url: route.request().url().replace(":4176/", ":4173/") });
    await route.fulfill({ response });
  });
  await page.getByRole("button", { name: "Try again" }).click();
  await waitForState(feed(page), "ready");
});
test("failed pagination retries without replacing a shown clip", async ({ page }) => {
  await openApp(page, "/feed");
  await waitForState(feed(page), "ready");
  const before = await ids(page);
  await page.route("**/api/feed?*", (r) => r.fulfill({ status: 503 }), { times: 1 });
  await last(page);
  await waitForState(feed(page), "moreFailed");
  await page.getByRole("button", { name: "Try again" }).click();
  await waitForState(feed(page), "end");
  expect(await ids(page)).toEqual(before);
});
