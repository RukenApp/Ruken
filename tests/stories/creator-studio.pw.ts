import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { LAYOUTS } from "../support/phone.ts";
import { padReachesEverything, plugInPad } from "../support/pad.ts";
import { checkAxe } from "../journeys/inbox/check-page.ts";
import { storyHasSettled, storyPath, type StoryEntry } from "./support/story.ts";

const { entries } = JSON.parse(readFileSync("storybook-static/index.json", "utf8")) as {
  entries: Record<string, StoryEntry>;
};
const stories = Object.values(entries).filter(
  entry => entry.title === "Studio/Creator studio" && entry.type === "story",
);
async function open(page: Page, name: string) {
  await page.goto(storyPath(stories.find(story => story.name === name)!.id));
  await storyHasSettled(page);
}

for (const story of stories)
  test(`Creator studio / ${story.name}`, async ({ page }) => {
    await open(page, story.name);
    for (const { viewport } of Object.values(LAYOUTS)) {
      await page.setViewportSize(viewport);
      await storyHasSettled(page);
      await expect(page.locator(".studio")).toBeVisible();
      expect(await page.locator(".studio").evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
      await checkAxe(page);
    }
  });

test("the list and each clip agree, and checking reveals no reason or file", async ({ page }) => {
  await open(page, "your clips");
  const states = await page.locator("[data-post]").evaluateAll(rows => rows.map(row => row.getAttribute("data-post")!));
  expect(new Set(states).size).toBe(10);
  for (const state of states) {
    await open(page, state);
    await expect(page.locator("[data-creator=clip]")).toHaveAttribute("data-post", state);
    await expect(page.locator(".studio ul")).toHaveCount(state === "shown" ? 1 : 0);
  }
  await open(page, "checking");
  await expect(page.locator(".studio img, .studio video, .studio p, .studio h2")).toHaveCount(0);
  await expect(page.getByText("We're checking this clip")).toBeVisible();
  await open(page, "shown");
  await expect(page.locator(".studio li")).toHaveText(["Watched 2,310 times", "Play tapped 167 times", "91 likes"]);
});

for (const name of ["your clips", "shown", "gates shut"])
  for (const { viewport } of Object.values(LAYOUTS))
    test(`Tab and pad reach every press on ${name} at ${viewport.width}x${viewport.height}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await plugInPad(page);
      await open(page, name);
      await padReachesEverything(page);
    });

test("with the gates shut Delete acts at once and Unlink asks first", async ({ page }) => {
  const calls: string[] = [];
  await page.route("**/api/creators/**", async route => {
    calls.push(route.request().method());
    await route.fulfill({ status: 204 });
  });
  await open(page, "gates shut");
  await expect(page.locator(".studio a")).toHaveCount(0);
  await page.getByRole("button", { name: /Delete clip/ }).press("Enter");
  await expect(page.locator("[data-left=clips]")).toHaveCount(0);
  await page.getByRole("button", { name: /Unlink/ }).press("Enter");
  await expect(page.getByRole("dialog")).toBeVisible();
  expect(calls).toEqual(["DELETE"]);
  await page.getByRole("dialog").getByRole("button", { name: "Unlink", exact: true }).press("Enter");
  await expect(page.locator("[data-left=channels]")).toHaveCount(0);
  expect(calls).toEqual(["DELETE", "DELETE"]);
});

test("Your streams links where there is none, and Unlink asks first and keeps the row", async ({ page }) => {
  let status = 500;
  await page.route("**/api/creators/streams/twitch", route => route.fulfill({ status }));
  await open(page, "your clips");
  const twitch = page.locator("[data-place=twitch]"),
    kick = page.locator("[data-place=kick]"),
    dialog = page.getByRole("dialog");
  await expect(twitch).toContainText("rosaplays");
  await expect(kick).toContainText("Not linked");
  await expect(kick.getByRole("link", { name: "Link Kick" })).toHaveAttribute("href", "/studio/creator/streams");
  await twitch.getByRole("button", { name: "Unlink Twitch?" }).press("Enter");
  await dialog.getByRole("button", { name: "Unlink", exact: true }).press("Enter");
  await expect(dialog).toContainText("Twitch didn't unlink.");
  await expect(twitch).toContainText("rosaplays");
  status = 204;
  await dialog.getByRole("button", { name: "Unlink", exact: true }).press("Enter");
  await expect(dialog).toHaveCount(0);
  await expect(twitch).toContainText("Not linked");
  await expect(twitch.getByRole("link", { name: "Link Twitch" })).toBeVisible();
  await expect(page.getByRole("status")).toContainText("Twitch unlinked");
});

test("on a phone a channel to link again leaves room to read why", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await open(page, "your streams");
  const kick = page.locator("[data-place=kick]"),
    why = kick.locator(".group");
  await expect(why).toContainText("We can't find your Kick any more. Link it again.");
  const [row, words, link] = await Promise.all([
    kick.boundingBox(),
    why.boundingBox(),
    kick.getByRole("link", { name: "Link Kick" }).boundingBox(),
  ]);
  expect(words!.width).toBeGreaterThan(row!.width / 2);
  expect(link!.y).toBeGreaterThanOrEqual(words!.y + words!.height);
});

test("somebody under 18 only finds what is left to unlink", async ({ page }) => {
  await open(page, "your streams under 18");
  await expect(page.locator("[data-streams]")).toContainText("You can link a stream when you're 18.");
  await expect(page.locator("[data-streams] a")).toHaveCount(0);
  await expect(page.locator("[data-place]")).toHaveCount(1);
});

for (const state of ["loading", "failed"])
  test(`Writing during upload keeps the ${state} clip solid and silent`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    const video = "**/*.mp4";
    const hold = Promise.withResolvers<void>();
    await page.route(video, async route => {
      if (state === "loading") await hold.promise;
      await route.abort();
    });
    try {
      await page.goto(storyPath("studio-post-a-fan-clip--writing-during-upload"), { waitUntil: "domcontentloaded" });
      await expect(page.locator(".clip")).toHaveAttribute("data-state", state);
      const glass = await page.evaluate(() =>
        [...document.querySelectorAll(".studio, .studio *")].flatMap(el => {
          const filter = getComputedStyle(el).backdropFilter;
          if (filter === "none") return [];
          const cls = el.getAttribute("class")?.trim().replace(/\s+/g, ".");
          return [`${el.tagName.toLowerCase()}${cls ? "." + cls : ""}: ${filter}`];
        }),
      );
      expect(glass).toEqual([]);
      await expect(page.locator(".clip .rk-glass")).toHaveCount(0);
      await expect(page.locator(".clip .sound button")).toHaveCount(0);
    } finally {
      hold.resolve();
      await page.unrouteAll({ behavior: "wait" });
    }
  });
