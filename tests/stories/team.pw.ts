// The Staff room, where the catalogue test cannot see: what has the focus stays in sight.
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { storyHasSettled, storyPath, tabKey, type StoryEntry } from "./support/story.ts";

const { entries } = JSON.parse(readFileSync(join(process.cwd(), "storybook-static/index.json"), "utf8")) as { entries: Record<string, StoryEntry> };

/**
 * The focused control of the page, and how far it reaches under the top row or a message at the foot. On a sideways phone a
 * row can be taller than the room between the two, and then it keeps clear of the top row.
 */
const hidden = (page: Page) => page.evaluate(() => {
  const at = document.activeElement!;
  if (!at.closest("main")) return null;
  const box = at.getBoundingClientRect(), top = document.querySelector("header")!.getBoundingClientRect();
  const foot = document.querySelector(".toast")?.getBoundingClientRect().top ?? innerHeight;
  const fits = box.height <= foot - top.bottom;
  return { name: at.textContent!.trim(), under: Math.max(0, fits ? Math.round(box.bottom - foot) : 0, Math.round(top.bottom - box.top)) };
});

for (const name of ["Team ready", "Team added", "TeamPerson ready", "TeamPerson done"])
  for (const [width, height] of [[360, 640], [844, 320], [667, 330]] as const)
    test(`no control that takes the focus on ${name} is covered at ${width}x${height}`, async ({ page }) => {
      const story = Object.values(entries).find((entry) => entry.type === "story" && entry.title === "Staff" && entry.name === name)!;
      await page.setViewportSize({ width, height });
      await page.goto(storyPath(story.id));
      await storyHasSettled(page);
      for (const key of [tabKey(page), tabKey(page).replace("Tab", "Shift+Tab")]) {
        const seen = [];
        for (let i = 0; i < 16; i++) {
          await page.keyboard.press(key);
          const at = await hidden(page);
          if (at) seen.push(at);
        }
        expect(seen.length).toBeGreaterThan(6);
        expect(seen.filter(({ under }) => under), key).toEqual([]);
      }
    });
