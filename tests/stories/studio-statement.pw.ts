// A statement, where the catalogue test cannot see: what each line says when it is opened, whose way is named, and that nothing is cut off at any size.
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { LAYOUTS } from "../support/phone.ts";
import { checkAxe } from "../journeys/inbox/check-page.ts";
import { storyHasSettled, storyPath, type StoryEntry } from "./support/story.ts";

const { entries } = JSON.parse(readFileSync("storybook-static/index.json", "utf8")) as { entries: Record<string, StoryEntry> };
const stories = Object.values(entries).filter(entry => entry.title === "Studio/Statement");
const statement = (page: Page) => page.locator("[data-statement]"), lines = (page: Page) => page.locator("[data-line]"), people = (page: Page) => page.locator("[data-shared] li");

async function open(page: Page, name: string) {
  await page.goto(storyPath(stories.find(story => story.name === name)!.id));
  await storyHasSettled(page);
}

for (const story of stories)
  test(`Statement / ${story.name}`, async ({ page }) => {
    await open(page, story.name);
    await expect(statement(page)).toHaveAttribute("data-statement", story.name === "failed" ? "failed" : "ready");
    for (const line of await page.locator("summary").all()) await line.click();
    for (const { viewport } of Object.values(LAYOUTS)) {
      await page.setViewportSize(viewport);
      expect(await page.locator(".studio :is(h1, h2, p, strong, span, a, summary, .button)").evaluateAll(all => all.filter(one =>
        one.scrollWidth > one.clientWidth + 1 && getComputedStyle(one).display !== "inline").map(one => one.textContent))).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await checkAxe(page);
    }
  });

test("says what a month made, line by line, and how it was shared out", async ({ page }) => {
  await open(page, "coming");
  await expect(page.locator("h1")).toHaveText("November 2026");
  await expect(statement(page)).toContainText("Final on December 10. Coming on December 15.");
  await expect(lines(page)).toHaveText([
    /Extras sold · 64 sales\s*\$640\.00/, /Tax and payment fees\s*−\$40\.00/, /Ruken keeps 30%\s*−\$180\.00/, /Makers' pool · from members who played 1,240 hours\s*\$159\.60/, /Bring a fan · 4 fans\s*\$8\.80/,
  ]);
  await expect(page.locator("[data-total]")).toHaveText(/Pixel Fern's money\s*\$588\.40/);
  await expect(people(page)).toHaveText([/You \(Mia\) · 60%\s*cash to your bank, ending 4410\s*\$353\.04/, /Leo · 40%\s*waits until Leo adds a bank or wallet\s*\$235\.36/]);
  // One game needs no name.
  await expect(statement(page)).not.toContainText("Moss Garden");
  await expect(page.getByText("This is counted after tax and payment fees.")).toBeHidden();
  await lines(page).nth(2).locator("summary").press("Enter");
  await expect(page.getByText("This is counted after tax and payment fees.")).toBeVisible();
});

test("says when it was paid and to which, and promises no day while the reader's share waits", async ({ page }) => {
  await open(page, "paid");
  await expect(statement(page)).toContainText("Paid on December 16.");
  await expect(people(page).first()).toContainText("paid to your bank, ending 4410");
  await open(page, "paid to a wallet");
  await expect(people(page).first()).toContainText("paid to your wallet, ending 3fA9");
  await open(page, "your share waits");
  await expect(people(page)).toContainText(["your share waits", "Leo's share waits"]);
  await expect(statement(page)).not.toContainText(/Coming on|Paid on|ending/);
  await open(page, "part of your share waits");
  await expect(people(page).first()).toContainText("paid to your bank, ending 4410 · part of your share waits");
  await expect(page.locator("[data-fake]")).toHaveCount(0);
  await open(page, "part of your share went back");
  await expect(statement(page)).toContainText("Paid on December 15.");
  await expect(page.locator("[data-fake]")).toHaveText("We looked, and the plays weren't real. $100.00 went back to the makers' pool.");
  await open(page, "all of your share went back");
  await expect(page.locator("[data-fake]")).toContainText("$353.04 went back");
  await expect(statement(page)).not.toContainText(/Coming on|Paid on|ending/);
});

test("says staff's reason under a fix, and that nobody has to send money", async ({ page }) => {
  await open(page, "below zero, with a fix");
  await expect(lines(page).first()).toContainText("A fix to August 2026");
  await lines(page).first().locator("summary").click();
  await expect(page.getByText("We paid you for a sale in August that was only a test.")).toBeVisible();
  await expect(page.locator("[data-shared]")).toContainText("This month is below zero, so it comes off what comes in later. Nobody has to send us money.");
});

test("names the game of each line when there are more, and both percents of a month that had two", async ({ page }) => {
  await open(page, "two games, long names and ten people");
  await expect(lines(page).filter({ hasText: "Moss Garden" })).toHaveCount(4);
  await expect(lines(page).nth(2)).toContainText("Ruken keeps 30% and 25%");
  await expect(people(page)).toHaveCount(10);
  await expect(people(page).nth(8)).toContainText("Someone who left · 10%");
});

test("says that the file is being saved, or that it didn't save, and offers to try again", async ({ page }) => {
  await open(page, "saving");
  await expect(page.getByRole("status")).toContainText("Saving");
  await expect(page.getByRole("button", { name: "Save as a file" })).toBeEnabled();
  await open(page, "didn't save");
  await expect(page.getByRole("status")).toContainText("It didn't save.");
  await expect(page.getByRole("button", { name: "Try again" })).toBeEnabled();
});
