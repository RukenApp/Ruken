import { expect, test, type Locator, type Page, type TestInfo } from "@playwright/test";
import { player } from "../../support/feed-actions.ts";
import { PAD, plugInPad, pressPad } from "../../support/pad.ts";
import { openApp, tabKey } from "../../support/phone.ts";
import { pageHasSettled, waitForState } from "../../support/wait.ts";
import { button, remove, target, top } from "./person.ts";

async function block(page: Page, info: TestInfo, pad: boolean) {
  const account = await player(page, info, pad ? "759" : "758");
  if (pad) await plugInPad(page);
  const press = () => (pad ? pressPad(page, PAD.a) : page.keyboard.press("Enter"));
  async function reach(control: Locator, direction: number) {
    // While a card rises, its lower buttons are off the screen, so the pad's first press would land on one at its top.
    await pageHasSettled(page);
    for (let i = 0; i < 9 && !(await control.evaluate(el => el === document.activeElement)); i++) {
      if (pad) await pressPad(page, direction);
      else await page.keyboard.press(tabKey(page));
    }
    await expect(control).toBeFocused();
    await press();
  }
  try {
    await openApp(page, "/@" + target);
    const more = button(page, "More");
    await reach(more, PAD.right);
    await waitForState(page.locator("#pmenu"), "rest");
    await reach(page.getByRole("button", { name: /^Block / }), PAD.down);
    await waitForState(page.locator("#pmenu"), "asking");
    await reach(button(page, "Block"), PAD.up);
    await expect(top(page)).toHaveAttribute("data-relation", "blocked");
    await expect(more).toBeFocused();
  } finally {
    await remove(page, "block");
    await account.finish();
  }
}

test("block works with keys alone", async ({ page }, info) => block(page, info, false));
test("block works with a gamepad", async ({ page }, info) => block(page, info, true));
