import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { checkAxe } from "../journeys/inbox/check-page.ts";
import { padReachesEverything, plugInPad } from "../support/pad.ts";
import { LAYOUTS } from "../support/phone.ts";
import { storyHasSettled, storyPath, type StoryEntry } from "./support/story.ts";
import { waitForState } from "../support/wait.ts";

const { entries } = JSON.parse(readFileSync("storybook-static/index.json", "utf8")) as {
  entries: Record<string, StoryEntry>;
};
const path = (title: string, name: string) =>
  storyPath(Object.values(entries).find(row => row.title === title && row.name === name)!.id);

for (const [name, state] of [
  ["Fan clips empty", "empty"],
  ["Fan clips", "some"],
  ["Fan clips maker", "some"],
  ["Fan clips maker off", "off-maker"],
] as const) {
  test("Game page / " + name, async ({ page }) => {
    await page.goto(path("Games/Game page", name));
    const tile = page.locator("[data-fans]");
    await waitForState(tile, state);
    await expect(tile.getByRole("link", { name: "Change" })).toHaveCount(Number(name.includes("maker")));
    await expect(tile.getByRole("link", { name: "Post a fan clip" })).toHaveCount(Number(!name.includes("maker")));
    await expect(tile.locator(".game")).toHaveCount(state === "some" ? 4 : 0);
    if (state === "empty") await expect(tile).toContainText("No fan clips yet");
    for (const { viewport } of Object.values(LAYOUTS)) {
      await page.setViewportSize(viewport);
      await storyHasSettled(page);
      expect(await tile.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    }
  });
}

for (const { viewport } of Object.values(LAYOUTS)) {
  for (const name of ["Fans live", "Fans live maker", "Streams alone", "Streams empty"]) {
    test(`${name} at ${viewport.width}x${viewport.height}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await plugInPad(page);
      await page.goto(path("Games/Game page", name));
      await storyHasSettled(page);
      const tile = page.locator("[data-fans]");
      await waitForState(tile, name === "Streams empty" ? "empty" : "live");
      await expect(tile.getByRole("link", { name: "Post a fan clip" })).toHaveCount(Number(name === "Fans live"));
      if (name === "Streams empty") await expect(tile).toContainText("Nobody is live right now.");
      else {
        const cards = tile.locator(".game");
        await expect(cards.first()).toHaveAttribute("data-state", "live");
        await expect(cards.first()).toContainText("Rosa");
        if (name !== "Streams alone") await expect(cards.nth(1)).toContainText("Fan clip");
      }
      expect(await tile.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
      if (name.startsWith("Fans")) {
        await checkAxe(page);
        await padReachesEverything(page);
      }
    });
  }
}

for (const [name, state] of [
  ["live fans", "on"],
  ["live fans off", "off"],
  ["live fans question", "asking"],
  ["live clips alone", "on"],
] as const) {
  test("In the feed / " + name, async ({ page }) => {
    await page.goto(path("Studio/Adding a game", name));
    const switchRow = page.locator("[data-fan-switch]");
    await waitForState(switchRow, state);
    if (state === "off") await expect(switchRow).toContainText("The 12 clips are hidden");
    if (name === "live clips alone") await expect(page.locator("#in-feed")).not.toContainText(/streams|Playing now/);
    for (const { viewport } of Object.values(LAYOUTS)) {
      await page.setViewportSize(viewport);
      await storyHasSettled(page);
      const target = state === "asking" ? page.getByRole("dialog") : switchRow;
      await expect(target).toBeVisible();
      expect(await target.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
      if (state === "asking") await expect(target.getByRole("button", { name: "Keep them on" })).toBeInViewport();
    }
  });
}
