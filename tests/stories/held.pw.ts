// The staff room Held, where the catalogue test cannot see: what has the focus stays in sight, and comes back to the button
// pressed. The addresses it sends to are held open or answered here, as the catalogue has no server.
import { expect, test, type Locator, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PAD, plugInPad, pressPad } from "../support/pad.ts";
import { storyHasSettled, storyPath, tabKey, type StoryEntry } from "./support/story.ts";

const entries = Object.values(
  (JSON.parse(readFileSync(join(process.cwd(), "storybook-static/index.json"), "utf8")) as { entries: Record<string, StoryEntry> })
    .entries,
);
const PHONE = { width: 360, height: 640 }, COMPUTER = { width: 1440, height: 900 };

async function open(page: Page, name: string, size: { width: number; height: number } = PHONE, title = "Staff"): Promise<void> {
  const story = entries.find((entry) => entry.type === "story" && entry.title === title && entry.name === name);
  if (story === undefined) throw new Error(`No story named "${name}"`);
  await page.setViewportSize(size);
  await page.goto(storyPath(story.id));
  await storyHasSettled(page);
}
const card = (page: Page, id: string) => page.locator(`[data-held="${id}"]`);
const button = (where: Page | Locator, name: string) => where.getByRole("button", { name, exact: true });

/** The focused control of a card, and how far it reaches under the top row or the row of buttons. */
const hidden = (page: Page) => page.evaluate(() => {
  const at = document.activeElement!;
  if (!at.closest("[data-held]")) return null;
  const box = at.getBoundingClientRect(), bar = document.querySelector(".bar")!.getBoundingClientRect();
  const top = document.querySelector("header")!.getBoundingClientRect();
  return { name: at.textContent!.trim(), under: Math.max(0, Math.round(box.bottom - bar.top), Math.round(top.bottom - box.top)) };
});

for (const size of [PHONE, { width: 360, height: 800 }, COMPUTER])
  test(`no control that takes the focus is behind the row of buttons at ${size.width}x${size.height}`, async ({ page }) => {
    await open(page, "Held picked", size);
    for (const key of [tabKey(page), tabKey(page).replace("Tab", "Shift+Tab")]) {
      const seen = [];
      for (let i = 0; i < 24; i++) {
        await page.keyboard.press(key);
        const at = await hidden(page);
        if (at) seen.push(at);
      }
      expect(seen.length).toBeGreaterThan(10);
      expect(seen.filter(({ under }) => under), key).toEqual([]);
    }
  });

test("the button that brings up the row of buttons moves clear of it", async ({ page }) => {
  await open(page, "Held shown");
  const pick = button(card(page, "photo"), "Pick");
  await pick.focus();
  // At the very foot of the window, where the row comes up.
  await pick.evaluate((el) => scrollBy(0, el.getBoundingClientRect().bottom - innerHeight + 2));
  await page.keyboard.press("Space");
  await expect(pick).toHaveAttribute("aria-pressed", "true");
  await expect.poll(async () => (await hidden(page))?.under).toBe(0);
});

test("the gamepad shows its ring on the next reason after a tap", async ({ page }) => {
  await plugInPad(page);
  await open(page, "Held keep out");
  const reasons = page.getByRole("dialog").getByRole("radio");
  await reasons.nth(1).click();
  await expect(reasons.nth(1)).toBeChecked();
  await pressPad(page, PAD.down);
  await expect(reasons.nth(2)).toBeFocused();
  await expect(reasons.nth(2)).toHaveCSS("outline-style", "solid");
  expect(await reasons.nth(2).evaluate((el) => el.matches(":focus-visible"))).toBe(true);
  await expect(reasons.nth(1)).toBeChecked();
  await pressPad(page, PAD.a);
  await expect(reasons.nth(2)).toBeChecked();
});

test("closing the question goes back to the button that asked it", async ({ page }) => {
  await open(page, "Held picked");
  for (const asked of [button(card(page, "link"), "Keep it out"), button(page, "Let them all show"), button(page, "Keep them all out")]) {
    await asked.click();
    await button(page.getByRole("dialog"), "Close").click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(asked).toBeFocused();
  }
});

test("only the button pressed says Saving, and a press that fails goes back to it", async ({ page }) => {
  let answer = () => {};
  await page.route("**/api/staff/held/*", async (route) => {
    await new Promise<void>((done) => { answer = done; });
    await route.fulfill({ status: 500 });
  });
  await open(page, "Held picked");
  const link = card(page, "link"), saving = page.getByText("Saving…");
  const fail = async () => {
    await expect(saving).toHaveCount(1);
    await expect.poll(() => { answer(); return saving.count(); }).toBe(0);
  };

  const show = link.locator("button").nth(1), keep = link.locator("button").nth(2);
  await show.click();
  await expect(show).toHaveText("Saving…");
  await expect(keep).toHaveText("Keep it out");
  await expect(keep).toBeDisabled();
  await fail();
  await expect(link.getByRole("alert")).toBeVisible();
  await expect(button(link, "Let it show")).toBeFocused();

  await keep.click();
  const why = page.getByRole("dialog");
  await expect(why).toContainText("A link on Fast Frog's page");
  await why.getByRole("radio").first().click();
  await button(why, "Keep it out").click();
  await expect(keep).toHaveText("Saving…");
  await expect(show).toHaveText("Let it show");
  await fail();
  await expect(button(link, "Keep it out")).toBeFocused();

  // For many, the one pressed is under the list, and no card says it.
  await button(page, "Let them all show").click();
  await button(page.getByRole("dialog"), "Let them all show").click();
  await expect(page.locator(".bar button", { hasText: "Saving…" })).toHaveCount(1);
  await expect(saving).toHaveCount(1);
});

test("a picture that didn't load offers another try, and never to show it", async ({ page }) => {
  await open(page, "Held picture failed");
  const photo = card(page, "photo"), look = photo.locator(".look");
  await expect(look).toContainText("This didn't load");
  await expect(look).toContainText("Try again");
  await expect(look).not.toContainText("Show the picture");
  // Another try that fails says so again, and the focus stays.
  await look.focus();
  await page.keyboard.press("Enter");
  await expect(look).toContainText("Try again");
  await expect(look).toBeFocused();
});

test("a refused banner is called a banner, on a quiet button with a picture", async ({ page }) => {
  await open(page, "own pictures refused", PHONE, "Profiles/MakerPage");
  const refused = page.locator('[data-check="refused"]');
  await expect(refused.first()).toContainText("We couldn't use your new picture");
  await expect(refused.last()).toContainText("We couldn't use your new banner");
  const another = refused.last().getByRole("link", { name: "Pick another banner" });
  await expect(another.locator("svg")).toHaveCount(1);
});
