import { expect, test } from "@playwright/test";
import { countScript } from "../../support/first-load.ts";
import { signInAs } from "../../support/seeded.ts";
import { waitForState } from "../../support/wait.ts";

/** The most script Money, or one of its statements, may bring over the Studio's home (Slice 10 spec, Budgets). Never raise it. */
const MONEY_OVER_STUDIO = 20_000;

test("Money's script stays within its limit over the Studio's home", async ({ browser }) => {
  // Each page in a browser of its own, so neither has the other's files already.
  async function bytesOf(path: string, ready: string, state: string, opens?: string) {
    const context = await browser.newContext(),
      page = await context.newPage(),
      lantern = await signInAs(page, "lantern");
    try {
      // The address of a statement is asked for, so nothing of the page it's on is loaded.
      const at = opens
        ? /\/studio\/money\/statements\/[a-z0-9]+/.exec(
            await (await page.request.get("http://localhost:4173" + opens)).text(),
          )![0]
        : path;
      const script = countScript(page);
      await page.goto("http://localhost:4173" + at);
      if (state) await waitForState(page.locator(ready), state);
      else await expect(page.locator(ready)).toHaveAttribute("data-pay", "ready");
      return await script();
    } finally {
      await lantern.out();
      await context.close();
    }
  }
  const studio = await bytesOf("/studio", "#home", "ready"),
    money = await bytesOf("/studio/money", '[data-money="page"]', "");
  const statement = await bytesOf("", "[data-statement]", "ready", "/studio/money");
  console.log({
    page: "/studio/money",
    studio,
    money,
    over: money - studio,
    statement,
    statementOver: statement - studio,
  });
  expect(studio).toBeGreaterThan(0);
  expect(money - studio).toBeLessThanOrEqual(MONEY_OVER_STUDIO);
  expect(statement - studio).toBeLessThanOrEqual(MONEY_OVER_STUDIO);
});
