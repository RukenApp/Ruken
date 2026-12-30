import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { checkAxe } from "../journeys/inbox/check-page.ts";
import { padReachesEverything, plugInPad } from "../support/pad.ts";
import { LAYOUTS } from "../support/phone.ts";
import { storyHasSettled, storyPath, type StoryEntry } from "./support/story.ts";

const { entries } = JSON.parse(readFileSync("storybook-static/index.json", "utf8")) as {
  entries: Record<string, StoryEntry>;
};
for (const name of ["Payday creators", "WhoCanBePaid held creator pay", "StudioInbox creator money"]) {
  const story = Object.values(entries).find(row => row.type === "story" && row.name === name);
  for (const { viewport } of Object.values(LAYOUTS)) {
    test(`${name} at ${viewport.width}x${viewport.height}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await plugInPad(page);
      await page.goto(storyPath(story!.id));
      await storyHasSettled(page);
      const room = page.locator("[data-staff-room], [data-studio-inbox]");
      await expect(room).toHaveAttribute("data-state", "ready");
      if (name === "Payday creators") {
        await expect(room).toContainText("3 people · 2 makers, 1 creator");
        await expect(room.locator("[data-look]")).toContainText("The same 1 person, in 3 games");
        await expect(room.locator("[data-look]")).toContainText("New or refunded");
      } else if (name === "WhoCanBePaid held creator pay") {
        await expect(room).toContainText("$18.00 in creator pay");
      } else {
        await expect(room.locator('[data-needs] a[href^="/studio/money/creators/"]')).toHaveCount(1);
        await expect(room.locator('[data-news] a[href="/studio/creator/earned/2026-11"]')).toHaveCount(1);
      }
      await checkAxe(page);
      await padReachesEverything(page);
    });
  }
}
