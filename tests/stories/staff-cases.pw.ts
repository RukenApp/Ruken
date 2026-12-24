// One case at a time, for what a person sees first and what they can press yet. The catalogue has no server, so the addresses
// a press sends to are answered here.
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { LAYOUTS } from "../support/phone.ts";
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

for (const [layout, { viewport }] of Object.entries(LAYOUTS))
  test(`what the scan flagged is right over "Let it in" on a ${layout}`, async ({ page }) => {
    await open(page, "CaseScreen ready", viewport);
    const said = page.getByText("Says it plays without internet, but its files name play.example.com."), go = page.getByRole("button", { name: "Let it in" });
    await expect(said).toHaveCount(1);
    await go.scrollIntoViewIfNeeded();
    await expect(said).toBeInViewport({ ratio: 1 });
    const [above, below] = [(await said.boundingBox())!, (await go.boundingBox())!];
    expect(below.y - (above.y + above.height)).toBeGreaterThan(0);
    expect(below.y - (above.y + above.height)).toBeLessThan(40);
    await expect(page.locator("main")).toContainText("The maker says: uses no other websites");
    // With nothing left to decide it is with the files, and one's own game has no call to make.
    for (const story of ["CaseScreen files not copied", "CaseScreen own"]) {
      await open(page, story, viewport);
      await expect(said).toHaveCount(1);
      await expect(page.locator("[data-flagged]")).toHaveCount(0);
    }
  });
