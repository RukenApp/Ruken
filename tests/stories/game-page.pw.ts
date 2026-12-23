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
    const share = (await page.locator(".actions .button").boundingBox())!;
    expect(share.y).toEqual(play.y);
    expect(share.height).toEqual(play.height);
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

test("Games/Game page / a time shows only on a known speed and takes the size's place without moving anything", async ({ page }) => {
  const shown = {
    "size": ["Size", "88 MB", "88 megabytes"],
    "speed-at-the-cap": ["Size", "88 MB", "88 megabytes"],
    "speed-measured": ["Ready in", "About 40 sec", "About 40 seconds"],
    "speed-reported": ["Ready in", "About 2 min", "About 2 minutes"],
  };
  // The last screen is narrow enough for a time to take two lines.
  const screens = [...Object.values(LAYOUTS).map(layout => layout.viewport), { width: 700, height: 600 }];
  const places: unknown[] = [];
  for (const [story, [label, seen, spoken]] of Object.entries(shown)) {
    await page.goto(storyPath("games-game-page--game-page-screen-" + story));
    await storyHasSettled(page);
    const box = page.locator(".numbers > div").last();
    await expect(box).toContainText(label!);
    await expect(box.locator("[aria-hidden]")).toHaveText(seen!);
    await expect(box.locator(".unseen")).toHaveText(spoken!);
    const place = [];
    for (const viewport of screens) {
      await page.setViewportSize(viewport);
      place.push(await box.boundingBox(), await page.locator(".heading").boundingBox());
    }
    places.push(place);
  }
  for (const place of places) expect(place).toEqual(places[0]);
});
