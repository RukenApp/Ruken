// How we choose and For makers with the AI looking first, which the built app doesn't do yet (src/features/pages/check.ts).
import { expect, test } from "@playwright/test";
import { words as w } from "../../src/lib/words/makerpages/en.ts";
import { storyHasSettled, storyPath } from "./support/story.ts";

for (const who of ["person", "ai"] as const) {
  const look = who === "ai" ? "later" : "today";
  const other = who === "ai" ? "person" : "ai";

  test(`How we choose lists what happens to a game: ${look}`, async ({ page }) => {
    await page.goto(storyPath("pages-choose-and-makers--how-we-choose-" + look));
    await storyHasSettled(page);
    await expect(page.locator("#the-page ol b")).toHaveText(w.choose.steps[who].map(({ title }) => title));
  });

  test(`For makers says who looks at a game, twice: ${look}`, async ({ page }) => {
    await page.goto(storyPath("pages-choose-and-makers--for-makers-" + look));
    await storyHasSettled(page);
    await expect(page.locator("#the-page").getByText(w.looks[who])).toHaveCount(2);
    await expect(page.locator("#the-page").getByText(w.looks[other])).toHaveCount(0);
  });
}
