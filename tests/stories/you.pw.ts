import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { storyHasSettled, storyPath, type StoryEntry } from "./support/story.ts";
import { checkAxe } from "../journeys/inbox/check-page.ts";
import { LAYOUTS } from "../support/phone.ts";
import { waitForState } from "../support/wait.ts";

const { entries } = JSON.parse(readFileSync("storybook-static/index.json", "utf8")) as {
  entries: Record<string, StoryEntry>;
};
const stories = Object.values(entries).filter(entry => entry.title === "Accounts/Settings/You");

for (const [name, state] of [
  ["YouScreen", "empty"],
  ["LibraryScreen", "failed"],
  ["YourFeed", "saving"],
  ["YourFeed", "failed"],
  ["YourFeed", "starting-fresh"],
  ["YourFeed", "fresh"],
  ["YourFeed", "undoing"],
] as const) {
  test(`Accounts/Settings/You / ${name} ${state} draws the matching controls`, async ({ page }) => {
    const story = stories.find(entry => entry.name === name + " " + state)!;
    await page.goto(storyPath(story.id));
    await storyHasSettled(page);
    await waitForState(page.locator("[data-you]"), state);
    if (state === "empty") {
      await expect(page.getByText("Games you play show up here.")).toBeVisible();
      // No games, and nothing bought.
      await expect(page.getByText("None yet")).toHaveCount(2);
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

test("Accounts/Settings/You / what you own names each thing, its game and its day at every layout", async ({
  page,
}) => {
  await page.goto(storyPath(stories.find(entry => entry.name === "OwnedScreen")!.id));
  await storyHasSettled(page);
  const screen = page.locator('[data-you="owned"]'),
    rows = screen.locator(".game");
  await waitForState(screen, "ready");
  await expect(rows).toHaveCount(4);
  await expect(rows.nth(0)).toContainText("Season pass · Moss Runner");
  await expect(rows.nth(0)).toContainText("Bought November 2");
  // A game that left says so, and there is nothing to play or open.
  await expect(rows.nth(2)).toContainText("Extra · Night Lap, not on Ruken any more");
  await expect(rows.nth(2)).toContainText("Bought September 3, 2025");
  await expect(rows.nth(2).getByRole("button")).toHaveCount(0);
  await expect(screen.getByRole("button", { name: /^Play / })).toHaveCount(3);
  await expect(screen).toContainText("Yours on every phone, tablet and computer you sign in on.");
  await expect(screen).not.toContainText("older");
  // No sums and no receipts.
  await expect(screen).not.toContainText("$");
  for (const [name, { viewport }] of Object.entries(LAYOUTS)) {
    await page.setViewportSize(viewport);
    // Every name is whole, also one of 40 letters, and every row is as wide as the next.
    expect(
      await screen
        .locator(".game, .title, .of")
        .evaluateAll(all => all.filter(one => one.scrollWidth > one.clientWidth + 1).map(one => one.textContent)),
      name,
    ).toEqual([]);
    expect(
      new Set(await rows.evaluateAll(all => all.map(one => Math.round(one.getBoundingClientRect().left)))).size,
      name,
    ).toBe(1);
    await expect(rows.nth(0).getByText("Play", { exact: true })).toBeVisible({
      visible: name === "tablet" || name === "computer",
    });
    await checkAxe(page);
  }
});

test("Accounts/Settings/You / what you own when it is empty, loading or failed, and no row for it before anyone can buy", async ({
  page,
}) => {
  const open = async (name: string) => {
    await page.goto(storyPath(stories.find(entry => entry.name === name)!.id));
    await storyHasSettled(page);
  };
  for (const state of ["empty", "loading", "failed"]) {
    await open("OwnedScreen " + state);
    await waitForState(page.locator('[data-you="owned"]'), state);
    await expect(page.getByText("Yours on every phone")).toHaveCount(0);
    await expect(page.getByText("for when you're older")).toHaveCount(0);
  }
  // Something is left out for age, and it says so, never that nothing was bought.
  for (const [name, rows] of [
    ["OwnedScreen some for later", 4],
    ["OwnedScreen all for later", 0],
  ] as const) {
    await open(name);
    const screen = page.locator('[data-you="owned"]');
    await waitForState(screen, "ready");
    await expect(screen.locator(".game")).toHaveCount(rows);
    await expect(screen.getByText("Some things you own are for when you're older.")).toBeVisible();
    await expect(screen).not.toContainText("Nothing bought yet");
  }
  await open("YouScreen");
  await expect(page.getByRole("button", { name: "What you own" })).toContainText("2 extras");
  await open("YouScreen owned without a number");
  await expect(page.getByRole("button", { name: "What you own" })).toBeVisible();
  await expect(page.getByText(/None yet|\d extras?/)).toHaveCount(0);
  await open("YouScreen nothing to buy yet");
  await expect(page.getByRole("button", { name: /Game library/ })).toBeVisible();
  await expect(page.getByText("What you own")).toHaveCount(0);
});

test("Your feed keeps the retry line compact on small screens", async ({ page }) => {
  const story = stories.find(entry => entry.name === "YourFeed failed")!;
  await page.goto(storyPath(story.id));
  await storyHasSettled(page);
  const line = page.getByRole("alert").filter({ hasText: "That didn't save." });
  for (const [width, height] of [
    [844, 320],
    [360, 540],
    [360, 640],
  ] as const) {
    await page.setViewportSize({ width, height });
    await expect(line).toBeInViewport();
    expect(await line.evaluate(node => node.scrollWidth <= node.clientWidth)).toBe(true);
    expect((await line.boundingBox())!.height).toBeLessThanOrEqual(64);
  }
});
