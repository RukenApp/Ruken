import { expect, type Locator, type Page } from "@playwright/test";
import { PAD, pressPad, walkTo } from "./pad.ts";
import { tabKey } from "./phone.ts";

/** A page used with one thing alone, from its first control to its last press: the keyboard, or a gamepad and its own keyboard. */
export type Hand = "keys" | "pad";

export function handOn(page: Page, hand: Hand) {
  const pad = hand === "pad",
    keys = page.getByRole("group", { name: "Keyboard" }),
    key = (name: string) => keys.getByRole("button", { name, exact: true });
  /** Goes to a control, one in a frame too. */
  async function to(control: Locator) {
    if (pad) return walkTo(page, control);
    // Focus that stays behind in a frame isn't where the keys go.
    const here = () => control.evaluate(one => one.ownerDocument.activeElement === one && one.ownerDocument.hasFocus());
    for (let step = 0; step < 60 && !(await here()); step++) await page.keyboard.press(tabKey(page));
    expect(
      await here(),
      `${(await control.textContent()) || (await control.getAttribute("name"))} is out of the keyboard's reach`,
    ).toBe(true);
  }
  const press = async (control: Locator) => {
    await to(control);
    await (pad ? pressPad(page, PAD.a) : page.keyboard.press("Enter"));
  };
  return {
    to,
    press,
    /** Types over what a field holds. Small letters, numbers and dots, which is what the gamepad's keyboard has on its two sheets. */
    async type(field: Locator, text: string) {
      await to(field);
      if (!pad) {
        await page.keyboard.press("ControlOrMeta+a");
        await page.keyboard.type(text);
        return expect(field).toHaveValue(text);
      }
      await pressPad(page, PAD.a);
      await expect(keys).toBeVisible();
      for (let left = (await field.inputValue()).length; left > 0; left--) await pressPad(page, PAD.x);
      await expect(field).toHaveValue("");
      for (const one of text) {
        if (!(await key(one).count())) {
          await walkTo(page, key(/\d/.test(one) ? "123" : "ABC"));
          await pressPad(page, PAD.a);
          await expect(key(one)).toBeVisible();
        }
        await walkTo(page, key(one));
        await pressPad(page, PAD.a);
      }
      await expect(field).toHaveValue(text);
      // Menu says Done, which goes on to the next control.
      await pressPad(page, PAD.menu);
      await expect(keys).toHaveCount(0);
    },
  };
}
