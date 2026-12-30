import { expect } from "@playwright/test";
import { test } from "./member-test.ts";
import { player } from "../../support/feed-actions.ts";
import { openApp } from "../../support/phone.ts";
import { waitForState } from "../../support/wait.ts";
import { checkPage } from "../inbox/check-page.ts";

test("a member's page shows their reposts and reviews", async ({ page }) => {
  await openApp(page, "/@test-player-one");
  const top = page.locator("[data-maker-page]");
  await waitForState(top, "ready");
  await expect(top).toHaveAttribute("data-privacy", "open");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex");
  for (const tab of ["Reposts", "Reviews"]) {
    await page.getByRole("tab", { name: tab }).click();
    const panel = top.locator('[data-person-tab="' + tab.toLowerCase() + '"]');
    await waitForState(panel, "ready");
    await expect(panel.getByRole("link").first()).toBeVisible();
    await expect(panel.locator('[href="/g/test-night"]')).toHaveCount(0);
    await checkPage(page);
  }
});

test("only you see your page until you put it up", async ({ page, request }, info) => {
  const { db, id, finish } = await player(page, info, "764");
  const handle = "fern-" + id.slice(0, 8);
  const path = "/@" + handle;
  try {
    await db.makerPage.create({ data: { userId: id, name: "Fern", handle, listed: false } });
    expect((await request.get(path)).status()).toBe(404);
    await openApp(page, path);
    const top = page.locator("[data-maker-page]");
    await expect(top).toHaveAttribute("data-relation", "self");
    await expect(top).toHaveAttribute("data-privacy", "hidden");
    // Your own page opens at what only you see, with the lists others see beside it.
    await waitForState(top.locator('[data-you="home"]'), "empty");
    await page.getByRole("tab", { name: "Reposts" }).click();
    await waitForState(top.locator('[data-person-tab="reposts"]'), "empty");
    await checkPage(page);
    await page.getByRole("button", { name: "Put my page up" }).click();
    await expect(page).toHaveURL("/make/page");
    expect((await request.get(path)).status()).toBe(200);
  } finally {
    await finish();
  }
});
