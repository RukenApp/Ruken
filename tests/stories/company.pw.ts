// About and the Press kit with the AI looking first, which the built app doesn't do yet (src/features/pages/check.ts), and
// a copy the browser refuses.
import { expect, test } from "@playwright/test";
import { words as w } from "../../src/lib/words/company/en.ts";
import { storyHasSettled, storyPath } from "./support/story.ts";

for (const [who, look, other] of [
  ["person", "today", "ai"],
  ["ai", "later", "person"],
] as const)
  for (const name of ["about", "press"])
    test(`${name} says who looks at a game, once: ${look}`, async ({ page }) => {
      await page.goto(storyPath(`pages-company--${name}-${look}`));
      await storyHasSettled(page);
      await expect(page.locator("#the-page").getByText(w.looks[who])).toHaveCount(1);
      await expect(page.locator("#the-page").getByText(w.looks[other])).toHaveCount(0);
    });

test("a copy the browser refuses never says Copied", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async () => {
          document.body.dataset.asked = "yes";
          throw new Error("refused");
        },
      },
    });
  });
  await page.goto(storyPath("pages-company--press-today"));
  await storyHasSettled(page);
  const copy = page.getByRole("button", { name: w.press.copy, exact: true });
  await copy.click();
  await expect(page.locator("body")).toHaveAttribute("data-asked", "yes");
  await expect(copy).toHaveAttribute("data-state", "rest");
});
