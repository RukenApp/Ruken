// The gamepad's own jobs on the blocks that carry them (spec 2026-12-12, criterion 5): Back closes a Card and a card
// holding typed words asks first; the shoulders step Tabs; the back triggers step the MenuBar and View jumps the ring
// to its lit place; the right stick scrolls; the middle button and GamepadHelpButton open GamepadHelpCard; the help
// button shows only while a pad is in use. Each waits on `data-state` or the focus, never on a clock.
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PAD, plugInPad, pressPad } from "../support/pad.ts";
import { storyHasSettled, storyPath, type StoryEntry } from "./support/story.ts";

const entries = Object.values(
  (JSON.parse(readFileSync(join(process.cwd(), "storybook-static/index.json"), "utf8")) as { entries: Record<string, StoryEntry> })
    .entries,
);

async function open(page: Page, name: string): Promise<void> {
  const story = entries.find((entry) => entry.type === "story" && entry.name === name);
  if (story === undefined) throw new Error(`No story named "${name}"`);
  await plugInPad(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(storyPath(story.id));
  await storyHasSettled(page);
}

const focusedName = (page: Page) =>
  page.evaluate(() => document.activeElement?.getAttribute("aria-label") ?? document.activeElement?.textContent?.trim());

test("Back closes a card", async ({ page }) => {
  await open(page, "Card, open");
  const card = page.locator("dialog");
  await expect(card).toHaveAttribute("data-state", "open");
  await pressPad(page, PAD.b);
  await expect(card).toHaveAttribute("data-state", "closed");
  await expect(card).not.toHaveAttribute("open");
});

test("a card holding typed words asks Leave without saving? first, and Back keeps editing", async ({ page }) => {
  await open(page, "Card, holds typed words");
  const card = page.locator("dialog");
  await pressPad(page, PAD.b);
  await expect(card).toHaveAttribute("data-state", "asking");
  await expect(card).toHaveAttribute("aria-label", "Leave without saving?");
  await pressPad(page, PAD.b);
  await expect(card).toHaveAttribute("data-state", "open");
  await pressPad(page, PAD.b);
  await page.getByRole("button", { name: "Leave", exact: true }).click();
  await expect(card).toHaveAttribute("data-state", "closed");
});

test("a card with a step before it is stacked, and shows Back", async ({ page }) => {
  await open(page, "Card, stacked by Back");
  await expect(page.locator("dialog")).toHaveAttribute("data-state", "stacked");
  await expect(page.getByRole("button", { name: "Back" })).toBeVisible();
});

test("the shoulders step through tabs", async ({ page }) => {
  await open(page, "Tabs, five");
  const tabs = page.locator("[data-pad-tabs]");
  await expect(tabs).toHaveAttribute("data-state", "talk");
  await pressPad(page, PAD.rb);
  await expect(tabs).toHaveAttribute("data-state", "reviews");
  await pressPad(page, PAD.lb);
  await pressPad(page, PAD.lb);
  await expect(tabs).toHaveAttribute("data-state", "clips");
});

test("the back triggers step the menu bar, and View jumps the ring to its lit place", async ({ page }) => {
  await open(page, "MenuBar, feed lit");
  await pressPad(page, PAD.rt);
  expect(await focusedName(page)).toBe("Search");
  await pressPad(page, PAD.rt);
  expect(await focusedName(page)).toBe("Studio");
  await pressPad(page, PAD.lt);
  await pressPad(page, PAD.lt);
  expect(await focusedName(page)).toBe("Feed");
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await pressPad(page, PAD.view);
  expect(await focusedName(page)).toBe("Feed");
});

test("the right stick scrolls", async ({ page }) => {
  await open(page, "Card, long");
  await pressPad(page, PAD.down);
  const card = page.locator("dialog");
  const before = await card.evaluate((el) => el.scrollTop);
  await page.evaluate(async () => {
    const pad = (window as unknown as { standInPad: { stick(y: number): void; frames(n: number): Promise<void> } }).standInPad;
    pad.stick(1);
    await pad.frames(3);
    pad.stick(0);
    await pad.frames(2);
  });
  expect(await card.evaluate((el) => el.scrollTop)).toBeGreaterThan(before);
});

test("the middle button opens the gamepad help card", async ({ page }) => {
  await open(page, "GamepadHelpCard, closed");
  const card = page.locator("dialog");
  await expect(card).toHaveAttribute("data-state", "closed");
  await pressPad(page, PAD.home);
  await expect(card).toHaveAttribute("data-state", "open");
  await expect(card.locator(".label")).toHaveCount(8);
});

test("the gamepad help button shows only while a pad is in use, and asks for help", async ({ page }) => {
  await open(page, "GamepadHelpButton");
  const button = page.getByRole("button", { name: "Gamepad help" });
  await page.keyboard.press("Shift");
  await expect(button).toBeHidden();
  await pressPad(page, PAD.down);
  await expect(button).toBeVisible();
  await page.evaluate(() => addEventListener("rk-pad-help", () => (document.body.dataset.asked = "yes")));
  await pressPad(page, PAD.a);
  await expect(page.locator("body")).toHaveAttribute("data-asked", "yes");
});

test("the gamepad keyboard types with A, deletes with X, and Menu puts it away", async ({ page }) => {
  await open(page, "GamepadKeyboard, letters");
  const field = page.getByRole("textbox", { name: "Name your game" });
  const keys = page.getByRole("group", { name: "Keyboard" });
  await expect(keys).toHaveAttribute("data-state", "letters");
  // The ring starts on "e", in the middle of the top row, as the mockup lights it; right moves it to "r".
  await expect.poll(() => focusedName(page)).toBe("e");
  await pressPad(page, PAD.right);
  await expect.poll(() => focusedName(page)).toBe("r");
  await pressPad(page, PAD.a);
  await expect(field).toHaveValue("Frogr");
  await pressPad(page, PAD.x);
  await expect(field).toHaveValue("Frog");
  await pressPad(page, PAD.menu);
  await expect(keys).toHaveCount(0);
});

test("the numbers keyboard has only numbers, Delete and Done", async ({ page }) => {
  await open(page, "GamepadKeyboard, numbers");
  const keys = page.getByRole("group", { name: "Keyboard" });
  await expect(keys).toHaveAttribute("data-state", "numbers");
  await expect(keys.getByRole("button")).toHaveText(["1", "2", "3", "4", "5", "6", "7", "8", "9", "0", "Delete", "Done"]);
});

test("123 and ABC keep the ring on a key", async ({ page }) => {
  await open(page, "GamepadKeyboard, letters");
  const keys = page.getByRole("group", { name: "Keyboard" });
  await expect.poll(() => focusedName(page)).toBe("e");
  await keys.getByRole("button", { name: "123" }).focus();
  await pressPad(page, PAD.a);
  await expect(keys).toHaveAttribute("data-state", "numbers");
  await expect.poll(() => focusedName(page)).toBe("ABC");
  await pressPad(page, PAD.a);
  await expect(keys).toHaveAttribute("data-state", "letters");
  await expect.poll(() => focusedName(page)).toBe("123");
});

test("A on a field in a card brings the keyboard up; Done moves on to the next control and Back returns", async ({ page }) => {
  await open(page, "Card, with fields");
  const card = page.locator("dialog");
  const field = card.getByRole("textbox", { name: "Your name" });
  const keys = page.getByRole("group", { name: "Keyboard" });
  await expect(keys).toHaveCount(0);
  await field.focus();
  await pressPad(page, PAD.a);
  await expect(keys).toHaveAttribute("data-state", "letters");
  await expect.poll(() => focusedName(page)).toBe("e");
  await pressPad(page, PAD.a);
  await expect(field).toHaveValue("Same");
  // Back puts the keys away and the ring on the field; the card stays open.
  await pressPad(page, PAD.b);
  await expect(keys).toHaveCount(0);
  await expect(card).toHaveAttribute("open");
  await expect(field).toBeFocused();
  // Menu says Done: the ring moves on to the next control, the card's main button.
  await pressPad(page, PAD.a);
  await expect(keys).toHaveAttribute("data-state", "letters");
  await pressPad(page, PAD.menu);
  await expect(keys).toHaveCount(0);
  await expect(card.getByRole("button", { name: "Make my account" })).toBeFocused();
});

for (const size of [
  { width: 360, height: 640 },
  { width: 820, height: 1180 },
  { width: 844, height: 390 },
  { width: 1440, height: 900 },
])
  test(`with the keyboard up, the card's field and button stay above it (${size.width}x${size.height})`, async ({ page }) => {
    await open(page, "Card, typing with the gamepad");
    await page.setViewportSize(size);
    const keys = page.getByRole("group", { name: "Keyboard" });
    await expect(keys).toHaveAttribute("data-state", "letters");
    await expect(page.locator("dialog")).toHaveClass(/typing/);
    // A pad is in use, as it is when A brought the keys up: hint rows show only then.
    await page.evaluate(() => document.documentElement.setAttribute("data-pad", "on"));
    // The keys' own hint row shows; the card's (Choose, Close, Move) steps aside so the field keeps its room.
    await expect(keys.locator(".hints")).toBeVisible();
    await expect(page.locator("dialog").getByLabel("Gamepad buttons", { exact: true })).toHaveCount(0);
    await expect
      .poll(() =>
        page.evaluate(() => {
          const top = document.querySelector("[role=group][data-state=letters]")!.getBoundingClientRect().top;
          const input = document.querySelector("dialog input[autocomplete=name]")!;
          // The whole drawn box, not just the input inside it.
          const field = (input.closest(".rk-field") ?? input).getBoundingClientRect();
          const row = document.querySelector("dialog .actions")!.getBoundingClientRect();
          const main = [...document.querySelectorAll("dialog button")].find((one) => one.textContent?.includes("Make my account"))!.getBoundingClientRect();
          return field.top >= 0 && field.bottom <= row.top && field.bottom <= top && main.top >= 0 && main.bottom <= top;
        }),
      )
      .toBe(true);
  });

test("a list in a card opens over it: the pad lights a choice, A picks it, and Back closes only the list", async ({ page }) => {
  await open(page, "Card, with fields");
  const card = page.locator("dialog");
  const month = card.getByRole("button", { name: /^Month/ });
  await month.focus();
  await pressPad(page, PAD.a);
  const list = page.getByRole("listbox", { name: "Month" });
  await expect(list).toBeVisible();
  await expect.poll(() => focusedName(page)).toBe("January");
  await pressPad(page, PAD.down);
  await pressPad(page, PAD.down);
  await expect.poll(() => focusedName(page)).toBe("March");
  await pressPad(page, PAD.a);
  await expect(list).toBeHidden();
  await expect(month).toHaveAccessibleName("Month, March");
  await expect(month).toBeFocused();
  // Back with the list open closes the list, not the card.
  await pressPad(page, PAD.a);
  await expect(list).toBeVisible();
  await pressPad(page, PAD.b);
  await expect(list).toBeHidden();
  await expect(card).toHaveAttribute("open");
  // A closed list lets Down pass: the ring moves on to the next field.
  await pressPad(page, PAD.down);
  await expect.poll(() => focusedName(page)).not.toMatch(/^Month/);
});

test("on a sideways phone the pad reaches a card's fields before its button row, and scrolls each clear of it", async ({ page }) => {
  await open(page, "Card, with fields");
  await page.setViewportSize({ width: 844, height: 390 });
  await page.evaluate(() => document.documentElement.setAttribute("data-pad", "on"));
  const card = page.locator("dialog");
  await card.getByRole("button", { name: /^Month/ }).focus();
  // Month, then on down through the fields: the name field comes before Make my account.
  const seen: string[] = [];
  for (let at = 0; at < 4; at++) {
    await pressPad(page, PAD.down);
    seen.push(await page.evaluate(() => (document.activeElement?.getAttribute("autocomplete") ?? document.activeElement?.textContent ?? "").trim()));
  }
  expect(seen.indexOf("name"), seen.join(" / ")).toBeGreaterThanOrEqual(0);
  expect(seen.indexOf("name")).toBeLessThan(seen.findIndex((one) => one.includes("Make my account")));
  // The ringed name field sat clear of the button row when it had the focus.
  await card.locator("input[autocomplete=name]").focus();
  const clear = await page.evaluate(() => {
    const field = (document.querySelector("dialog input[autocomplete=name]")!.closest(".rk-field") as HTMLElement).getBoundingClientRect();
    const row = document.querySelector("dialog .actions")!.getBoundingClientRect();
    return field.bottom <= row.top;
  });
  expect(clear).toBe(true);
});

test("a list in a card takes a press on a choice", async ({ page }) => {
  await open(page, "Card, with fields");
  const card = page.locator("dialog");
  await card.getByRole("button", { name: /^Month/ }).click();
  await page.getByRole("option", { name: "April" }).click();
  await expect(card.getByRole("button", { name: /^Month/ })).toHaveAccessibleName("Month, April");
  await expect(card).toHaveAttribute("open");
});

test("the pad picks up the picture in CropBox, moves it, and puts it down", async ({ page }) => {
  await open(page, "CropBox, bigger");
  const frame = page.getByRole("button", { name: /^Your picture/ });
  const picture = frame.locator("img");
  const before = await picture.getAttribute("style");
  await frame.focus();
  // Not picked up: a direction moves the ring on, never the picture.
  await pressPad(page, PAD.right);
  await expect(picture).toHaveAttribute("style", before ?? "");
  await frame.focus();
  await pressPad(page, PAD.a);
  await expect(frame).toHaveAttribute("aria-pressed", "true");
  await pressPad(page, PAD.right);
  await expect(picture).not.toHaveAttribute("style", before ?? "");
  await expect(frame).toBeFocused();
  await pressPad(page, PAD.b);
  await expect(frame).toHaveAttribute("aria-pressed", "false");
  await pressPad(page, PAD.down);
  await expect(frame).not.toBeFocused();
});
