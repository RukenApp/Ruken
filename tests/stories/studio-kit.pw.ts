// The kit page, where the catalogue test cannot see: what is copied, which guides there are, and nothing cut off.
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { LAYOUTS } from "../support/phone.ts";
import { checkAxe } from "../journeys/inbox/check-page.ts";
import { storyHasSettled, storyPath, type StoryEntry } from "./support/story.ts";

const { entries } = JSON.parse(readFileSync("storybook-static/index.json", "utf8")) as { entries: Record<string, StoryEntry> };
const stories = Object.values(entries).filter(entry => entry.title === "Studio/Kit");
const open = async (page: Page, name: string) => {
  await page.goto(storyPath(stories.find(story => story.name === name)!.id));
  await storyHasSettled(page);
};

for (const story of stories)
  test(`Studio kit / ${story.name}`, async ({ page }) => {
    await open(page, story.name);
    for (const { viewport } of Object.values(LAYOUTS)) {
      await page.setViewportSize(viewport);
      expect(await page.locator(".studio :is(h1, h2, p, code)").evaluateAll(all => all.filter(one =>
        one.scrollWidth > one.clientWidth + 1 && getComputedStyle(one).display !== "inline").map(one => one.textContent))).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await checkAxe(page);
    }
  });

test("copies the script line and a guide's line as they stand, and one guide is open at a time", async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, "clipboard", { value: { writeText: async (text: string) => { document.body.dataset.copied = text; } } }));
  await open(page, "ready");
  const copied = page.locator("body"), lines = page.locator("[data-call]");
  await page.getByRole("button", { name: "Copy" }).first().click();
  await expect(copied).toHaveAttribute("data-copied", '<script src="https://ruken.io/kit.js"></script>');
  await expect(lines).toHaveCount(0);
  const guide = page.getByRole("button", { name: "Guide: Achievements" });
  await guide.focus();
  await page.keyboard.press("Enter");
  await expect(guide).toHaveAttribute("aria-expanded", "true");
  await page.locator("[data-call=earn]").getByRole("button", { name: "Copy" }).click();
  await expect(copied).toHaveAttribute("data-copied", 'window.ruken?.earn("moon-jump");');
  await expect(page.getByRole("link", { name: "Find each achievement's code" })).toHaveAttribute("href", "/make/moss-runner/achievements");
  await page.getByRole("button", { name: "Guide: The buy card" }).click();
  await expect(guide).toHaveAttribute("aria-expanded", "false");
  expect(await lines.evaluateAll(all => all.map(one => one.getAttribute("data-call")))).toEqual(["buy", "owns"]);
  await page.getByRole("button", { name: "Guide: The buy card" }).click();
  await expect(lines).toHaveCount(0);
});

test("counts what is set up, and promises nothing where players can't have it", async ({ page }) => {
  const pieces = () => page.locator("[data-guide]").evaluateAll(all => all.map(one => one.getAttribute("data-guide")));
  await open(page, "ready");
  expect(await pieces()).toEqual(["achievements", "card", "pause"]);
  await expect(page.locator("[data-guide=achievements]")).toContainText("12 set up. Your game sends one line when a player gets one.");
  await expect(page.locator("[data-closed]")).toHaveCount(0);
  await open(page, "nothing set up yet");
  await expect(page.locator("[data-kit]")).not.toContainText("set up.");
  await expect(page.locator("[data-example]")).toHaveText("frog-island is an example, not a code of yours.");
  await open(page, "guide for events");
  expect(await pieces()).toEqual(["achievements", "card", "events", "pause"]);
  await expect(page.locator("[data-example]")).toHaveCount(0);
  await open(page, "in production now");
  expect(await pieces()).toEqual(["card", "pause"]);
  await expect(page.locator("[data-closed]")).toHaveText("Players will see your store when buying opens.");
  await expect(page.locator("[data-kit]")).not.toContainText("chievement");
  // The script line is there to copy, also when the rest didn't load.
  await open(page, "failed");
  await expect(page.getByRole("button", { name: "Copy" })).toHaveCount(1);
  await expect(page.getByRole("alert")).toContainText("What you set up didn't load");
});

test("Back goes where they came from, and the room's link opens the guide for achievements", async ({ page }) => {
  await open(page, "ready");
  await expect(page.getByRole("link", { name: "Moss Runner" })).toHaveAttribute("href", "/make/moss-runner");
  await open(page, "from the Achievements room");
  await expect(page.getByRole("link", { name: "Achievements", exact: true })).toHaveAttribute("href", "/make/moss-runner/achievements");
  await expect(page.locator("[data-call=earn]")).toBeVisible();
});
