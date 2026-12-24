// One case at a time, for what a person sees first and what they can press yet. The catalogue has no server, so the addresses
// a press sends to are answered here.
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { storyHasSettled, storyPath, type StoryEntry } from "./support/story.ts";

const { entries } = JSON.parse(readFileSync(join(process.cwd(), "storybook-static/index.json"), "utf8")) as { entries: Record<string, StoryEntry> };
const PHONE = { width: 360, height: 640 };
async function open(page: Page, name: string, size: { width: number; height: number } = PHONE) {
  const story = Object.values(entries).find((entry) => entry.type === "story" && entry.title === "Staff" && entry.name === name);
  if (!story) throw new Error(`No story named "${name}"`);
  await page.setViewportSize(size);
  await page.goto(storyPath(story.id));
  await storyHasSettled(page);
}

for (const [name, count] of [["PageCase ready", 1], ["PageCase owner took it down", 2], ["CaseScreen ready", 1], ["CaseScreen picture on news", 2]] as const)
  test(`no picture somebody has to judge shows clear before a tap: ${name}`, async ({ page }) => {
    await open(page, name);
    // What players see already, and the still of a clip that is up, are clear.
    const looks = page.locator("main [data-blur]");
    await expect(looks).toHaveCount(count);
    for (const look of await looks.all()) await expect(look).toHaveAttribute("data-blur", "on");
    if (name.startsWith("PageCase")) await expect(page.locator("main img")).toHaveCount(count);
    await looks.first().click();
    await expect(looks.first()).toHaveAttribute("data-blur", "off");
  });
