// Ruken is built for Safari 16.4, which has no `checkVisibility()` (17.4) and no popover (17.0). The browsers these tests run in have
// both, so each test takes them away first, and then does what someone with that Safari does.
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { isShown } from "../../src/lib/is-shown.ts";
import { PAD, plugInPad, pressPad } from "../support/pad.ts";
import { storyHasSettled, storyPath, type StoryEntry } from "./support/story.ts";

const entries = Object.values(
  (
    JSON.parse(readFileSync(join(process.cwd(), "storybook-static/index.json"), "utf8")) as {
      entries: Record<string, StoryEntry>;
    }
  ).entries,
);

async function openOld(page: Page, name: string) {
  const story = entries.find(entry => entry.type === "story" && entry.name === name);
  if (!story) throw new Error(`No story named "${name}"`);
  await plugInPad(page);
  await page.addInitScript(() => {
    Reflect.deleteProperty(Element.prototype, "checkVisibility");
    for (const one of ["popover", "showPopover", "hidePopover", "togglePopover"])
      Reflect.deleteProperty(HTMLElement.prototype, one);
    const matches = Element.prototype.matches;
    Element.prototype.matches = function (this: Element, selector: string) {
      if (selector.includes(":popover-open")) throw new DOMException("This browser doesn't know it", "SyntaxError");
      return matches.call(this, selector);
    } as typeof matches;
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(storyPath(story.id));
  await storyHasSettled(page);
  expect(
    await page.evaluate(() => "checkVisibility" in Element.prototype || "showPopover" in HTMLElement.prototype),
  ).toBe(false);
}
const focusedName = (page: Page) =>
  page.evaluate(
    () => document.activeElement?.getAttribute("aria-label") ?? document.activeElement?.textContent?.trim(),
  );
const layers = (page: Page) => page.locator(".rk-on-top");

test("what is drawn is the same with the browser's own answer and without it", async ({ page }) => {
  await page.setContent(`
    <button id="plain">Yes</button>
    <button id="away" hidden>No</button>
    <div style="display: none"><button id="in-away">No</button></div>
    <div style="visibility: hidden"><button id="unseen">No</button><button id="seen-again" style="visibility: visible">Yes</button></div>
    <div id="no-box" style="display: contents"><button id="in-no-box">Yes</button></div>
    <button id="tiny" style="position: absolute; width: 0; height: 0; padding: 0; border: 0"></button>
    <button id="clear" style="opacity: 0">Yes</button>
    <button id="below" style="position: absolute; top: 9000px">Yes</button>`);
  const answers = () =>
    page.evaluate<Record<string, boolean[]>>(`(() => {
    const isShown = ${isShown.toString()};
    const all = [...document.querySelectorAll("[id]"), Object.assign(document.createElement("button"), { id: "not-in-page" })];
    return Object.fromEntries(all.map(one => [one.id, [isShown(one), isShown(one, { visibility: true })]]));
  })()`);
  const own = await answers();
  expect(own).toEqual({
    plain: [true, true],
    away: [false, false],
    "in-away": [false, false],
    unseen: [true, false],
    "seen-again": [true, true],
    "no-box": [false, false],
    "in-no-box": [true, true],
    tiny: [true, true],
    clear: [true, true],
    below: [true, true],
    "not-in-page": [false, false],
  });
  await page.evaluate(() => Reflect.deleteProperty(Element.prototype, "checkVisibility"));
  expect(await answers()).toEqual(own);
});

test("a list opens over its card, right at its button, and the gamepad picks in it", async ({ page }) => {
  await openOld(page, "Card, with fields");
  const card = page.locator("dialog").first(),
    month = card.getByRole("button", { name: /^Month/ }),
    list = page.getByRole("listbox", { name: "Month" });
  await month.focus();
  await pressPad(page, PAD.a);
  await expect(list).toBeVisible();
  await expect.poll(() => focusedName(page)).toBe("January");
  expect(
    await list.evaluate(one => {
      const { left, top, width } = one.getBoundingClientRect();
      return one.contains(document.elementFromPoint(left + width / 2, top + 20));
    }),
    "nothing lies over the list",
  ).toBe(true);
  expect(Math.abs((await list.boundingBox())!.x - (await month.boundingBox())!.x)).toBeLessThanOrEqual(1);
  await pressPad(page, PAD.down);
  await expect.poll(() => focusedName(page)).toBe("February");
  await pressPad(page, PAD.a);
  await expect(list).toBeHidden();
  await expect(month).toHaveAccessibleName("Month, February");
  await expect(month).toBeFocused();
  // Back closes the list and leaves the card open.
  await pressPad(page, PAD.a);
  await expect(list).toBeVisible();
  await pressPad(page, PAD.b);
  await expect(list).toBeHidden();
  await expect(card).toHaveAttribute("open");
  await expect(layers(page)).toHaveCount(0);
});

test("a press on the list's own button closes it, and a press beside it does too", async ({ page }) => {
  await openOld(page, "Card, with fields");
  const card = page.locator("dialog").first(),
    month = card.getByRole("button", { name: /^Month/ }),
    list = page.getByRole("listbox", { name: "Month" });
  const { x, y, width, height } = (await month.boundingBox())!;
  for (const [across, down] of [
    [x + width / 2, y + height / 2],
    [5, 5],
  ] as const) {
    await month.click();
    await expect(list).toBeVisible();
    await page.mouse.click(across, down);
    await expect(list).toBeHidden();
    await expect(month).toHaveAttribute("aria-expanded", "false");
    await expect(layers(page)).toHaveCount(0);
    await expect(card).toHaveAttribute("open");
  }
});

test("a list goes away with its card, and the page can be used again", async ({ page }) => {
  await openOld(page, "Card, with fields");
  const card = page.locator("dialog").first();
  await page.evaluate(() => {
    const behind = Object.assign(document.createElement("button"), { textContent: "Behind" });
    behind.style.cssText = "position: fixed; top: 0; left: 0";
    document.body.append(behind);
  });
  await card.getByRole("button", { name: /^Month/ }).click();
  await expect(page.getByRole("listbox", { name: "Month" })).toBeVisible();
  // As when what the card asked for is done, and it closes by itself.
  await card.evaluate((one: HTMLDialogElement) => one.close());
  await expect(layers(page)).toHaveCount(0);
  await page.getByRole("button", { name: "Behind", exact: true }).click();
});

test("a time is picked on a page with no card, and Escape closes a list", async ({ page }) => {
  await openOld(page, "TimePicker, none picked");
  const hour = page.getByRole("button", { name: /^Hour/ }),
    list = page.getByRole("listbox", { name: "Hour" });
  await hour.click();
  await list.getByRole("option", { name: "7", exact: true }).click();
  await expect(hour).toHaveAccessibleName("Hour, 7");
  await hour.click();
  await expect(list).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(list).toBeHidden();
  await expect(hour).toBeFocused();
  await expect(layers(page)).toHaveCount(0);
});

test("the gamepad keyboard types over a card, Back puts it away and Menu moves on", async ({ page }) => {
  await openOld(page, "Card, with fields");
  const card = page.locator("dialog").first(),
    field = card.getByRole("textbox", { name: "Your name" }),
    keys = page.getByRole("group", { name: "Keyboard" });
  await expect(keys).toHaveCount(0);
  await field.focus();
  await pressPad(page, PAD.a);
  await expect(keys).toHaveAttribute("data-state", "letters");
  await expect.poll(() => focusedName(page)).toBe("e");
  await pressPad(page, PAD.a);
  await expect(field).toHaveValue("Same");
  const { bottom, width } = await keys.evaluate(one => one.getBoundingClientRect().toJSON() as DOMRect);
  expect(Math.abs(bottom - 900)).toBeLessThanOrEqual(1);
  expect(width).toBeGreaterThan(300);
  await pressPad(page, PAD.b);
  await expect(keys).toHaveCount(0);
  await expect(card).toHaveAttribute("open");
  await expect(field).toBeFocused();
  await pressPad(page, PAD.a);
  await expect(keys).toHaveAttribute("data-state", "letters");
  await pressPad(page, PAD.menu);
  await expect(keys).toHaveCount(0);
  await expect(card.getByRole("button", { name: "Make my account" })).toBeFocused();
  await expect(layers(page)).toHaveCount(0);
});

test("the gamepad keyboard types on a page with no card", async ({ page }) => {
  await openOld(page, "GamepadKeyboard, letters");
  const keys = page.getByRole("group", { name: "Keyboard" });
  await expect.poll(() => focusedName(page)).toBe("e");
  await pressPad(page, PAD.a);
  await expect(page.getByRole("textbox", { name: "Name your game" })).toHaveValue("Froge");
  await pressPad(page, PAD.menu);
  await expect(keys).toHaveCount(0);
  await expect(layers(page)).toHaveCount(0);
});
