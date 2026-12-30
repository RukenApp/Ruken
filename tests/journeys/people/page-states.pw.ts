import { expect } from "@playwright/test";
import { test } from "./member-test.ts";
import { openApp } from "../../support/phone.ts";
import { waitForState } from "../../support/wait.ts";
import { checkPage } from "../inbox/check-page.ts";

test("a page that didn't load offers Try again", async ({ page }) => {
  const path = "/@test-player-one";
  await page.route(
    path,
    async route => {
      const response = await route.fetch({ url: "http://localhost:4174" + path });
      await route.fulfill({ response });
    },
    { times: 1 },
  );
  await openApp(page, path);
  await waitForState(page.locator("[data-maker-page]"), "failed");
  await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
  await checkPage(page);
  await page.getByRole("button", { name: "Try again" }).click();
  await waitForState(page.locator("[data-maker-page]"), "ready");
  await expect(page.getByRole("heading", { name: "Test Player One" })).toBeVisible();
});

test("a page that is gone says so", async ({ page }) => {
  await openApp(page, "/@test-player-four");
  await waitForState(page.locator("[data-maker-page]"), "gone");
  await expect(page.getByText("This page isn't here")).toBeVisible();
  await checkPage(page);
});

test("a failed tab leaves the other list and the page usable", async ({ page }) => {
  await page.route("**/items?tab=reposts*", route => route.fulfill({ status: 503 }), { times: 1 });
  await openApp(page, "/@test-player-one");
  const reposts = page.locator('[data-person-tab="reposts"]');
  await waitForState(reposts, "failed");
  await expect(page.getByRole("heading", { name: "Test Player One" })).toBeVisible();
  const reviews = page.getByRole("tab", { name: "Reviews" });
  await page.getByRole("tab", { name: "Reposts" }).press("ArrowRight");
  await expect(reviews).toBeFocused();
  await expect(reviews).toHaveAttribute("aria-selected", "false");
  await page.keyboard.press("Enter");
  await expect(reviews).toHaveAttribute("aria-selected", "true");
  await waitForState(page.locator('[data-person-tab="reviews"]'), "ready");
  await page.getByRole("tab", { name: "Reposts" }).click();
  await reposts.getByRole("button", { name: "Try again" }).click();
  await waitForState(reposts, "ready");
});

test("a failed Show more keeps the first games and retries the same page", async ({ page }) => {
  const pending = Promise.withResolvers<void>();
  let tries = 0;
  await page.route("**/items?tab=reposts*", async route => {
    const offset = new URL(route.request().url()).searchParams.get("offset");
    if (offset === "0")
      return route.fulfill({ json: { items: [{ name: "First", slug: "first", poster: null }], next: 20 } });
    if (offset !== "20") return route.abort();
    if (++tries === 1) {
      await pending.promise;
      return route.fulfill({ status: 503 });
    }
    return route.fulfill({
      json: {
        items: [
          { name: "First", slug: "first", poster: null },
          { name: "Second", slug: "second", poster: null },
        ],
        next: null,
      },
    });
  });
  await openApp(page, "/@test-player-one");
  const reposts = page.locator('[data-person-tab="reposts"]');
  await waitForState(reposts, "ready");
  await reposts.getByRole("button", { name: "Show more" }).click();
  try {
    await waitForState(reposts, "more");
  } finally {
    pending.resolve();
  }
  await waitForState(reposts, "more-failed");
  await expect(reposts.getByRole("link", { name: "First" })).toBeVisible();
  await reposts.getByRole("button", { name: "Try again" }).click();
  await waitForState(reposts, "ready");
  await expect(reposts.getByRole("link")).toHaveCount(2);
  await expect(reposts.getByRole("link", { name: "Second" })).toBeVisible();
});
