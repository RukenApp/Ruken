import { expect, test } from "@playwright/test";
import { openApp, pageRoot } from "../../support/phone.ts";
import { waitForState } from "../../support/wait.ts";
import { checkPage } from "../inbox/check-page.ts";
import { question } from "./help.ts";

test("a studio page's own top row stays clear of the menu, and the app's row takes its place with no connection", async ({
  page,
  context,
}, info) => {
  const { finish } = await question(page, info, undefined, ["956"]);
  try {
    // One page with the menu, and one that has it only on a computer.
    for (const [path, menu] of [
      ["/make", true],
      ["/studio/creator", info.project.name.endsWith("computer")],
    ] as const) {
      await openApp(page, path);
      await waitForState(pageRoot(page), "ready");
      const own = page.locator("[data-room-top]"),
        back = own.getByRole("link", { name: "Studio" });
      await checkPage(page);
      await expect(page.locator("header.top")).toHaveCount(1);
      const link = (await back.boundingBox())!,
        bar = page.locator("[data-pad-menubar]");
      await expect(bar).toBeVisible({ visible: menu });
      if (menu) {
        const places = (await bar.boundingBox())!;
        const apart =
          link.x >= places.x + places.width ||
          link.x + link.width <= places.x ||
          link.y >= places.y + places.height ||
          link.y + link.height <= places.y;
        expect(apart, "Back is clear of the menu").toBe(true);
      } else {
        const [left, right] = await own.evaluate(row => {
          const { paddingLeft, paddingRight } = getComputedStyle(row);
          return [paddingLeft, paddingRight];
        });
        expect(left, "the row keeps no room for a menu that isn't there").toBe(right);
      }
      await context.setOffline(true);
      await waitForState(pageRoot(page), "offline");
      await expect(own).toHaveCount(0);
      await expect(page.locator("header.top").getByRole("button", { name: "Language" })).toBeVisible();
      await context.setOffline(false);
      await page.getByRole("button", { name: "Try again" }).click();
      await waitForState(pageRoot(page), "ready");
      await expect(own).toHaveCount(1);
      await back.click();
      await expect(page).toHaveURL(/\/studio$/);
    }
  } finally {
    await context.setOffline(false);
    await finish();
  }
});
