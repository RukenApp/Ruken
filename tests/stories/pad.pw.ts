// The gamepad's own jobs on the blocks that carry them (spec 2026-12-12, criterion 5): Back closes a Card and a card
// holding typed words asks first; the shoulders step Tabs; the back triggers step the MenuBar and View jumps the ring
// to its lit place; the right stick scrolls; the middle button and GamepadHelpButton open GamepadHelpCard; the help
// button shows only while a pad is in use. Each waits on `data-state` or the focus, never on a clock.
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { words } from "../../src/lib/words/en.ts";
import { PAD, plugInPad, pressPad } from "../support/pad.ts";
import { storyHasSettled, storyPath, type StoryEntry } from "./support/story.ts";

const entries = Object.values(
  (
    JSON.parse(readFileSync(join(process.cwd(), "storybook-static/index.json"), "utf8")) as {
      entries: Record<string, StoryEntry>;
    }
  ).entries,
);

async function open(page: Page, name: string): Promise<void> {
  const story = entries.find(entry => entry.type === "story" && entry.name === name);
  if (story === undefined) throw new Error(`No story named "${name}"`);
  await plugInPad(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(storyPath(story.id));
  await storyHasSettled(page);
}

const focusedName = (page: Page) =>
  page.evaluate(
    () => document.activeElement?.getAttribute("aria-label") ?? document.activeElement?.textContent?.trim(),
  );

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
  await expect(card).toBeFocused();
  await pressPad(page, PAD.b);
  await page.getByRole("button", { name: "Leave", exact: true }).click();
  await expect(card).toHaveAttribute("data-state", "closed");
});

test("Keep editing gives the focus back to the card", async ({ page }) => {
  await open(page, "Card, asking Leave without saving?");
  const card = page.locator("dialog");
  await card.getByRole("button", { name: words.card.keepEditing }).focus();
  await pressPad(page, PAD.a);
  await expect(card).toHaveAttribute("data-state", "open");
  await expect(card).toBeFocused();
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
  const before = await card.evaluate(el => el.scrollTop);
  await page.evaluate(async () => {
    const pad = (window as unknown as { standInPad: { stick(y: number): void; frames(n: number): Promise<void> } })
      .standInPad;
    pad.stick(1);
    await pad.frames(3);
    pad.stick(0);
    await pad.frames(2);
  });
  expect(await card.evaluate(el => el.scrollTop)).toBeGreaterThan(before);
});

test("an open card scrolls with the right stick before any move puts the ring in it", async ({ page }) => {
  await open(page, "Card, long");
  const card = page.locator("dialog");
  await expect(card).toHaveAttribute("data-state", "open");
  expect(await page.evaluate(() => document.activeElement?.tagName)).toBe("DIALOG");
  await page.evaluate(async () => {
    const pad = (window as unknown as { standInPad: { stick(y: number): void; frames(n: number): Promise<void> } })
      .standInPad;
    pad.stick(1);
    await pad.frames(3);
    pad.stick(0);
    await pad.frames(2);
  });
  await expect.poll(() => card.evaluate(el => el.scrollTop)).toBeGreaterThan(0);
});

