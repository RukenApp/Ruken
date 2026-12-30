// A game's own page in the Studio: a card opened from the foot of the page stays whole, and the page stays where it was.
import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { LAYOUTS } from "../support/phone.ts";
import { storyHasSettled, storyPath, type StoryEntry } from "./support/story.ts";

const { entries } = JSON.parse(readFileSync("storybook-static/index.json", "utf8")) as {
  entries: Record<string, StoryEntry>;
};
const idOf = (name: string) =>
  Object.values(entries).find(entry => entry.title === "Studio/Adding a game" && entry.name === name)!.id;

for (const { viewport } of Object.values(LAYOUTS))
  for (const [name, press] of [
    ["live", "Take Moss Runner off Ruken"],
    ["live fans", "Fan clips and streams"],
  ] as const)
    test(`the question under ${press} is whole at ${viewport.width}x${viewport.height}, and the page stays where it was`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await page.goto(storyPath(idOf(name)));
      await storyHasSettled(page);
      const button = page.locator(".studio").getByRole(name === "live" ? "button" : "switch", { name: press });
      await button.scrollIntoViewIfNeeded();
      const before = await page.evaluate(() => scrollY);
      await button.press("Enter");
      const card = page.getByRole("dialog"),
        heading = card.getByRole("heading");
      await expect(card).toBeVisible();
      await storyHasSettled(page);
      await expect(heading).toBeInViewport({ ratio: 1 });
      expect(await page.evaluate(() => scrollY)).toBe(before);
    });

test("someone who can edit isn't told how many reviews wait, as only an Owner answers them", async ({ page }) => {
  await page.goto(storyPath(idOf("live for someone who can edit")));
  await storyHasSettled(page);
  const tile = page.locator(".studio").getByRole("link", { name: /^Reviews/ });
  await expect(tile).toContainText("4.6 from 48");
  await expect(tile).not.toContainText("new");
});

for (const [name, told] of [
  ["YourGames list", true],
  ["YourGames where they can edit", false],
] as const)
  test(`${name}: a game that waits ${told ? "says its maker hears in the inbox" : "promises nothing to someone who isn't told"}`, async ({
    page,
  }) => {
    await page.goto(storyPath(idOf(name)));
    await storyHasSettled(page);
    const line = page.locator(".studio a.game .hint").filter({ hasText: /^Sent / });
    await expect(line).toHaveCount(1);
    if (told) await expect(line).toContainText("We'll tell you in your Studio inbox.");
    else await expect(line).not.toContainText("We'll tell you");
  });
