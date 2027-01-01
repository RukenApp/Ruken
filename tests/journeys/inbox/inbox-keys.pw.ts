import { expect, test } from "@playwright/test";
import { PAD, plugInPad, pressPad } from "../../support/pad.ts";
import { tabKey } from "../../support/phone.ts";
import { waitForState } from "../../support/wait.ts";
import { member } from "./member.ts";

test("the inbox works with keys alone", async ({ page }, info) => {
  const { talk, open, screen, finish } = await member(page, info, "837");
  try {
    const id = await talk();
    await open();
    // On a wide screen the menu is drawn above the page, so it comes before it.
    const menu = page.locator("nav.menu");
    if (await screen.evaluate(el => !!(document.querySelector("nav.menu")!.compareDocumentPosition(el) & 4)))
      for (let stop = await menu.locator("a:visible, button:visible").count(); stop > 0; stop--) {
        await page.keyboard.press(tabKey(page));
        await expect(menu.locator(":focus")).toHaveCount(1);
      }
    for (const name of ["Back", "Alerts", "Everything"]) {
      await page.keyboard.press(tabKey(page));
      await expect(screen.getByRole("button", { name, exact: true })).toBeFocused();
    }
    await page.keyboard.press("ArrowRight");
    await expect(screen.getByRole("button", { name: "Answers" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL("/inbox?show=answers");
    await waitForState(screen, "ready");
    await expect(screen.getByRole("button", { name: "Answers" })).toBeFocused();
    await page.keyboard.press(tabKey(page));
    await page.keyboard.press(tabKey(page));
    await expect(screen.getByRole("link")).toBeFocused();
    await page.keyboard.press("Space");
    await expect(page).toHaveURL("/g/test-orbit-hop/talks/" + id);
  } finally {
    await finish();
  }
});

test("the inbox works with a gamepad", async ({ page }, info) => {
  const { talk, open, screen, finish } = await member(page, info, "838");
  try {
    await plugInPad(page);
    await talk();
    await open();
    await pressPad(page, PAD.down);
    await expect(screen.getByRole("button", { name: "Everything" })).toBeFocused();
    await pressPad(page, PAD.right);
    await pressPad(page, PAD.a);
    await expect(page).toHaveURL("/inbox?show=answers");
    await waitForState(screen, "ready");
    await pressPad(page, PAD.down);
    await expect(screen.getByRole("link")).toBeFocused();
    await pressPad(page, PAD.b);
    await expect(page).toHaveURL("/feed");
  } finally {
    await finish();
  }
});
