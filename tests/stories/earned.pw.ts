import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { LAYOUTS } from "../support/phone.ts";
import { checkAxe } from "../journeys/inbox/check-page.ts";
import { storyHasSettled, storyPath, type StoryEntry } from "./support/story.ts";

const { entries } = JSON.parse(readFileSync("storybook-static/index.json", "utf8")) as {
  entries: Record<string, StoryEntry>;
};
const stories = Object.values(entries).filter(entry => entry.title === "Studio/What you earned");
test("studio.html#c-earn and #c-stmt are both in the catalogue", () => {
  expect(stories.map(s => s.name)).toEqual(expect.arrayContaining(["c-earn", "c-stmt"]));
});

for (const story of stories)
  test("What you earned / " + story.name, async ({ page }) => {
    await page.goto(storyPath(story.id));
    await storyHasSettled(page);
    const pool = page.locator("section[data-earned]");
    await expect(pool).toHaveAttribute(
      "data-state",
      story.name === "failed" ? "failed" : story.name === "off" ? "empty" : "ready",
    );
    const state = (
      {
        off: "none",
        young: "under-18",
        held: "held",
        "so-far": "so-far",
        "c-earn": "so-far",
        paid: "so-far",
      } as Record<string, string>
    )[story.name];
    if (state) await expect(pool).toHaveAttribute("data-earned", state);
    if (story.name === "off") await expect(pool.getByRole("link", { name: "How you're paid" })).toHaveCount(0);
    if (story.name === "young")
      await expect(pool).toContainText("Your money is safe. We can't pay people under 18 yet.");
    if (story.name === "paid") await expect(pool).toContainText("For everything you do on Ruken");
    if (story.name === "c-earn") await expect(pool).toContainText("10 or more players");
    if (story.name === "c-stmt") {
      await expect(pool).toContainText("Fewer than 10 players brought");
      await expect(pool.getByRole("button", { name: /Ask/ })).toHaveCount(2);
    }
    for (const { viewport } of Object.values(LAYOUTS)) {
      await page.setViewportSize(viewport);
      expect(await pool.evaluate(node => node.scrollWidth <= node.clientWidth + 1)).toBe(true);
      await checkAxe(page);
    }
  });
