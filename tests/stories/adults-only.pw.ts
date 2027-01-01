// While Ruken is 18+ (docs/adults-only.md): what the sign-up card asks, and the one page of someone younger.
import { expect, test, type Page } from "@playwright/test";
import { words as settingsWords } from "../../src/lib/words/settings/en.ts";
import { words as locked } from "../../src/lib/words/locked/en.ts";
import { words as site } from "../../src/lib/words/site/en.ts";
import { storyHasSettled, storyPath } from "./support/story.ts";

const SIZES = [
  [360, 640],
  [844, 390],
  [667, 330],
  [1440, 900],
] as const;
async function open(page: Page, story: string, [width, height]: readonly [number, number] = SIZES[3]) {
  await page.setViewportSize({ width, height });
  await page.goto(storyPath(story));
  await storyHasSettled(page);
}

for (const story of ["signup-adults-only", "signup-adults-only-in-canada"])
  test(`the sign-up card asks for 18 and for no province: ${story}`, async ({ page }) => {
    await open(page, "accounts-gettinginsheets--" + story);
    const card = page.getByRole("dialog");
    await expect(card.getByText(/You need to be 18 or older\./)).toBeVisible();
    await expect(card.getByRole("button", { name: /^(State|Province)/ })).toHaveCount(0);
  });

for (const size of SIZES)
  test(`the locked page says when it opens, with every button in view, at ${size.join("x")}`, async ({ page }) => {
    await open(page, "pages-pages--locked-page", size);
    await expect(page.getByRole("heading", { name: locked.title })).toBeInViewport({ ratio: 1 });
    await expect(page.getByText(locked.opens("March 1, 2028"))).toBeInViewport({ ratio: 1 });
    for (const name of [locked.download, site.held.signOut, settingsWords.delete])
      await expect(page.getByRole("button", { name, exact: true })).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
  });

test("the locked page keeps its buttons whole at 400% zoom", async ({ page }) => {
  await open(page, "pages-pages--locked-page", [320, 256]);
  const buttons = page.locator("[data-locked] .actions").getByRole("button");
  const boxes = await buttons.evaluateAll(all => all.map(el => [el.getBoundingClientRect().width, el.scrollWidth]));
  expect(boxes).toHaveLength(3);
  for (const [width, needs] of boxes) {
    expect(width).toBeGreaterThan(200);
    expect(needs).toBeLessThanOrEqual(Math.ceil(width!));
  }
});

test("the locked page names no day when the age isn't known", async ({ page }) => {
  await open(page, "pages-pages--locked-page-age-not-known", SIZES[0]);
  await expect(page.getByText(locked.kept)).toBeVisible();
  await expect(page.locator("[data-locked]")).not.toContainText("opens again");
});
