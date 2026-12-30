import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { LAYOUTS } from "../support/phone.ts";
import { checkAxe } from "../journeys/inbox/check-page.ts";
import { storyHasSettled, storyPath, type StoryEntry } from "./support/story.ts";

const { entries } = JSON.parse(readFileSync("storybook-static/index.json", "utf8")) as {
  entries: Record<string, StoryEntry>;
};
const stories = Object.values(entries).filter(
  entry =>
    entry.title === "Studio/Creator pool" ||
    (entry.title === "Pages/How a studio's money is shared" && entry.name === "Public split"),
);
const states = ["off", "on", "asked", "to-answer", "changing", "shares-asked"];

test("studio.html#cpool covers every pool state", () => {
  expect(stories.map(story => story.name)).toEqual(expect.arrayContaining([...states, "Public split"]));
});

for (const story of stories)
  test("Creator pool / " + story.name, async ({ page }) => {
    await page.goto(storyPath(story.id));
    await storyHasSettled(page);
    const pool = page.locator("section.studio, section.shared").first();
    await expect(pool).toHaveAttribute("data-state", /.+/);
    if (story.name === "Money card") {
      await expect(pool.locator("[data-pool]")).toContainText("$64.40 to 3 creators");
      await expect(pool.locator("[data-pool]")).not.toContainText("players");
    } else if (story.name === "Statement lines") {
      await pool.locator("summary").filter({ hasText: "Creator pool ·" }).click();
      await expect(pool.locator("details[open]")).toContainText("Moss Runner");
      await expect(pool).toContainText("Creator pool adjustment");
    } else if (story.name === "Public split") {
      await expect(pool).toContainText("First, 10% goes to the creator pool");
      await expect(pool).not.toContainText("$");
    } else await expect(pool).toHaveAttribute("data-state", "ready");
    if (states.includes(story.name)) await expect(pool).toHaveAttribute("data-pool", story.name);
    if (story.name.endsWith("small")) {
      await expect(pool.locator("[data-players]")).toHaveCount(0);
      await expect(pool.locator("[data-creator] strong")).toHaveCount(0);
      await expect(pool).not.toContainText("38 players");
      await expect(pool.locator("[data-creator] > span:last-child")).toHaveText(
        story.name.startsWith("36")
          ? ["36 players", "Fewer than 10 players", "Fewer than 10 players"]
          : ["15 players", "14 players", "Fewer than 10 players"],
      );
    }
    for (const { viewport } of Object.values(LAYOUTS)) {
      await page.setViewportSize(viewport);
      expect(await pool.evaluate(node => node.scrollWidth <= node.clientWidth + 1)).toBe(true);
      await checkAxe(page);
    }
  });
