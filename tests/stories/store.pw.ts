import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { LAYOUTS } from "../support/phone.ts";
import { waitForState } from "../support/wait.ts";
import { checkAxe } from "../journeys/inbox/check-page.ts";
import { storyHasSettled, storyPath, type StoryEntry } from "./support/story.ts";

const { entries } = JSON.parse(readFileSync("storybook-static/index.json", "utf8")) as { entries: Record<string, StoryEntry> };
const states: Record<string, string> = { paused: "paused", "store-off": "store-off", none: "none", failed: "failed" };

for (const story of Object.values(entries).filter(entry => entry.title === "Games/Store"))
  test(`Store / ${story.name}`, async ({ page }) => {
    const [place, ...name] = story.name.split(" ");
    await page.goto(storyPath(story.id));
    await storyHasSettled(page);
    const store = page.locator(`[data-store="${place}"]`);
    await waitForState(store, states[name.join(" ")] ?? "ready");
    for (const { viewport } of Object.values(LAYOUTS)) {
      await page.setViewportSize(viewport);
      // Every name and price is whole, also a name of 40 letters.
      expect(await store.locator(".extra :is(b, .act > *)").evaluateAll(all => all.filter(one =>
        one.scrollWidth > one.clientWidth + 1).map(one => one.textContent))).toEqual([]);
      await checkAxe(page);
    }
  });
