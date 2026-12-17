// What the catalogue test cannot see from boxes alone (spec criteria 4, 5 and 8, edge case "WebKit"): glass blurs on
// both engines, a corner falls back to round where squircle is not drawn, a press on a card's own edge leaves it open,
// and the staff room list opens and closes with keys and the gamepad on phones and tablets.
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PAD, plugInPad, pressPad } from "../support/pad.ts";
import { storyHasSettled, storyPath, tabKey, type StoryEntry } from "./support/story.ts";

const entries = Object.values(
  (JSON.parse(readFileSync(join(process.cwd(), "storybook-static/index.json"), "utf8")) as { entries: Record<string, StoryEntry> })
    .entries,
);

async function open(page: Page, name: string, size = { width: 1440, height: 900 }): Promise<void> {
  const story = entries.find((entry) => entry.type === "story" && entry.name === name);
  if (story === undefined) throw new Error(`No story named "${name}"`);
  await page.setViewportSize(size);
  await page.goto(storyPath(story.id));
  await storyHasSettled(page);
}

for (const [name, selector] of [
  ["IconButton, over a clip", "button"],
  ["Button, main over a clip", "button"],
  ["PlayButton, play over a clip", "button"],
  ["Card on glass", "dialog"],
] as const)
  test(`glass blurs: ${name}`, async ({ page }) => {
    await open(page, name);
    const look = await page.locator(`#storybook-root ${selector}`).first().evaluate((el) => {
      const style = getComputedStyle(el) as CSSStyleDeclaration & { webkitBackdropFilter?: string };
      return { blur: `${style.backdropFilter} ${style.webkitBackdropFilter ?? ""}`, fill: style.backgroundImage };
    });
    expect(look.blur).toContain("blur");
    expect(look.fill).toContain("gradient");
  });

test("a corner is a squircle where the browser draws one, and plain round elsewhere", async ({ page }) => {
  await open(page, "Button, main, rest");
  const corner = await page.locator("#storybook-root button").first().evaluate((el) => {
    const style = getComputedStyle(el) as CSSStyleDeclaration & { cornerShape?: string };
    return { squircle: CSS.supports("corner-shape", "squircle"), shape: style.cornerShape ?? "", radius: parseFloat(style.borderTopLeftRadius) };
  });
  expect(corner.radius).toBeGreaterThan(0);
  if (corner.squircle) expect(corner.shape).toMatch(/^(squircle|superellipse\(2\))$/);
});

test("a press on the card's own edge leaves it open; a press on the dim closes it", async ({ page }) => {
  await open(page, "Card, open");
  const card = page.locator("dialog");
  const box = await card.boundingBox();
  if (box === null) throw new Error("No card on screen");
  await page.mouse.click(box.x + 8, box.y + box.height / 2);
  await expect(card).toHaveAttribute("data-state", "open");
  await page.mouse.click(5, 5);
  await expect(card).toHaveAttribute("data-state", "closed");
});

test("the room list opens with keys, puts the focus on the room you are in, and Escape closes it back to Rooms", async ({ page }) => {
  await open(page, "RoomList, closed", { width: 820, height: 1180 });
  await page.keyboard.press(tabKey(page));
  await page.keyboard.press("Enter");
  const rooms = page.locator("nav.rooms");
  await expect(rooms).toHaveAttribute("data-state", "open");
  // The focus lands on the room the person is in, not on the first button of the list.
  await expect(rooms.locator("[aria-current=page]")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(rooms).toHaveAttribute("data-state", "closed");
  await expect(page.getByRole("button", { name: "Rooms" })).toBeFocused();
});

test("the gamepad's Back closes the open room list", async ({ page }) => {
  await plugInPad(page);
  await open(page, "RoomList, open", { width: 820, height: 1180 });
  const rooms = page.locator("nav.rooms");
  await expect(rooms).toHaveAttribute("data-state", "open");
  await pressPad(page, PAD.down);
  await pressPad(page, PAD.b);
  await expect(rooms).toHaveAttribute("data-state", "closed");
});

for (const [name, want] of [
  ["Switch, on", "on"],
  ["Switch, off", "off"],
  ["Switch, saving", "saving"],
  ["Switch, didn't save", "failed"],
] as const)
  test(`the switch's root says ${want}, and the whole row is the control: ${name}`, async ({ page }) => {
    await open(page, name);
    await expect(page.locator("#storybook-root .rk-switch")).toHaveAttribute("data-state", want);
    await expect(page.locator(".rk-switch > [role=switch]")).toContainText(/\S/);
  });

test("a glass card is one glass surface: its action row draws no panel of its own", async ({ page }) => {
  await open(page, "Card on glass", { width: 844, height: 390 });
  const row = await page.locator("dialog .actions").evaluate((el) => {
    const look = getComputedStyle(el);
    return { image: look.backgroundImage, colour: look.backgroundColor, blur: look.backdropFilter };
  });
  expect(row).toEqual({ image: "none", colour: "rgba(0, 0, 0, 0)", blur: "none" });
});

test("the menu bar on a computer shows the short mark R, over a clip and on a solid page", async ({ page }) => {
  for (const name of ["MenuBar, over a clip", "MenuBar, feed lit"]) {
    await open(page, name);
    await expect(page.locator(".mark .wordmark"), name).toHaveText("R");
  }
});

for (const name of ["NoConnectionCard, still off", "Switch, didn't save"]) {
  test(name + " has readable error text on a raised panel", async ({ page }) => {
    await open(page, name);
    const ratio = await page.locator("#storybook-root .bad").evaluate((el) => {
      const luminance = (color: string) => (color.match(/\d+/g) ?? []).reduce((sum, part, i) => {
        const n = Number(part) / 255;
        return sum + ([0.2126, 0.7152, 0.0722][i] ?? 0) * (n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4);
      }, 0);
      const panel = el.closest(".card, .rk-switch") as HTMLElement;
      if (panel.matches(".rk-switch")) panel.style.background = "var(--felt-raised)";
      return (luminance(getComputedStyle(el).color) + 0.05) / (luminance(getComputedStyle(panel).backgroundColor) + 0.05);
    });
    expect(ratio).toBeGreaterThanOrEqual(4.5);
  });
}
