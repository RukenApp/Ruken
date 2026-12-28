// A game's own page in the Studio: a card opened from the foot of the page stays whole, over the picture behind it.
import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { LAYOUTS } from "../support/phone.ts";
import { storyHasSettled, storyPath, type StoryEntry } from "./support/story.ts";

const { entries } = JSON.parse(readFileSync("storybook-static/index.json", "utf8")) as { entries: Record<string, StoryEntry> };
const idOf = (name: string) => Object.values(entries).find(entry => entry.title === "Studio/Adding a game" && entry.name === name)!.id;

for (const { viewport } of Object.values(LAYOUTS)) for (const [name, press] of [["live", "Take Moss Runner off Ruken"], ["live fans", "Fan clips and streams"]] as const)
  test(`the question under ${press} is whole at ${viewport.width}x${viewport.height}, and the page stays where it was`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto(storyPath(idOf(name)));
    await storyHasSettled(page);
    const button = page.locator(".studio").getByRole(name === "live" ? "button" : "switch", { name: press });
    await button.scrollIntoViewIfNeeded();
    const before = await page.evaluate(() => scrollY);
    await button.press("Enter");
    const card = page.getByRole("dialog"), heading = card.getByRole("heading");
    await expect(card).toBeVisible();
    await storyHasSettled(page);
    await expect(heading).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => scrollY)).toBe(before);
    // Nothing of the page, its top row included, lies over the card.
    expect(await heading.evaluate(el => {
      const { x, y, width, height } = el.getBoundingClientRect();
      return el.closest("dialog")!.contains(document.elementFromPoint(x + width / 2, y + height / 2));
    })).toBe(true);
  });
