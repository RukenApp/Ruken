// The computer app's two screens about a version that is behind.
import { expect, test, type Page } from "@playwright/test";
import { words as w } from "../../src/lib/words/app/en.ts";
import { storyHasSettled, storyPath } from "./support/story.ts";

async function open(page: Page, story: string) {
  await page.addInitScript(() => {
    window.open = (...given) => {
      document.documentElement.dataset.opened = given.join(" ");
      return null;
    };
  });
  await page.goto(storyPath("app-version--" + story));
  await storyHasSettled(page);
}
const opened = (page: Page) => expect(page.locator("html")).toHaveAttribute("data-opened", /\/apps _blank noopener$/);

test("a new version opens Get the apps in their own browser, and Not now lasts while Ruken is open", async ({
  page,
}) => {
  await open(page, "a-new-version-is-ready");
  const card = page.getByRole("dialog", { name: w.newer.title });
  await card.getByRole("button", { name: w.openSite }).click();
  await opened(page);
  await expect(card).toBeVisible();
  await card.getByRole("button", { name: w.newer.later }).click();
  await expect(card).toHaveCount(0);
  await page.getByRole("button", { name: "Go somewhere and back" }).click();
  await expect(page.locator("[data-times='2']")).toBeVisible();
  await expect(card).toHaveCount(0);
});

test("a version that is too old can't be closed", async ({ page }) => {
  await open(page, "this-version-is-too-old");
  const whole = page.getByRole("dialog", { name: w.tooOld.title });
  for (let press = 0; press < 3; press++) await page.keyboard.press("Escape");
  await expect(whole).toBeVisible();
  await expect(whole.getByRole("button")).toHaveCount(1);
  await whole.getByRole("button", { name: w.openSite }).click();
  await opened(page);
  await expect(whole).toBeVisible();
});
