// The Studio's questions shut away what was typed while an answer is saved. When Ruken refuses it, the focus is back where it was.
import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { storyHasSettled, storyPath, type StoryEntry } from "./support/story.ts";

const { entries } = JSON.parse(readFileSync("storybook-static/index.json", "utf8")) as {
  entries: Record<string, StoryEntry>;
};

for (const [title, name] of [
  ["Studio/Achievements", "question how"],
  ["Studio/Store", "question name"],
  ["Studio/Adding a game", "q-line"],
] as const)
  test(`${title} / ${name}: a refused save gives the focus back`, async ({ page }) => {
    let answers = 0;
    await page.route("**/api/make/**", route => {
      answers++;
      return route.fulfill({
        status: 409,
        json: { problem: "This changed while you were here. Load the page again." },
      });
    });
    await page.goto(storyPath(Object.values(entries).find(entry => entry.title === title && entry.name === name)!.id));
    await storyHasSettled(page);
    const field = page.getByRole("textbox"),
      later = page.getByRole("button", { name: "Finish later" }),
      alert = page.getByRole("alert");
    await field.fill("Find every golden leaf");
    await field.press("Enter");
    await expect(alert).toHaveText("This changed while you were here. Load the page again.");
    await expect(field).toBeFocused();
    await later.focus();
    await page.keyboard.press("Enter");
    await expect.poll(() => answers).toBe(2);
    await expect(alert).toBeVisible();
    await expect(later).toBeFocused();
  });
