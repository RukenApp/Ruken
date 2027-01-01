import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { words } from "../../src/lib/words/en.ts";
import { LAYOUTS } from "../support/phone.ts";
import { waitForState } from "../support/wait.ts";
import { storyHasSettled, storyPath, type StoryEntry } from "./support/story.ts";

const index: { entries: Record<string, StoryEntry> } = JSON.parse(readFileSync("storybook-static/index.json", "utf8"));
const states: Record<string, string> = {
  ach: "achievement",
  "ach.anew": "new",
  "ach few": "few",
  "ach long": "achievement",
  xgot: "owned",
  "ach in a test": "new",
  "xgot in a test": "owned",
};
/** Opens a story of the play screen, and gives back its note. */
async function open(page: Page, name: string) {
  await page.goto(
    storyPath(Object.values(index.entries).find(entry => entry.title === "Play/PlayScreen" && entry.name === name)!.id),
  );
  return page.locator("[data-play-note]");
}
test("the card over a game that is getting ready plays its clip once the page is in", async ({ page }) => {
  await open(page, "game");
  await expect(page.locator("[data-game-loading] video")).toHaveAttribute("src", /\.mp4$|^data:|^\//);
});

/** How long a note stays. */
const STAYS_MS = 5000;

for (const [name, state] of Object.entries(states)) {
  test(`Play/PlayScreen / ${name} stays at the top edge, off the middle, and takes no press and no focus`, async ({
    page,
  }) => {
    for (const { viewport } of Object.values(LAYOUTS)) {
      await page.setViewportSize(viewport);
      const note = await open(page, name);
      await expect(note).toHaveAttribute("data-state", state);
      await storyHasSettled(page);
      const box = (await note.boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
      expect(box.y).toBeLessThan(20);
      expect(box.y + box.height, viewport.width + " wide").toBeLessThan(viewport.height / 3);
      const under = await note.evaluate(el => {
        const { x, y, width, height } = el.getBoundingClientRect();
        return {
          pressed: el.contains(document.elementFromPoint(x + width / 2, y + height / 2)),
          focused: el.contains(document.activeElement),
        };
      });
      expect(under).toEqual({ pressed: false, focused: false });
      // The menu tab is drawn over the note wherever a player has put it.
      const tab = page.locator("[data-edge]");
      expect(
        await tab.evaluate(el => {
          const { x, y, width, height } = el.getBoundingClientRect();
          return el.contains(document.elementFromPoint(x + width / 2, y + height / 2));
        }),
      ).toBe(true);
    }
  });
}

test("an achievement fewer than 10 players have says so, and no percent", async ({ page }) => {
  const note = await open(page, "ach few");
  await expect(note).toContainText("Fewer than 10 players have it");
  await expect(note).not.toContainText("%");
});

test("two notes wait their turn", async ({ page }) => {
  await page.clock.install();
  const note = await open(page, "ach two");
  await expect(note).toContainText("Coin keeper");
  await expect(note).not.toContainText("Pond hopper");
  await page.clock.fastForward(STAYS_MS);
  await expect(note).toContainText("Pond hopper");
  await expect(note).not.toContainText("Coin keeper");
  await page.clock.fastForward(STAYS_MS);
  await waitForState(note, "hidden");
});

test("the first note comes into a line that was there before it, empty, while the game is played", async ({ page }) => {
  const note = await open(page, "ach later"),
    says = page.locator("[data-play-screen] > [role=status]");
  await waitForState(page.locator("[data-play-screen]"), "playing");
  await expect(says).toHaveCount(1);
  await expect(says).toBeEmpty();
  await expect(note).toHaveCount(0);
  await says.evaluate(el => {
    el.dataset.known = "yes";
  });
  await page.evaluate(() => window.dispatchEvent(new Event("story-earns")));
  await expect(says).toContainText("Coin keeper");
  // The same element, and the only one that speaks.
  await expect(says).toHaveAttribute("data-known", "yes");
  await expect(says.locator("[role], [aria-live]")).toHaveCount(0);
});

test("a note that comes while the game is paused waits, and is read out once", async ({ page }) => {
  await page.clock.install();
  const note = await open(page, "ach held");
  await waitForState(note, "hidden");
  await expect(note).toHaveText("");
  await note.evaluate(el => {
    let said = 0;
    new MutationObserver(changes => {
      for (const { addedNodes } of changes)
        for (const added of addedNodes)
          if (added instanceof Element && added.matches(".line")) document.body.dataset.said = String(++said);
    }).observe(el, { childList: true });
  });
  await page.clock.fastForward(STAYS_MS * 2);
  await expect(note).toHaveText("");
  await page.getByRole("button", { name: words.playCard.keep, exact: true }).click();
  await expect(note).toContainText("Coin keeper");
  await page.clock.fastForward(STAYS_MS);
  await waitForState(note, "hidden");
  await expect(page.locator("body")).toHaveAttribute("data-said", "1");
});
