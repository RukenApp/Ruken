import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { layoutProblems } from "../support/layout.ts";
import { LAYOUTS } from "../support/phone.ts";
import { storyHasSettled, storyPath, type StoryEntry } from "./support/story.ts";

const short = [{ width: 360, height: 540 }, { width: 844, height: 320 }];
const index: { entries: Record<string, StoryEntry> } = JSON.parse(readFileSync("storybook-static/index.json", "utf8"));

for (const story of Object.values(index.entries).filter(entry => entry.type === "story" && entry.title === "Games/Game page")) {
  test(`Games/Game page / ${story.name} fits short screens`, async ({ page }) => {
    for (const size of short) {
      await page.setViewportSize(size);
      await page.goto(storyPath(story.id));
      await storyHasSettled(page);
      expect(await layoutProblems(page)).toEqual([]);
      if (story.name.startsWith("GrownUpGate")) {
        const dialog = page.locator("dialog[open]");
        expect(await dialog.evaluate(el => el.scrollHeight - el.clientHeight)).toBe(0);
        const line = (await dialog.locator("[data-age-check] p").boundingBox())!;
        const actions = (await dialog.locator(".actions").boundingBox())!;
        expect(line.y + line.height).toBeLessThanOrEqual(actions.y);
      }
    }
  });
}

test("Games/Game page / the wide trailer leaves Play in view and one more game keeps its tile size", async ({ page }) => {
  for (const { viewport } of Object.values(LAYOUTS)) {
    await page.setViewportSize(viewport);
    await page.goto(storyPath("games-game-page--game-page-screen-ready"));
    await storyHasSettled(page);
    const trailer = (await page.locator(".gallery .framed").boundingBox())!;
    expect(trailer.width / trailer.height).toBeCloseTo(16 / 9);
    const play = (await page.locator(".actions .play").boundingBox())!;
    const repost = (await page.locator(".actions").getByRole("button", { name: "Repost" }).boundingBox())!;
    const share = (await page.locator(".actions").getByRole("button", { name: "Share" }).boundingBox())!;
    expect(share.y).toEqual(repost.y);
    expect(share.height).toEqual(repost.height);
    if (viewport.height > viewport.width) expect(share.y).toEqual(play.y);
    else expect(share.y).toBeGreaterThan(play.y + play.height);
    // The words go only where there is no room for them.
    for (const word of await page.locator(".actions .word").all())
      await expect(word).toBeVisible({ visible: viewport.width !== 360 });
    if (viewport.height > viewport.width) expect(play.y + play.height).toBeLessThanOrEqual(viewport.height);
    if (viewport.width >= 820) {
      const games = page.locator(".games");
      expect((await games.locator("button").boundingBox())!.width).toBeLessThan((await games.boundingBox())!.width / 2);
    } else {
      await page.getByRole("button", { name: "Next one" }).click();
      await expect(page.locator(".thumb").last()).toBeInViewport();
    }
  }
});

test("Games/Game page / an earned achievement carries a tick, and is never New", async ({ page }) => {
  await page.goto(storyPath("games-game-page--game-page-screen-achievements"));
  await storyHasSettled(page);
  const award = (name: string) => page.locator(".award", { hasText: name });
  await expect(award("Early bird")).toContainText("Got it");
  await expect(award("Early bird").locator(".got svg")).toBeVisible();
  await expect(award("Early bird")).not.toContainText("New");
  await expect(award("Night owl")).toContainText("New");
  await expect(award("Night owl").locator(".got")).toHaveCount(0);
});

test("Games/Game page / each number says what it is, and the maker sees the bar for their own game", async ({ page }) => {
  await page.goto(storyPath("games-game-page--game-page-screen-ready"));
  await storyHasSettled(page);
  await expect(page.locator(".numbers > div")).toHaveCount(4);
  await expect(page.locator(".numbers")).toContainText(/Dec 2026\s*Updated 3 days ago/);
  for (const box of await page.locator(".numbers > div").all()) await expect(box.locator("small")).not.toBeEmpty();
  await expect(page.locator(".own")).toHaveCount(0);
  await page.goto(storyPath("games-game-page--game-page-screen-own"));
  await storyHasSettled(page);
  await expect(page.locator(".own")).toContainText("This is your game");
  await expect(page.locator(".own").getByRole("button", { name: "Edit in studio" })).toBeEnabled();
  await expect(page.getByRole("button", { name: /^Follow/ })).toHaveCount(0);
});

test("the viewer keeps its buttons on the video, and says where you are at every size", async ({ page }) => {
  const viewer = page.locator("dialog.viewer");
  for (const { viewport: { width, height } } of Object.values(LAYOUTS)) {
    await page.setViewportSize({ width, height });
    await page.goto(storyPath("clips-clips--media-viewer-a-video"));
    await storyHasSettled(page);
    const sideways = height < 500, upright = width < 600;
    // One video on a plain page, with no larger copy of it behind.
    await expect(viewer.locator(".frame video, .frame img")).toHaveCount(1);
    await expect(viewer.locator(".strip")).toBeVisible({ visible: !sideways });
    await expect(viewer.locator(".dots")).toBeVisible({ visible: sideways });
    await expect(viewer.getByRole("button", { name: "Next one" })).toBeVisible({ visible: !upright });
    const media = (await viewer.locator(".media video").boundingBox())!;
    const line = (await viewer.locator(".along").boundingBox())!;
    if (upright) expect(line.y).toBeGreaterThanOrEqual(media.y + media.height);
    else expect(line.y + line.height).toBeLessThanOrEqual(media.y + media.height);
    await expect(viewer.locator(".along")).toContainText(/\d:\d\d \/ \d:\d\d/);
    const close = (await viewer.getByRole("button", { name: "Close" }).boundingBox())!;
    expect(close.x + close.width).toBeGreaterThan(width - 40);
  }
});

test("the review form keeps Post in view, and Play's menu gives its buttons one size sideways", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  for (const story of ["review-shell-write", "play-card-write"]) {
    await page.goto(storyPath("games-reviews--" + story));
    await storyHasSettled(page);
    await expect(page.getByRole("button", { name: "Post my review" }), story).toBeInViewport({ ratio: 1 });
  }
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto(storyPath("games-reviews--play-card-open"));
  await storyHasSettled(page);
  const buttons = page.locator("[data-play-card] .controls .button");
  const boxes = await buttons.evaluateAll(all => all.map(el => el.getBoundingClientRect()).map(({ y, width }) => [Math.round(y), Math.round(width)]));
  expect(boxes.length).toBeGreaterThan(1);
  for (const box of boxes) expect(box).toEqual(boxes[0]!);
});

test("the taste card keeps Report under its rows, from the left", async ({ page }) => {
  for (const { viewport } of Object.values(LAYOUTS)) {
    await page.setViewportSize(viewport);
    await page.goto(storyPath("clips-feed--feed-screen-taste-card-less"));
    await storyHasSettled(page);
    const report = (await page.getByRole("button", { name: "Report this game" }).last().locator("svg").boundingBox())!;
    const title = (await page.getByRole("heading", { name: /More or less/ }).boundingBox())!;
    const more = (await page.getByRole("button", { name: /More/ }).last().boundingBox())!;
    expect(report.y).toBeGreaterThanOrEqual(more.y + more.height);
    expect(Math.abs(report.x - title.x)).toBeLessThan(8);
  }
});
