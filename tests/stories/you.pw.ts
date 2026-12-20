import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { storyHasSettled, storyPath, type StoryEntry } from "./support/story.ts";
import { waitForState } from "../support/wait.ts";

const { entries } = JSON.parse(readFileSync("storybook-static/index.json", "utf8")) as { entries: Record<string, StoryEntry> };
const stories = Object.values(entries).filter(entry => entry.title === "Accounts/Settings/You");

for (const [name, state] of [
  ["YouScreen", "empty"], ["LibraryScreen", "failed"], ["YourFeed", "saving"], ["YourFeed", "failed"],
  ["YourFeed", "starting-fresh"], ["YourFeed", "fresh"], ["YourFeed", "undoing"],
] as const) {
  test(`Accounts/Settings/You / ${name} ${state} draws the matching controls`, async ({ page }) => {
    const story = stories.find(entry => entry.name === name + " " + state)!;
    await page.goto(storyPath(story.id));
    await storyHasSettled(page);
    await waitForState(page.locator("[data-you]"), state);
    if (state === "empty") {
      await expect(page.getByText("Games you play show up here.")).toBeVisible();
      await expect(page.getByText("None yet")).toBeVisible();
    }
    if (state === "failed") {
      await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
      if (name === "YourFeed") await waitForState(page.locator(".rk-switch"), "failed");
    }
    if (state === "saving") await waitForState(page.locator(".rk-switch"), "saving");
    if (state === "starting-fresh") await expect(page.getByText("Starting fresh")).toBeVisible();
    if (state === "fresh" || state === "undoing") {
      await expect(page.getByRole("heading", { name: "Started fresh" })).toBeVisible();
      await expect(page.getByRole("button", { name: "Done" })).toBeVisible();
      await expect(page.locator(".pair button").last()).toHaveAttribute("aria-busy", String(state === "undoing"));
    }
  });
}

test("Accounts/Settings/You / the phone library keeps each game and its actions together", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  for (const tab of ["Played", "Wishlist", "Playtests"]) {
    const story = stories.find(entry => entry.name === "LibraryScreen " + tab)!;
    await page.goto(storyPath(story.id));
    await storyHasSettled(page);
    const rows = page.locator(".game");
    expect(await rows.count()).toBeGreaterThan(0);
    for (const row of await rows.all()) {
      expect((await row.boundingBox())!.height).toBeLessThanOrEqual(96);
      expect(await row.evaluate(node => node.scrollWidth <= node.clientWidth)).toBe(true);
    }
    if (tab === "Wishlist") {
      await expect(page.getByRole("button", { name: "Play Moss Runner" })).toBeVisible();
      await expect(page.getByRole("button", { name: "On your wishlist. Take it off" })).toHaveCount(2);
    }
  }
});

test("Your feed keeps the retry line compact on small screens", async ({ page }) => {
  const story = stories.find(entry => entry.name === "YourFeed failed")!;
  await page.goto(storyPath(story.id));
  await storyHasSettled(page);
  const line = page.getByRole("alert").filter({ hasText: "That didn't save." });
  for (const [width, height] of [[844, 320], [360, 540], [360, 640]] as const) {
    await page.setViewportSize({ width, height });
    await expect(line).toBeInViewport();
    expect(await line.evaluate(node => node.scrollWidth <= node.clientWidth)).toBe(true);
    expect((await line.boundingBox())!.height).toBeLessThanOrEqual(64);
  }
});
