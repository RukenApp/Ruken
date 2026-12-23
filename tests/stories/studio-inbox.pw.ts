// The Studio inbox, where the catalogue test cannot see: what it says of news it has no words for yet.
import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { storyHasSettled, storyPath, type StoryEntry } from "./support/story.ts";

const entries = Object.values(
  (JSON.parse(readFileSync(join(process.cwd(), "storybook-static/index.json"), "utf8")) as { entries: Record<string, StoryEntry> })
    .entries,
);

test("news of a kind it doesn't know is a plain row, and the rest of the inbox still shows", async ({ page }) => {
  const story = entries.find((entry) => entry.type === "story" && entry.title === "Studio/Adding a game" && entry.name === "StudioInbox news it has no words for");
  if (story === undefined) throw new Error("No story of news with no words");
  await page.goto(storyPath(story.id));
  await storyHasSettled(page);
  const inbox = page.locator("[data-studio-inbox]"), news = inbox.locator("[data-news] .row");
  await expect(news).toHaveCount(3);
  for (const n of [0, 1]) await expect(news.nth(n)).toContainText("There's news from Ruken.");
  await expect(news.nth(2)).toContainText("We looked again and changed our call.");
  await expect(inbox.getByRole("link")).toHaveCount(2);
});
