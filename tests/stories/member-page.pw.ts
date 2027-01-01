import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { words as people } from "../../src/lib/words/people/en.ts";
import { LAYOUTS } from "../support/phone.ts";
import { waitForState } from "../support/wait.ts";
import { storyHasSettled, storyPath, type StoryEntry } from "./support/story.ts";

const { entries } = JSON.parse(readFileSync("storybook-static/index.json", "utf8")) as {
  entries: Record<string, StoryEntry>;
};
const stories = Object.values(entries).filter(
  entry => entry.title === "Profiles/MakerPage" && entry.name.startsWith("player "),
);

for (const story of stories) {
  test(`Member page / ${story.name}`, async ({ page }) => {
    await page.goto(storyPath(story.id));
    await storyHasSettled(page);
    const root = page.locator("[data-maker-page]");
    const [, part, state] = story.name.split(" ");
    if (part === "reposts" || part === "reviews") {
      const panel = root.locator('[data-person-tab="' + part + '"]');
      await waitForState(panel, state!);
      await expect(panel).toBeVisible();
    } else if (part === "friend") {
      await expect(root).toHaveAttribute("data-relation", "friend");
      await expect(root).toHaveAttribute("data-privacy", "open");
      await expect(root.getByRole("region", { name: people.activity.title, exact: true })).toBeVisible();
    } else if (part === "failed" || part === "loading") await waitForState(root, part);
    else await expect(root).toHaveAttribute("data-privacy", part!);

    if (process.env.AXE_PATH) {
      await page.addScriptTag({ path: process.env.AXE_PATH });
      for (const { viewport } of Object.values(LAYOUTS)) {
        await page.setViewportSize(viewport);
        const violations = await root.evaluate(async element => {
          const { axe } = window as unknown as {
            axe: { run(node: Element, options: { runOnly: string[] }): Promise<{ violations: unknown[] }> };
          };
          return (await axe.run(element, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] })).violations;
        });
        expect(violations).toEqual([]);
      }
    }
  });
}

test("the shapes of a list on its way stand side by side, so that what is below hardly moves when it comes", async ({
  page,
}) => {
  const story = stories.find(entry => entry.name === "player reposts loading")!;
  for (const { viewport } of Object.values(LAYOUTS)) {
    await page.setViewportSize(viewport);
    await page.goto(storyPath(story.id));
    await storyHasSettled(page);
    const tiles = page.locator('[data-person-tab="reposts"] [role="status"] > *');
    const [first, second] = [await tiles.nth(0).boundingBox(), await tiles.nth(1).boundingBox()];
    expect(second!.y).toBe(first!.y);
    expect(second!.x).toBeGreaterThan(first!.x + first!.width);
  }
});
