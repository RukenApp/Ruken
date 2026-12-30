// Get the apps in the built app (site.html #apps), at every layout. Every device's own page is in tests/stories/apps.pw.ts.
import { expect, test, type Page } from "@playwright/test";
import { downloads } from "../../src/features/pages/apps/downloads.ts";
import { words as w } from "../../src/lib/words/apps/en.ts";
import { words as app } from "../../src/lib/words/app/en.ts";
import { words as frame } from "../../src/lib/words/public/en.ts";
import { layoutProblems } from "../support/layout.ts";
import { openApp } from "../support/phone.ts";
import { pageHasSettled } from "../support/wait.ts";

const body = (page: Page) => page.locator("#the-page");

test("a stranger goes from Home to Get the apps, and picks another device", async ({ page }) => {
  await openApp(page, "/");
  await body(page).getByRole("link", { name: frame.home.apps.title, exact: true }).click();
  await expect(page).toHaveURL("/apps");
  await expect(page).toHaveTitle(w.title);
  await expect(page.getByRole("heading", { level: 1, name: w.headline })).toBeVisible();
  for (const system of ["android", "iphone"] as const) {
    await body(page).getByRole("link", { name: w.systems[system].name, exact: true }).click();
    await expect(page).toHaveURL("/apps?for=" + system);
    await expect(body(page).getByRole("heading", { name: w.systems[system].name, exact: true })).toBeVisible();
    await expect(body(page).getByRole("link", { name: w.systems[system].name, exact: true })).toHaveCount(0);
  }
  await expect(body(page).locator("ol b")).toHaveText(w.systems.iphone.steps.map(({ title }) => title));
});

test("only a listed file has an address, and it comes as a file to keep", async ({ page }) => {
  for (const name of ["Ruken-nothing.exe", "constructor", "..%2FRuken-mac.dmg"])
    expect((await page.request.get("/apps/get/" + name)).status(), name).toBe(404);
  for (const { file } of Object.values(downloads)) {
    const answer = await page.request.get("/apps/get/" + file);
    expect(answer.status(), file).toBe(200);
    expect(answer.headers()["content-disposition"]).toBe(`attachment; filename="${file}"`);
    expect(answer.headers()["content-type"]).toBe("application/octet-stream");
    expect(answer.headers()["x-content-type-options"]).toBe("nosniff");
  }
});

test("Get the apps fits every size, and a phone with words at twice their size", async ({ page }) => {
  for (const path of ["/apps?for=mac", "/apps?for=windows", "/apps?for=iphone"]) {
    await openApp(page, path);
    await pageHasSettled(page);
    expect(await layoutProblems(page), path).toEqual([]);
  }
  await page.setViewportSize({ width: 360, height: 640 });
  await page.addStyleTag({ content: "html { font-size: 200% !important }" });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
  ).toBeLessThanOrEqual(0);
});

test("a computer app that is too old goes no further than the feed, and a browser is never asked", async ({ page }) => {
  const whole = page.getByRole("dialog", { name: app.tooOld.title });
  await openApp(page, "/feed");
  await pageHasSettled(page);
  await expect(whole).toHaveCount(0);
  await page.addInitScript(() => {
    Object.assign(window, { rukenApp: Object.freeze({ kind: "computer", system: "mac", version: "0.0.9" }) });
  });
  await openApp(page, "/feed");
  await expect(whole.getByRole("button", { name: app.openSite })).toBeVisible();
});
