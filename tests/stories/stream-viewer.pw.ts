import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { checkAxe } from "../journeys/inbox/check-page.ts";
import { LAYOUTS } from "../support/phone.ts";
import { waitForState } from "../support/wait.ts";
import { storyHasSettled, storyPath, type StoryEntry } from "./support/story.ts";

const { entries } = JSON.parse(readFileSync("storybook-static/index.json", "utf8")) as {
  entries: Record<string, StoryEntry>;
};
const stories = Object.values(entries).filter(entry => entry.title === "Creators/Watch a stream");
async function open(page: Page, name: string) {
  await page.goto(storyPath(stories.find(story => story.name === name)!.id));
  await storyHasSettled(page);
}

for (const name of ["Watch here", "Ended", "Down", "Live card", "Shared after ending", "Kick", "Player off"]) {
  test(`#fresh.live / ${name}`, async ({ page }) => {
    await open(page, name);
    for (const { viewport } of Object.values(LAYOUTS)) {
      await page.setViewportSize(viewport);
      if (["Watch here", "Ended", "Down"].includes(name)) {
        await waitForState(
          page.locator("[data-stream-viewer]"),
          name === "Watch here" ? (viewport.width < 400 ? "narrow" : "ask") : name.toLowerCase(),
        );
        await expect(page.getByRole("button", { name: "Back to the feed" })).toBeVisible();
      } else {
        await expect(page.locator("[data-post=sample]")).toBeVisible();
        if (name === "Shared after ending")
          await expect(page.locator("[data-post=sample]")).toContainText("ended 2 hours ago");
        if (name === "Live card") await expect(page.getByRole("button", { name: "Watch here" })).toBeVisible();
        else {
          const place = name === "Kick" ? "Kick" : "Twitch";
          await expect(page.getByRole("link", { name: "Watch on " + place })).toHaveAttribute("href", /fake\/channel/);
          await expect(page.getByRole("button", { name: "Watch here" })).toHaveCount(0);
        }
      }
      await expect(page.locator("iframe")).toHaveCount(0);
      await checkAxe(page);
    }
  });
}
