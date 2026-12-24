// The Store room and one extra, where the catalogue test cannot see: each state is said, nothing is cut off, and a screen has one main action.
import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { LAYOUTS } from "../support/phone.ts";
import { checkAxe } from "../journeys/inbox/check-page.ts";
import { storyHasSettled, storyPath, type StoryEntry } from "./support/story.ts";

const { entries } = JSON.parse(readFileSync("storybook-static/index.json", "utf8")) as { entries: Record<string, StoryEntry> };
const stories = Object.values(entries).filter(entry => entry.title === "Studio/Store");
/** The main button of each story that has one. Taking an extra out isn't one. */
const MAIN: Record<string, string> = {
  "extra check and send": "Send for a check", "extra failed": "Send for a check", "extra waiting": "Back to Store", "extra sent back": "Send for a check",
  "extra with a change": "Send for a check", "extra with a change sent back, long": "Send for a check", "extra taking it out": "Take it out",
};

for (const story of stories)
  test(`Studio store / ${story.name}`, async ({ page }) => {
    await page.goto(storyPath(story.id));
    await storyHasSettled(page);
    const card = page.getByRole("dialog"), main = (await card.count() ? card : page.locator("section.studio")).locator(".button.main:visible");
    await expect(main).toHaveText(story.name in MAIN ? [MAIN[story.name]!] : []);
    for (const { viewport } of Object.values(LAYOUTS)) {
      await page.setViewportSize(viewport);
      expect(await page.locator("section.studio :is(h1, b, .title, .value, .hint, .said)").evaluateAll(all => all.filter(one =>
        one.scrollWidth > one.clientWidth + 1 && getComputedStyle(one).display !== "inline").map(one => one.textContent))).toEqual([]);
      await checkAxe(page);
    }
  });

const open = async (page: Parameters<typeof storyHasSettled>[0], name: string) => {
  await page.goto(storyPath(stories.find(story => story.name === name)!.id));
  await storyHasSettled(page);
};

test("the room says each extra's state, and what came of a change to it", async ({ page }) => {
  await open(page, "room ready");
  const states = await page.locator("[data-listing]").evaluateAll(all => all.map(one => one.getAttribute("data-listing")));
  expect(states).toEqual(["live", "live", "waiting", "draft", "sent-back", "season-over", "out", "live", "draft"]);
  const rows = page.locator("[data-listing]");
  await expect(rows.first()).toContainText("A season pass · until March 31, 2027 · 31 sold");
  await expect(rows.nth(7)).toContainText("Your change: Sent back");
  await expect(rows.last()).toContainText("No name yet");
  await open(page, "room turned off");
  await expect(page.locator("[data-closed]")).toHaveText("Your store is off while we look at reports.");
  await open(page, "room before buying opens");
  await expect(page.locator("[data-closed]")).toHaveText("Players will see your store when buying opens.");
});

test("one that came back says why, and Back goes to the inbox it was opened from", async ({ page }) => {
  await open(page, "extra sent back");
  await expect(page.locator("[data-why]")).toContainText("What players get isn't what you wrote. Change the words or your game. The hats are blue.");
  await expect(page.getByRole("link", { name: "Studio inbox" })).toHaveAttribute("href", "/make/inbox");
  await open(page, "extra live");
  await expect(page.getByRole("link", { name: "Store" })).toHaveAttribute("href", "/make/moss-runner/store");
  // Only what a change changes is beside what players see.
  await open(page, "extra with a change");
  await expect(page.locator("[data-change-list] [data-part]")).toHaveCount(1);
  await expect(page.locator("[data-change-list]")).toContainText("$4.99 · You get about $3.18");
});
