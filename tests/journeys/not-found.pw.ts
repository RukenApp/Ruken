// An address that goes nowhere (spec slice 1, criterion 5; the drunk-grandma test): the server still answers 404, and
// the page says so in plain words from the words file, with one big way on, to the feed. Every layout.
import { expect, test } from "@playwright/test";
import { words } from "../../src/lib/words/en.ts";
import { heightProblems, layoutProblems } from "../support/layout.ts";
import { pageRoot, presetConsent } from "../support/phone.ts";
import { waitForState } from "../support/wait.ts";

test("a wrong address says there is nothing here, keeps its 404, and goes to the feed", async ({ page }) => {
  await presetConsent(page);
  const answer = await page.goto("/no-such-place");
  expect(answer?.status()).toBe(404);
  await waitForState(pageRoot(page), "ready");
  await expect(page.getByRole("heading", { level: 1, name: words.notFound.title })).toBeVisible();
  await expect(page.getByText(words.notFound.line)).toBeVisible();
  await expect(page.getByText("Not Found")).toHaveCount(0);
  expect(await heightProblems(page, "main")).toEqual([]);
  expect(await layoutProblems(page)).toEqual([]);
  await expect(page.locator("main")).toHaveCount(1);

  const home = page.getByRole("button", { name: words.notFound.home });
  await expect(home).toBeVisible();
  await home.click();
  await expect(page).toHaveURL(/\/feed$/);
  await waitForState(pageRoot(page), "ready");
  await expect(page.getByRole("navigation", { name: words.menu.label }).getByRole("button", { name: words.menu.feed })).toHaveAttribute(
    "aria-current",
    "page",
  );
});
