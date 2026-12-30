// The public split page, where the catalogue test cannot see: which rows it has, and that long names fit at the four layouts.
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { LAYOUTS } from "../support/phone.ts";
import { checkAxe } from "../journeys/inbox/check-page.ts";
import { storyHasSettled, storyPath, type StoryEntry } from "./support/story.ts";

const { entries } = JSON.parse(readFileSync("storybook-static/index.json", "utf8")) as {
  entries: Record<string, StoryEntry>;
};
const stories = Object.values(entries).filter(entry => entry.title === "Pages/How a studio's money is shared");
const split = (page: Page) => page.locator("[data-split]");
async function open(page: Page, name: string) {
  await page.goto(storyPath(stories.find(story => story.name === name)!.id));
  await storyHasSettled(page);
}

for (const story of stories)
  test(`How a studio's money is shared / ${story.name}`, async ({ page }) => {
    await open(page, story.name);
    // It is there to be read: shares, never amounts, and nothing to press.
    await expect(split(page)).not.toContainText("$");
    await expect(split(page).locator("a, button")).toHaveCount(0);
    for (const { viewport } of Object.values(LAYOUTS)) {
      await page.setViewportSize(viewport);
      expect(
        await split(page)
          .locator("h1, h2, p, span, strong")
          .evaluateAll(all =>
            all
              .filter(one => {
                const { left, right } = one.getBoundingClientRect();
                return (
                  left < 0 ||
                  right > innerWidth + 1 ||
                  (one.scrollWidth > one.clientWidth + 1 && getComputedStyle(one).display !== "inline")
                );
              })
              .map(one => one.textContent),
          ),
      ).toEqual([]);
      await checkAxe(page);
    }
  });

test("says who gets what of an extra, and what each person inside the studio gets", async ({ page }) => {
  await open(page, "someone whose name isn't shown");
  await expect(split(page).getByRole("heading")).toHaveText([
    "How Pixel Fern's money is shared",
    "When you buy an extra",
    "When members play",
    "Inside Pixel Fern",
  ]);
  await expect(split(page).getByRole("listitem")).toHaveText([
    "Pixel Fern70%",
    "Ruken30%",
    "Pixel Fern60%",
    "A team member40%",
  ]);
});

test("says who can see it, and only friends can while the maker is under 18", async ({ page }) => {
  const rest =
    " can see this page at ruken.io/@pixelfern/money. Every studio with a game out and its own page up has one. It shows shares, never amounts.";
  for (const [name, who] of [
    ["two people", "Anyone"],
    ["a maker under 18", "For now, only Pixel Fern's friends"],
  ] as const) {
    await open(page, name);
    await expect(split(page).getByText(who + rest, { exact: true }), name).toBeVisible();
  }
});

test("says that nobody pays yet, until someone can be paid", async ({ page }) => {
  const today = split(page).getByText("Nobody pays yet: Ruken is free until launch. This is how it works from launch.");
  await open(page, "two people");
  await expect(today).toBeVisible();
  await open(page, "once people are paid");
  await expect(today).toHaveCount(0);
});

test("says what a studio that brings someone gets, only where it can", async ({ page }) => {
  const line = split(page).getByText(
    "A studio that brings someone new to Ruken gets half of what that member adds to the pool, for 12 months.",
    { exact: true },
  );
  await open(page, "two people");
  await expect(line).toHaveCount(0);
  await open(page, "once makers can bring fans");
  await expect(line).toBeVisible();
});