// Sideways the help card is short and wide: the whole drawing and every label show above its Done row, at the size the
// mockup draws (feed-a-reels.html #pad.padhelp: 400 px wide, labels .8rem), at every layout, with no label
// overlapping another or the Done row.
for (const [layout, viewport] of Object.entries({
  phone: { width: 360, height: 640 },
  tablet: { width: 820, height: 1180 },
  sideways: { width: 844, height: 390 },
  computer: { width: 1440, height: 900 },
})) {
  test(`the gamepad help card shows the whole pad and every label: ${layout}`, async ({ page }) => {
    await open(page, "GamepadHelpCard");
    await page.setViewportSize(viewport);
    const card = page.locator("dialog");
    await expect(card).toHaveAttribute("data-state", "open");
    const seen = await card.evaluate(dialog => {
      const box = (el: Element) => el.getBoundingClientRect();
      const view = box(dialog);
      const top = box(dialog.querySelector(".top")!);
      const actions = box(dialog.querySelector(".actions")!);
      const fig = box(dialog.querySelector("figure")!);
      const labels = [...dialog.querySelectorAll("figure .label")].map(el => ({
        text: el.textContent,
        r: box(el),
        size: parseFloat(getComputedStyle(el).fontSize),
      }));
      return {
        view: view.toJSON(),
        top: top.toJSON(),
        actions: actions.toJSON(),
        fig: fig.toJSON(),
        labels: labels.map(l => ({ ...l, r: l.r.toJSON() })),
        scrolls: dialog.scrollHeight > dialog.clientHeight + 1,
      };
    });
    type Box = { left: number; right: number; top: number; bottom: number };
    const apart = (a: Box, b: Box) =>
      a.right <= b.left + 1 || b.right <= a.left + 1 || a.bottom <= b.top + 1 || b.bottom <= a.top + 1;
    if (layout === "sideways") expect(seen.scrolls, "the card fits the short screen without scrolling").toBe(false);
    expect(seen.fig.top).toBeGreaterThanOrEqual(seen.top.bottom - 1);
    expect(apart(seen.fig, seen.actions), "the drawing is clear of the Done row").toBe(true);
    expect(seen.fig.bottom, "the whole drawing is inside the card").toBeLessThanOrEqual(seen.view.bottom);
    // The redrawn pad (520 by 356) is a little taller than the mockup's box (520 by 330), so the same height gives a
    // few pixels less width sideways than the mockup's 400.
    expect(seen.fig.width, "the drawing is about as big as the mockup draws it").toBeGreaterThanOrEqual(
      Math.min(380, viewport.width - 80),
    );
    const expected = (["move", "scroll", "choose", "back", "tabs", "menu-l", "menu-r", "help"] as const).map(
      job => words.pad.jobs[job],
    );
    expect(seen.labels.map(({ text }) => text)).toEqual(expected);
    for (const { text, r, size } of seen.labels) {
      expect(r.top, `${text} is below the top row`).toBeGreaterThanOrEqual(seen.top.bottom - 1);
      expect(apart(r, seen.actions), `${text} is clear of the Done row`).toBe(true);
      expect(r.bottom, `${text} is inside the card`).toBeLessThanOrEqual(seen.view.bottom);
      expect(r.left, `${text} is inside the card`).toBeGreaterThanOrEqual(seen.view.left);
      expect(r.right, `${text} is inside the card`).toBeLessThanOrEqual(seen.view.right);
      expect(size, `${text} is readable`).toBeGreaterThanOrEqual(12.8);
    }
    for (const [at, one] of seen.labels.entries())
      for (const other of seen.labels.slice(at + 1)) {
        expect(apart(one.r, other.r), `${one.text} and ${other.text} do not overlap`).toBe(true);
      }
  });
}

