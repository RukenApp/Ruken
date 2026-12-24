import { expect, test } from "@playwright/test";
import { countScript } from "../../support/first-load.ts";
import { signInAs } from "../../support/seeded.ts";
import { waitForState } from "../../support/wait.ts";

/** The most script Money may bring over the Studio's home (Slice 10 spec, Budgets). Never raise it. */
const MONEY_OVER_STUDIO = 20_000;

test("Money's script stays within its limit over the Studio's home", async ({ browser }) => {
  // Each page in a browser of its own, so neither has the other's files already.
  async function bytesOf(path: string, ready: string, state: string) {
    const context = await browser.newContext(), page = await context.newPage(), lantern = await signInAs(page, "lantern");
    try {
      const script = countScript(page);
      await page.goto("http://localhost:4173" + path);
      if (state) await waitForState(page.locator(ready), state);
      else await expect(page.locator(ready)).toHaveAttribute("data-pay", "ready");
      return await script();
    } finally {
      await lantern.out();
      await context.close();
    }
  }
  const studio = await bytesOf("/studio", "#home", "ready"), money = await bytesOf("/studio/money", '[data-money="page"]', "");
  console.log({ page: "/studio/money", studio, money, over: money - studio });
  expect(studio).toBeGreaterThan(0);
  expect(money - studio).toBeLessThanOrEqual(MONEY_OVER_STUDIO);
});
