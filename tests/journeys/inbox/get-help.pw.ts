import { expect, test } from "@playwright/test";
import { openApp } from "../../support/phone.ts";
import { waitForState } from "../../support/wait.ts";
import { checkPage } from "./check-page.ts";
import { member } from "./member.ts";

test("a player asks a maker for help", async ({ page }, info) => {
  const path = "/g/test-orbit-hop";
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const get = button("Get help from Test Maker Pixel");
  await openApp(page, path);
  await waitForState(page.locator("[data-game-page]"), "ready");
  await get.click();
  await expect(page.getByRole("dialog", { name: "Sign in first" })).toBeVisible();
  await page.getByRole("dialog").getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL("/sign-in?next=%2Fg%2Ftest-orbit-hop");
  const { db, userId, finish } = await member(page, info, "861");
  try {
    await openApp(page, path);
    await waitForState(page.locator("[data-game-page]"), "ready");
    await expect(page.getByRole("heading", { name: "Good to know" })).toBeVisible();
    await get.click();
    const card = page.locator("[data-help-card]");
    await waitForState(card, "topic");
    await expect(button("Pick what it's about")).toBeDisabled();
    await card.getByText("My save", { exact: true }).click();
    await waitForState(card, "words");
    await expect(button("Say what happened")).toBeDisabled();
    await card.getByRole("textbox").fill("My last level is missing.");
    await waitForState(card, "ready");
    const keys: string[] = [];
    await page.route("**/api/games/*/help", async route => {
      keys.push(route.request().headers()["idempotency-key"]!);
      if (keys.length === 1) return route.fulfill({ status: 409 });
      if (keys.length === 2) {
        const response = await route.fetch();
        expect(response.status()).toBe(201);
        return route.abort();
      }
      return route.continue();
    });
    await button("Send to Test Maker Pixel").click();
    await waitForState(card, "failed");
    await expect(card.getByRole("textbox")).toHaveValue("My last level is missing.");
    await page.getByRole("dialog").getByRole("button", { name: "Try again" }).click();
    await waitForState(card, "failed");
    await page.getByRole("dialog").getByRole("button", { name: "Try again" }).click();
    await waitForState(card, "sent");
    expect(keys[1]).not.toBe(keys[0]);
    expect(keys[2]).toBe(keys[1]);
    await expect(page.getByRole("dialog", { name: "Sent to Test Maker Pixel" })).toBeVisible();
    await button("Done").click();
    await get.click();
    await waitForState(page.locator("[data-help-thread]"), "sent");
    await expect(page).toHaveURL(/\/inbox\/help\/[a-z0-9]{24}$/);
    await expect(page).toHaveTitle(/Your question/);
    await expect(page.getByRole("heading", { name: "Your question" })).toBeVisible();
    await expect(page.getByText("My last level is missing.")).toBeVisible();
    await checkPage(page);
    await openApp(page, path);
    await get.click();
    await waitForState(page.locator("[data-help-thread]"), "sent");
  } finally {
    await db.helpThread.deleteMany({ where: { userId } });
    await finish();
  }
});
