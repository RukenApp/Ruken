// Get the apps with files to give out, whatever Ruken gives out today, and what only the browser can tell: an iPad, and Ruken's own apps.
import { expect, test } from "@playwright/test";
import { words as w } from "../../src/lib/words/apps/en.ts";
import { storyHasSettled, storyPath } from "./support/story.ts";

for (const [system, file] of [
  ["mac", "Ruken-mac.dmg"],
  ["windows", "Ruken-windows.exe"],
  ["linux", "Ruken-linux.deb"],
  ["android", "Ruken-android.apk"],
] as const)
  test(`${system} has one blue button, for its own file, and its own steps`, async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(navigator, "maxTouchPoints", { value: 0 }));
    await page.goto(storyPath(`pages-apps--${system}`));
    await storyHasSettled(page);
    const main = page.locator("#the-page a.main");
    await expect(main).toHaveCount(1);
    await expect(main).toHaveText(w.download);
    await expect(main).toHaveAttribute("href", new RegExp(`/apps/get/${file}$`));
    await expect(page.locator("#the-page ol b")).toHaveText(w.systems[system].steps.map(({ title }) => title));
    await expect(page.locator("#the-page ul a")).toHaveCount(4);
  });

test("an iPhone gets the Home Screen's steps and nothing to download", async ({ page }) => {
  await page.goto(storyPath("pages-apps--i-phone"));
  await storyHasSettled(page);
  await expect(page.locator("#the-page a[download]")).toHaveCount(0);
  await expect(page.locator("#the-page ol b")).toHaveText(w.systems.iphone.steps.map(({ title }) => title));
});

test("an iPad, which says it is a Mac, gets the Home Screen's steps", async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, "maxTouchPoints", { value: 5 }));
  await page.goto(storyPath("pages-apps--mac"));
  await storyHasSettled(page);
  await expect(page.locator("[data-apps]")).toHaveAttribute("data-apps", "iphone");
  await expect(page.locator("#the-page a[download]")).toHaveCount(0);
});

test("inside Ruken's own app there is nothing to download", async ({ page }) => {
  await page.addInitScript(() => {
    (window as { rukenApp?: object }).rukenApp = { kind: "phone", system: "android", version: "0.1.0" };
  });
  await page.goto(storyPath("pages-apps--android"));
  await storyHasSettled(page);
  await expect(page.locator("[data-apps]")).toHaveAttribute("data-apps", "in-app");
  await expect(page.getByRole("heading", { name: w.inApp.title })).toBeVisible();
  await expect(page.locator("#the-page a[download]")).toHaveCount(0);
});

test("a device with no file yet is sent to its browser", async ({ page }) => {
  await page.goto(storyPath("pages-apps--no-file-for-this-device-yet"));
  await storyHasSettled(page);
  await expect(page.getByText(w.notYet)).toBeVisible();
  await expect(page.locator("#the-page a.main")).toHaveText(w.play);
  await expect(page.locator("#the-page a.main")).toHaveAttribute("href", /\/feed$/);
});

test("an iPad that looked at another device and came back still gets the Home Screen's steps", async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, "maxTouchPoints", { value: 5 }));
  await page.goto(storyPath("pages-apps--picked-first-then-not"));
  await storyHasSettled(page);
  await expect(page.locator("[data-apps]")).toHaveAttribute("data-apps", "windows");
  await page.getByRole("button", { name: "Go back" }).click();
  await expect(page.locator("[data-apps]")).toHaveAttribute("data-apps", "iphone");
});

test("a big Android tablet, which says it is Linux, picks its device itself", async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, "maxTouchPoints", { value: 5 }));
  await page.goto(storyPath("pages-apps--linux"));
  await storyHasSettled(page);
  await expect(page.locator("[data-apps]")).toHaveAttribute("data-apps", "pick");
  await expect(page.locator("#the-page a[download]")).toHaveCount(0);
  await expect(page.locator("#the-page ul a")).toHaveCount(5);
});
