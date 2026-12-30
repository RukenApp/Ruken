import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { checkAxe } from "../journeys/inbox/check-page.ts";
import { padReachesEverything, plugInPad } from "../support/pad.ts";
import { LAYOUTS } from "../support/phone.ts";
import { storyHasSettled, storyPath, type StoryEntry } from "./support/story.ts";

const { entries } = JSON.parse(readFileSync("storybook-static/index.json", "utf8")) as {
  entries: Record<string, StoryEntry>;
};
const story = Object.values(entries).find(
  row => row.type === "story" && row.title === "Inbox" && row.name === "InboxRow creators",
);

for (const { viewport } of Object.values(LAYOUTS)) {
  test(`creator decisions in the inbox at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await plugInPad(page);
    await page.goto(storyPath(story!.id));
    await storyHasSettled(page);
    const inbox = page.locator("[data-inbox]");
    await expect(inbox).toHaveAttribute("data-state", "ready");
    await expect(inbox.locator('a[href^="/studio/creator/clip/"]')).toHaveCount(3);
    await expect(inbox.locator('a[href="/studio/creator/streams"]')).toHaveCount(2);
    const deleted = inbox.locator("li").filter({ hasText: "Your fan clip came down." });
    await expect(deleted).toContainText("It's someone else's video.");
    await expect(deleted.locator("a")).toHaveCount(0);
    await checkAxe(page);
    await padReachesEverything(page);
  });
}
