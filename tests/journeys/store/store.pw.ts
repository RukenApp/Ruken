import { expect, test, type Page } from "@playwright/test";
import { checkPage } from "../inbox/check-page.ts";
import { PAD, plugInPad, pressPad, walkTo } from "../../support/pad.ts";
import { openApp, tabKey } from "../../support/phone.ts";
import { waitForState } from "../../support/wait.ts";

const game = "/g/test-store-frog";
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const extra = (page: Page, name: string) =>
  page.locator('[data-store="page"]').getByRole("article", { name, exact: true });

test("a game's extras and season pass show with their prices", async ({ page }) => {
  await plugInPad(page);
  await openApp(page, game);
  const tile = page.locator('[data-store="tile"]');
  await waitForState(tile, "ready");
  await expect(tile).toContainText("Season pass");
  await expect(tile).toContainText("Until December 31, 2099");
  await expect(button(page, "Buy Season 2 pass · $4.99")).toBeVisible();
  await checkPage(page);

  // A gamepad opens the whole store, and B goes back to the game.
  const all = button(page, "All 4 extras");
  await walkTo(page, all);
  await pressPad(page, PAD.a);
  const store = page.locator('[data-store="page"]');
  await waitForState(store, "ready");
  await expect(page).toHaveURL(game + "/store");
  await expect(store).toContainText("Pay once. It never renews, and it's yours to keep.");
  await expect(store).toContainText("Extras can't be refunded, so check before you buy.");
  await expect(extra(page, "Frog Island").getByRole("button")).toHaveText("Buy · $2.99");
  await expect(extra(page, "Party hats").getByRole("button")).toHaveText("Buy · $1.99");
  // Its maker took this one out of the store.
  await expect(store).not.toContainText("Rain levels");
  await checkPage(page);
  await pressPad(page, PAD.b);
  await waitForState(tile, "ready");

  // The keyboard does the same.
  await all.focus();
  await page.keyboard.press("Enter");
  await waitForState(store, "ready");
  const pass = button(page, "Buy Season 2 pass · $4.99");
  for (let i = 0; i < 12 && !(await pass.evaluate(one => one === document.activeElement)); i++)
    await page.keyboard.press(tabKey(page));
  await expect(pass).toBeFocused();
  await page.keyboard.press("Escape");
  await waitForState(tile, "ready");
});

test("a season that ended says so", async ({ page }) => {
  await openApp(page, game + "/store");
  const season = extra(page, "Season 1 pass");
  await expect(season).toHaveAttribute("data-extra", "season-over");
  await expect(season).toContainText("This season is over. Everyone who bought it keeps every level.");
  await expect(season.getByRole("button")).toHaveCount(0);
});

test("a game with nothing to sell has no store on its page", async ({ page }) => {
  await openApp(page, "/g/test-orbit-hop");
  await waitForState(page.locator("[data-game-page]"), "ready");
  await expect(page.locator("[data-store]")).toHaveCount(0);
  await openApp(page, "/g/test-orbit-hop/store");
  const store = page.locator('[data-store="page"]');
  await waitForState(store, "none");
  await expect(store).toContainText("No extras yet");
});