test("the middle button opens the gamepad help card", async ({ page }) => {
  await open(page, "GamepadHelpCard, closed");
  const card = page.locator("dialog");
  await expect(card).toHaveAttribute("data-state", "closed");
  await pressPad(page, PAD.home);
  await expect(card).toHaveAttribute("data-state", "open");
  await expect(card.locator(".label")).toHaveCount(8);
  await expect(card.locator("figure")).toHaveAttribute("data-drawing", "here");
  await expect(card.locator(".art path").first()).toBeVisible();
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
  await expect(keys.getByRole("button")).toHaveText([
    "1",
    "2",
    "3",
    "4",
    "5",
    "6",
    "7",
    "8",
    "9",
    "0",
    "Delete",
    "Done",
  ]);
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

test("A on a field in a card brings the keyboard up; Done moves on to the next control and Back returns", async ({
  page,
}) => {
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
  test(`with the keyboard up, the card's field and button stay above it (${size.width}x${size.height})`, async ({
    page,
  }) => {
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
          const main = [...document.querySelectorAll("dialog button")]
            .find(one => one.textContent?.includes("Make my account"))!
            .getBoundingClientRect();
          return (
            field.top >= 0 && field.bottom <= row.top && field.bottom <= top && main.top >= 0 && main.bottom <= top
          );
        }),
      )
      .toBe(true);
  });

test("a list in a card opens over it: the pad lights a choice, A picks it, and Back closes only the list", async ({
  page,
}) => {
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

test("on a sideways phone the pad reaches a card's fields before its button row, and scrolls each clear of it", async ({
  page,
}) => {
  await open(page, "Card, with fields");
  await page.setViewportSize({ width: 844, height: 390 });
  await page.evaluate(() => document.documentElement.setAttribute("data-pad", "on"));
  const card = page.locator("dialog");
  await card.getByRole("button", { name: /^Month/ }).focus();
  // Month, then on down through the fields: the name field comes before Make my account.
  const seen: string[] = [];
  for (let at = 0; at < 4; at++) {
    await pressPad(page, PAD.down);
    seen.push(
      await page.evaluate(() =>
        (document.activeElement?.getAttribute("autocomplete") ?? document.activeElement?.textContent ?? "").trim(),
      ),
    );
  }
  expect(seen.indexOf("name"), seen.join(" / ")).toBeGreaterThanOrEqual(0);
  expect(seen.indexOf("name")).toBeLessThan(seen.findIndex(one => one.includes("Make my account")));
  // The ringed name field sat clear of the button row when it had the focus.
  await card.locator("input[autocomplete=name]").focus();
  const clear = await page.evaluate(() => {
    const field = (
      document.querySelector("dialog input[autocomplete=name]")!.closest(".rk-field") as HTMLElement
    ).getBoundingClientRect();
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

test("on a short sideways phone a list's card keeps its buttons clear of Close, and shows what the pad types", async ({
  page,
}) => {
  await open(page, "AccountCall lift no why");
  await page.setViewportSize({ width: 844, height: 320 });
  const card = page.locator("dialog"),
    why = card.getByRole("textbox");
  await why.focus();
  await page.evaluate(() => document.documentElement.setAttribute("data-pad", "on"));
  await expect(card.getByLabel("Gamepad buttons", { exact: true })).toBeVisible();
  const boxes = await page.evaluate(() => {
    const at = (query: string) => [...document.querySelectorAll(query)].at(-1)!.getBoundingClientRect();
    return {
      close: at("dialog .top button").bottom,
      row: at("dialog .actions").top,
      foot: at("dialog .actions").bottom,
      card: at("dialog").bottom,
    };
  });
  expect(boxes.row).toBeGreaterThanOrEqual(boxes.close);
  expect(boxes.foot).toBeLessThanOrEqual(boxes.card);
  await pressPad(page, PAD.a);
  await expect(page.getByRole("group", { name: "Keyboard" })).toHaveAttribute("data-state", "letters");
  await expect.poll(() => focusedName(page)).toBe("e");
  await pressPad(page, PAD.a);
  await expect(why).toHaveValue("e");
  await expect(why).toBeInViewport({ ratio: 1 });
  await expect(card.getByRole("button", { name: "Lift it" })).toBeInViewport({ ratio: 1 });
});

test("a card stays where it is as the gamepad keyboard goes, so the next press lands", async ({ page }) => {
  await open(page, "AccountCall lift asking");
  await page.setViewportSize({ width: 360, height: 640 });
  // On a phone the card opens another way, so the turn to one plays that once.
  await storyHasSettled(page);
  await page.locator("dialog").getByRole("textbox").focus();
  await pressPad(page, PAD.a);
  await expect(page.getByRole("group", { name: "Keyboard" })).toHaveAttribute("data-state", "letters");
  await pressPad(page, PAD.menu);
  expect(
    await page.evaluate(
      () =>
        document
          .querySelector("dialog")!
          .getAnimations()
          .filter(({ playState }) => playState === "running").length,
    ),
  ).toBe(0);
});

for (const size of [
  { width: 844, height: 320 },
  { width: 667, height: 330 },
]) {
  test(`the paused page shows its three buttons without a scroll (${size.width}x${size.height})`, async ({ page }) => {
    await open(page, "HeldPage, paused");
    await page.setViewportSize(size);
    for (const name of ["Get help", "Sign out", "Delete my account"])
      await expect(page.getByRole("button", { name })).toBeInViewport({ ratio: 1 });
  });
  test(`the strike card shows that reasons follow (${size.width}x${size.height})`, async ({ page }) => {
    await open(page, "AccountCall strike asking");
    await page.setViewportSize(size);
    await expect(page.getByRole("heading", { name: "Why?" })).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole("radio").first()).toBeInViewport();
  });
}
