import { expect, test } from "@playwright/test";
import { LAYOUTS } from "../support/phone.ts";
import { storyHasSettled, storyPath } from "./support/story.ts";

for (const story of ["fan-clip", "long-fan-clip"])
  test("Creator in the feed / " + story, async ({ page }) => {
    await page.goto(storyPath("clips-feed--" + story));
    for (const { viewport } of Object.values(LAYOUTS)) {
      await page.setViewportSize(viewport);
      await storyHasSettled(page);
      const info = page.locator(".info[data-post]");
      await expect(info.getByRole("link").first()).toHaveAttribute("href", "/@rosa");
      await expect(info.getByRole("link").last()).toHaveText("by Pixel");
      await expect(info.locator(".play")).toBeInViewport();
      expect(await info.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    }
  });
