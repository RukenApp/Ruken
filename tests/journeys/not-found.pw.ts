// An address that goes nowhere (spec slice 1, criterion 5; the drunk-grandma test): the server still answers 404, and
// the page says so in plain words from the words file, with one big way on, to the feed. A visitor sees it in the public
// pages' frame and a member in the app's. Every layout.
import { expect, test, type Page } from "@playwright/test";
import { words } from "../../src/lib/words/en.ts";
import { heightProblems, layoutProblems } from "../support/layout.ts";
import { pageRoot, presetConsent } from "../support/phone.ts";
import { player } from "../support/playing.ts";
import { waitForState } from "../support/wait.ts";

const home = (page: Page) => page.getByRole("button", { name: words.notFound.home });
// The first could be a maker's address without the @, so it is looked up before it is called wrong.
const WRONG = ["/no-such-place", "/no/such/place", "/help-me/please"];

async function openWrong(page: Page, path: string) {
  await presetConsent(page);
  const answer = await page.goto(path);
  expect(answer?.status(), path).toBe(404);
  expect(answer?.headers()["cache-control"], path).toBe("no-store");
  await waitForState(pageRoot(page), "ready");
  await expect(page.getByRole("heading", { level: 1 }), path).toHaveText([words.notFound.title]);
  await expect(page.getByText(words.notFound.line)).toBeVisible();
  await expect(page.getByText("Not Found")).toHaveCount(0);
  await expect(page.locator("main")).toHaveCount(1);
  expect(await layoutProblems(page), path).toEqual([]);
}

async function goHome(page: Page) {
  await home(page).click();
  await expect(page).toHaveURL(/\/feed$/);
  await waitForState(pageRoot(page), "ready");
  await expect(page.getByRole("navigation", { name: words.menu.label }).getByRole("button", { name: words.menu.feed })).toHaveAttribute(
    "aria-current",
    "page",
  );
}

test("a wrong address says there is nothing here, keeps its 404, and goes to the feed", async ({ page }) => {
  for (const path of WRONG) {
    await openWrong(page, path);
    await expect(page.locator("main > [data-public-frame]")).toHaveCount(1);
    await expect(page.locator("nav.menu")).toHaveCount(0);
    await expect(home(page)).toBeInViewport({ ratio: 1 });
  }
  await goHome(page);
});

test("a wrong address keeps a member in the app, with its menu", async ({ page }) => {
  const account = await player(page);
  try {
    for (const path of WRONG) {
      await openWrong(page, path);
      await expect(page.locator("[data-public-frame]")).toHaveCount(0);
      await expect(page.locator("nav.menu")).toBeVisible();
      expect(await heightProblems(page, "main"), path).toEqual([]);
    }
    await goHome(page);
  } finally {
    await account.cleanup();
  }
});

test("a form sent to a wrong address gets a 404 too", async ({ page, baseURL }) => {
  const answer = await page.request.post("/no/such/place", { form: { name: "x" }, headers: { origin: baseURL! } });
  expect(answer.status()).toBe(404);
});
