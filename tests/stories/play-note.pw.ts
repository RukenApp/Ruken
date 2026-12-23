import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { LAYOUTS } from "../support/phone.ts";
import { storyHasSettled, storyPath, type StoryEntry } from "./support/story.ts";

const index: { entries: Record<string, StoryEntry> } = JSON.parse(readFileSync("storybook-static/index.json", "utf8"));
const states: Record<string, string> = { ach: "achievement", "ach.anew": "new", "ach long": "achievement", xgot: "owned" };

for (const [name, state] of Object.entries(states)) {
  test(`Play/PlayScreen / ${name} stays at the top edge, off the middle, and takes no press and no focus`, async ({ page }) => {
    const story = Object.values(index.entries).find(entry => entry.title === "Play/PlayScreen" && entry.name === name)!;
    for (const { viewport } of Object.values(LAYOUTS)) {
      await page.setViewportSize(viewport);
      await page.goto(storyPath(story.id));
      const note = page.locator("[data-play-note]");
      await expect(note).toHaveAttribute("data-state", state);
      await storyHasSettled(page);
      const box = (await note.boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
      expect(box.y).toBeLessThan(20);
      expect(box.y + box.height, viewport.width + " wide").toBeLessThan(viewport.height / 3);
      const under = await note.evaluate(el => {
        const { x, y, width, height } = el.getBoundingClientRect();
        return { pressed: el.contains(document.elementFromPoint(x + width / 2, y + height / 2)), focused: el.contains(document.activeElement) };
      });
      expect(under).toEqual({ pressed: false, focused: false });
      // The menu tab is drawn over the note wherever a player has put it.
      const tab = page.locator("[data-edge]");
      expect(await tab.evaluate(el => {
        const { x, y, width, height } = el.getBoundingClientRect();
        return el.contains(document.elementFromPoint(x + width / 2, y + height / 2));
      })).toBe(true);
    }
  });
}
