import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { checkAxe } from "../journeys/inbox/check-page.ts";
import { PAD, padReachesEverything, plugInPad, pressPad } from "../support/pad.ts";
import { LAYOUTS } from "../support/phone.ts";
import { storyHasSettled, storyPath, type StoryEntry } from "./support/story.ts";

const { entries } = JSON.parse(readFileSync("storybook-static/index.json", "utf8")) as {
  entries: Record<string, StoryEntry>;
};
async function open(page: Page, name: string) {
  const story = Object.values(entries).find(
    row => row.type === "story" && row.title === "Profiles/MakerPage" && row.name === name,
  );
  await page.goto(storyPath(story!.id));
  await storyHasSettled(page);
  await expect(page.locator("[data-maker-page]")).toHaveAttribute("data-state", "ready");
}

for (const { viewport } of Object.values(LAYOUTS)) {
  for (const name of ["fan clips", "fan clips own", "fan clips own Wada", "streams linked", "streams own"]) {
    test(`${name} accessibility and pad at ${viewport.width}x${viewport.height}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await plugInPad(page);
      await open(page, name);
      await checkAxe(page);
      await padReachesEverything(page);
    });
  }

  for (const story of ["streams live", "streams live Wada"]) {
    test(`${story} at ${viewport.width}x${viewport.height}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await plugInPad(page);
      await open(page, story);
      await expect(page.locator('.identity[data-stream="live"] .face')).toBeVisible();
      await expect(page.locator('[data-channel="linked"]')).toHaveCount(2);
      await page.getByRole("tab", { name: "Fan clips" }).focus();
      await page.keyboard.press("ArrowRight");
      await page.keyboard.press("Enter");
      await expect(page.getByRole("tab", { name: /Streams.*Live now/ })).toHaveAttribute("aria-selected", "true");
      const panel = page.locator('[data-person-tab="streams"]');
      await expect(panel).toBeVisible();
      await expect(panel.getByRole("link").first()).toHaveAttribute("href", /^\/c\/live/);
      await expect(panel.getByRole("link").first()).toContainText("Playing Moss Runner");
      await expect(panel.getByRole("link").last()).toHaveAttribute("href", /twitch\/rosaplays/);
      await checkAxe(page);
      await padReachesEverything(page);
    });
  }

  test(`fan clips on a profile at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    const tab = page.getByRole("tab", { name: "Fan clips" }),
      panel = page.locator('[data-person-tab="clips"]');
    for (const name of ["fan clips", "fan clips friend", "fan clips only", "fan clips own"]) {
      await open(page, name);
      await expect(tab).toHaveCount(1);
      await expect(tab).toHaveAttribute("aria-selected", "true");
      await expect(panel).toBeVisible();
      await expect(panel).toHaveAttribute("data-state", "ready");
      expect(await panel.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
      const tiles = panel.locator("[data-post] a");
      await expect(tiles).toHaveCount(4);
      if (name === "fan clips own") {
        await expect(panel.locator('a[href="/studio/creator"]')).toBeVisible();
        await expect(panel.locator('a[href="/studio/creator/post"]')).toBeVisible();
        await expect(panel.locator("[data-post=checking] img")).toHaveCount(0);
        await expect(tiles).toContainText(["In the feed", "Waiting for a check", "We're checking this clip", "Hidden"]);
        for (const tile of await tiles.all())
          await expect(tile).toHaveAttribute("href", /^\/studio\/creator\/clip\/[a-z0-9]{24}$/);
      } else {
        await expect(panel.locator('a[href^="/studio/"]')).toHaveCount(0);
        await expect(tiles.first()).toContainText("Moss Runner");
        await expect(tiles.first()).toContainText("Watched 2,310 times");
        for (const tile of await tiles.all()) await expect(tile).toHaveAttribute("href", /^\/c\/[a-z0-9]{24}$/);
      }
    }
    await open(page, "teen visitor");
    await expect(tab).toHaveCount(0);
    await expect(page.getByRole("tab", { name: /Streams/ })).toHaveCount(0);
    await expect(page.locator("[data-stream], [data-channel]")).toHaveCount(0);
    await expect(panel).toHaveCount(0);
    await expect(page.locator('a[href^="/c/"]')).toHaveCount(0);
  });
}

test("a creator's clips and their lists as a member are each one press away", async ({ page }) => {
  await plugInPad(page);
  await open(page, "fan clips");
  const tabs = page.locator("[data-pad-tabs]");
  await page.getByRole("tab", { name: "Fan clips" }).focus();
  await page.getByRole("button", { name: "Member", exact: true }).press("Enter");
  await expect(tabs).toHaveAttribute("data-state", "reposts");
  await pressPad(page, PAD.rb);
  await expect(tabs).toHaveAttribute("data-state", "reviews");
  await page.getByRole("button", { name: "Creator", exact: true }).press("Enter");
  await expect(tabs).toHaveAttribute("data-state", "clips");
  await expect(page.locator("[data-post] a").first()).toBeVisible();
});
