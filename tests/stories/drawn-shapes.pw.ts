// What many pages share, held to the mockups: the studio's top row, headings and column, the row at the top of a card, and the colour of a box to type in.
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { LAYOUTS } from "../support/phone.ts";
import { storyHasSettled, storyPath, type StoryEntry } from "./support/story.ts";

const { entries } = JSON.parse(readFileSync("storybook-static/index.json", "utf8")) as { entries: Record<string, StoryEntry> };

async function open(page: Page, title: string, name: string) {
  const story = Object.values(entries).find(entry => entry.title === title && entry.name === name);
  expect(story, `${title} / ${name}`).toBeDefined();
  await page.goto(storyPath(story!.id));
  await storyHasSettled(page);
}
const box = async (page: Page, selector: string) => (await page.locator(selector).first().boundingBox())!;

/** Each room's column and heading, at an upright phone, a tablet and a computer. */
const ROOMS = [
  ["Studio/Store", "room ready", 760, 33.6, 44.8],
  ["Studio/Adding a game", "r-numbers", 1000, 33.6, 44.8],
  ["Studio/Adding a game", "check", 1180, 33.6, 44.8],
  ["Studio/Adding a game", "q-name", 760, 36.8, 51.2],
  ["Studio/Bring a fan", "fans", 760, 33.6, 44.8],
] as const;

for (const [title, name, width, small, large] of ROOMS)
  test(`${title} / ${name} has the drawn top row, heading and column`, async ({ page }) => {
    for (const [viewport, size, column, side] of [[LAYOUTS.phone.viewport, small, LAYOUTS.phone.viewport.width - 24, 12], [LAYOUTS.tablet.viewport, large, 680, 70], [{ width: 1440, height: 900 }, large, width, 16]] as const) {
      await page.setViewportSize(viewport);
      await open(page, title, name);
      const row = await box(page, "[data-room-top]"), heading = page.getByRole("heading", { level: 1 });
      expect(row).toMatchObject({ x: 0, y: 0, width: viewport.width });
      // Language ends the row, and Back starts it where the page has one.
      const language = await box(page, "[data-room-top] .lang");
      expect(Math.round(language.x + language.width)).toBe(viewport.width - side);
      if (name !== "q-name") expect(Math.round((await box(page, "[data-room-top] a")).x)).toBe(side);
      // Safari's engine gives 33.599998 for 33.6.
      expect(await heading.evaluate(el => parseFloat(getComputedStyle(el).fontSize))).toBeCloseTo(size, 2);
      expect(Math.round((await heading.boundingBox())!.y)).toBeGreaterThanOrEqual(Math.round(row.y + row.height));
      const inner = await page.locator(".studio").evaluate(el => el.clientWidth - 2 * parseFloat(getComputedStyle(el).paddingLeft));
      expect(Math.round(inner)).toBe(column);
    }
  });

test("a card keeps Back, Language, its title and Close on one row on a phone, and breaks no word of the title", async ({ page }) => {
  for (const viewport of [{ width: 360, height: 640 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(viewport);
    for (const name of ["smem free", "snote rest", "sdev", "smem cancelq paid"]) {
      await open(page, "Accounts/Settings", name);
      const top = page.locator("dialog[open] .top"), title = top.locator(".title");
      const { row, middles, broken } = await top.evaluate(el => {
        const mid = (one: Element) => { const { top: y, height } = one.getBoundingClientRect(); return Math.round(y + height / 2); };
        const words = el.querySelector(".title")!.firstChild!, range = document.createRange(), broken: string[] = [];
        for (const { index, 0: word } of words.textContent!.matchAll(/\S+/g)) {
          range.setStart(words, index); range.setEnd(words, index + word.length);
          if (new Set([...range.getClientRects()].map(one => Math.round(one.top))).size > 1) broken.push(word);
        }
        return { row: mid(el), middles: [...el.children].map(mid), broken };
      });
      expect(broken, name).toEqual([]);
      for (const middle of middles) expect(Math.abs(middle - row), name).toBeLessThanOrEqual(1);
      // The owner keeps Language on the left where Close is on the right.
      expect((await top.locator(".lang").boundingBox())!.x, name).toBeLessThan((await title.boundingBox())!.x);
    }
  }
});

test("a box to type in is the card's dark green, and white only where the mockups draw it white", async ({ page }) => {
  const field = (inside = "") => page.locator(inside + " .rk-field").first();
  await open(page, "Studio/Adding a game", "q-name");
  await expect(field()).toHaveCSS("background-color", "rgb(0, 79, 70)");
  await open(page, "Accounts/Settings", "sname");
  await expect(field("dialog")).toHaveCSS("background-color", "rgba(255, 255, 255, 0.94)");
});

test("a card over a question keeps a card's own title", async ({ page }) => {
  await open(page, "Studio/Store", "question name");
  await page.getByRole("button", { name: "Delete this extra" }).click();
  const title = page.getByRole("dialog").getByRole("heading", { level: 2 });
  await expect(title).toHaveCSS("color", "rgb(255, 255, 255)");
  await expect(title).toHaveCSS("font-family", /Young Serif|display/i);
});
