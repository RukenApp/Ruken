import { expect, test, type Page } from "@playwright/test";
import { player } from "../../support/feed-actions.ts";
import { openApp, pageRoot } from "../../support/phone.ts";
import { signInAs } from "../../support/seeded.ts";
import { waitForState } from "../../support/wait.ts";
import { checkPage } from "../inbox/check-page.ts";

// The seeded makers' money. Which day it comes on depends on today, so no journey asks for one.

const money = (page: Page) => page.locator('[data-money="page"]'), row = (page: Page) => page.locator('[data-money="row"]');

test("a maker sees what they earned and when it's paid", async ({ page }) => {
  const lantern = await signInAs(page, "lantern");
  try {
    await openApp(page, "/studio");
    await expect(row(page)).toContainText(/Money\s*\w+ so far: \$/);
    await row(page).click();
    await expect(page).toHaveURL(/\/studio\/money$/);
    await expect(money(page)).toHaveAttribute("data-pay", "ready");
    await waitForState(pageRoot(page), "ready");
    await expect(page.locator(".stat").first()).toContainText("$82.25");
    // October made this and waits for its statement.
    await expect(page.locator(".stat", { hasText: "October so far" })).toContainText("$62.23");
    await expect(page.locator("[data-statements] li")).toHaveText([/September 2026 · final\s*\$66\.84/, /August 2026 · final\s*\$74\.76/]);
    await expect(page.locator("[data-shares] li")).toHaveText([/You\s*60%/, /Test Wilhelmina Vandenberghe-Okonkwo-Lee\s*40%/]);
    await expect(page.locator("[data-held]")).toContainText("$2.71 waits while we look");
    await checkPage(page);
  } finally { await lantern.out(); }
});

test("someone who shares a studio's money sees the studio's and only their own pay", async ({ page }) => {
  const wilhelmina = await signInAs(page, "wilhelmina");
  try {
    await openApp(page, "/studio/money");
    await expect(page.locator(".stat").first()).toContainText("$54.83");
    await expect(page.locator("[data-statements] li").first()).toContainText("$66.84");
    expect(await page.content()).not.toContain("82.25");
    await checkPage(page);
  } finally { await wilhelmina.out(); }
});

test("a maker with nothing yet sees no money and nothing to fill in", async ({ page }, info) => {
  const { db, id, finish } = await player(page, info, "825"), publicId = Array.from({ length: 10 }, () => "abcdefghij"[Math.floor(Math.random() * 10)]).join("");
  try {
    // Before they make a game there is nothing here for them, and no way to it.
    expect((await page.goto("/studio/money"))!.status()).toBe(404);
    await openApp(page, "/studio");
    await expect(row(page)).toHaveCount(0);
    await db.game.create({ data: { publicId, slug: publicId, makerUserId: id, name: "A first game" } });
    await openApp(page, "/studio");
    await expect(row(page)).toContainText("No money yet");
    await row(page).click();
    await waitForState(money(page), "nothing");
    await waitForState(pageRoot(page), "ready");
    await expect(money(page)).toContainText("When members buy your extras or play your games, the money shows up here.");
    await expect(page.locator("[data-shares]")).toHaveAttribute("data-shares", "alone");
    await expect(money(page).locator("button, input, form")).toHaveCount(0);
    await checkPage(page);
  } finally {
    await db.game.deleteMany({ where: { makerUserId: id } });
    await finish();
  }
});
