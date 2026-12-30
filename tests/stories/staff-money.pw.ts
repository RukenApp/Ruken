// Every page and card of the money rooms under axe. The other money stories run it in their own files: who shares, statements, how someone is paid, fans and
// the split page. Axe is no dependency of Ruken's, so whoever runs this gives its file in AXE_PATH, and without one nothing here says that it passed.
import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { LAYOUTS } from "../support/phone.ts";
import { checkAxe } from "../journeys/inbox/check-page.ts";
import { storyHasSettled, storyPath, type StoryEntry } from "./support/story.ts";

const { entries } = JSON.parse(readFileSync("storybook-static/index.json", "utf8")) as {
  entries: Record<string, StoryEntry & { importPath: string }>;
};
const stories = Object.values(entries).filter(
  ({ type, importPath }) => type === "story" && /\/Staff(?:Money|CashOut)\.stories\.svelte$/.test(importPath),
);

test("there are staff money stories to look at", () => {
  expect(stories.length).toBeGreaterThan(100);
});

for (const story of stories)
  test(`${story.name} has nothing axe finds`, async ({ page }) => {
    test.skip(!process.env.AXE_PATH, "AXE_PATH names no axe");
    await page.goto(storyPath(story.id));
    for (const layout of Object.values(LAYOUTS)) {
      await page.setViewportSize(layout.viewport);
      // Moving between phone and tablet starts a different card animation. Check its resting colours.
      await storyHasSettled(page);
      await checkAxe(page);
    }
  });
