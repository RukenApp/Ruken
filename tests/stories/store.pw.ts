import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { LAYOUTS } from "../support/phone.ts";
import { waitForState } from "../support/wait.ts";
import { checkAxe } from "../journeys/inbox/check-page.ts";
import { storyHasSettled, storyPath, type StoryEntry } from "./support/story.ts";

const { entries } = JSON.parse(readFileSync("storybook-static/index.json", "utf8")) as {
  entries: Record<string, StoryEntry>;
};
const states: Record<string, string> = { paused: "paused", "store-off": "store-off", none: "none", failed: "failed" };

for (const story of Object.values(entries).filter(entry => entry.title === "Games/Store"))
  test(`Store / ${story.name}`, async ({ page }) => {
    const [place, ...name] = story.name.split(" ");
    await page.goto(storyPath(story.id));
    await storyHasSettled(page);
    const store = page.locator(`[data-store="${place}"]`);
    await waitForState(store, states[name.join(" ")] ?? "ready");
    for (const { viewport } of Object.values(LAYOUTS)) {
      await page.setViewportSize(viewport);
      // Every name and price is whole, also a name of 40 letters.
      expect(
        await store
          .locator(".extra :is(b, .act > *)")
          .evaluateAll(all => all.filter(one => one.scrollWidth > one.clientWidth + 1).map(one => one.textContent)),
      ).toEqual([]);
      await checkAxe(page);
    }
  });

test("the store goes right across the game page, with three extras side by side", async ({ page }) => {
  const [tile, whole] = Object.values(entries)
    .filter(entry => entry.title === "Games/Store" && /^(?:tile|page) ready$/.test(entry.name))
    .sort((a, b) => b.name.localeCompare(a.name));
  const box = (selector: string) =>
    page
      .locator(selector)
      .first()
      .evaluate(one => one.getBoundingClientRect().toJSON() as DOMRect);
  for (const [name, { viewport }] of Object.entries(LAYOUTS)) {
    await page.setViewportSize(viewport);
    await page.goto(storyPath(tile!.id));
    await storyHasSettled(page);
    const store = await box('[data-store="tile"]'),
      main = await box("main.bento");
    expect(main.width - store.width, name).toBeLessThanOrEqual(33);
    // A phone held upright shows the pass and the way to the rest.
    const tops = await page
      .locator(".extras .extra:visible")
      .evaluateAll(all => all.map(one => one.getBoundingClientRect().top));
    expect([tops.length, new Set(tops).size], name).toEqual(name === "phone" ? [0, 0] : [3, 1]);
    const pictures = page.locator(".extra .art:visible");
    for (const ratio of await pictures.evaluateAll(all => all.map(one => one.clientWidth / one.clientHeight)))
      expect(ratio, name).toBeCloseTo(2, 1);

    await page.goto(storyPath(whole!.id));
    await storyHasSettled(page);
    const picture = await box(".big .art"),
      said = await box(".big .words");
    expect(picture.width / picture.height, name).toBeCloseTo(16 / 9, 1);
    expect(said.left >= picture.right, name).toBe(name === "sideways");
  }
});
