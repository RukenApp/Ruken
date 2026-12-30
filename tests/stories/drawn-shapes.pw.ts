// What many pages share, held to the mockups: the studio's top row, headings and column, the row at the top of a card, and the colour of a box to type in.
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { LAYOUTS } from "../support/phone.ts";
import { storyHasSettled, storyPath, tabKey, type StoryEntry } from "./support/story.ts";

const { entries } = JSON.parse(readFileSync("storybook-static/index.json", "utf8")) as {
  entries: Record<string, StoryEntry>;
};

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
    for (const [viewport, size, column, side] of [
      [LAYOUTS.phone.viewport, small, LAYOUTS.phone.viewport.width - 24, 12],
      [LAYOUTS.tablet.viewport, large, 680, 70],
      [{ width: 1440, height: 900 }, large, width, 16],
    ] as const) {
      await page.setViewportSize(viewport);
      await open(page, title, name);
      const row = await box(page, "[data-room-top]"),
        heading = page.getByRole("heading", { level: 1 });
      expect(row).toMatchObject({ x: 0, y: 0, width: viewport.width });
      // Language ends the row, and Back starts it where the page has one.
      const language = await box(page, "[data-room-top] .lang");
      expect(Math.round(language.x + language.width)).toBe(viewport.width - side);
      if (name !== "q-name") expect(Math.round((await box(page, "[data-room-top] a")).x)).toBe(side);
      // Safari's engine gives 33.599998 for 33.6.
      expect(await heading.evaluate(el => parseFloat(getComputedStyle(el).fontSize))).toBeCloseTo(size, 2);
      expect(Math.round((await heading.boundingBox())!.y)).toBeGreaterThanOrEqual(Math.round(row.y + row.height));
      const inner = await page
        .locator(".studio")
        .evaluate(el => el.clientWidth - 2 * parseFloat(getComputedStyle(el).paddingLeft));
      expect(Math.round(inner)).toBe(column);
    }
  });

test("a card keeps Back, Language, its title and Close on one row on a phone, and breaks no word of the title", async ({
  page,
}) => {
  for (const viewport of [
    { width: 360, height: 640 },
    { width: 390, height: 844 },
  ]) {
    await page.setViewportSize(viewport);
    for (const name of ["smem free", "snote rest", "sdev", "smem cancelq paid"]) {
      await open(page, "Accounts/Settings", name);
      const top = page.locator("dialog[open] .top"),
        title = top.locator(".title");
      const { row, middles, broken } = await top.evaluate(el => {
        const mid = (one: Element) => {
          const { top: y, height } = one.getBoundingClientRect();
          return Math.round(y + height / 2);
        };
        const words = el.querySelector(".title")!.firstChild!,
          range = document.createRange(),
          broken: string[] = [];
        for (const { index, 0: word } of words.textContent!.matchAll(/\S+/g)) {
          range.setStart(words, index);
          range.setEnd(words, index + word.length);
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

const PROFILE = "Profiles/MakerPage";
const inBox = async (page: Page, selector: string) => {
  const { x, y, width, height } = await box(page, selector);
  return { x, y, right: x + width, bottom: y + height, width };
};

test("a profile keeps the menu, and puts who it is beside what they show on a computer and a sideways phone", async ({
  page,
}) => {
  for (const [name, { viewport }] of Object.entries(LAYOUTS)) {
    await page.setViewportSize(viewport);
    await open(page, PROFILE, "your own page");
    await expect(page.getByRole("navigation", { name: "Main" }), name).toBeVisible();
    const who = await inBox(page, ".identity"),
      what = await inBox(page, ".content"),
      follow = await inBox(page, ".edit");
    if (viewport.width > viewport.height) {
      expect(who.right, name).toBeLessThan(what.x);
      expect(who.y, name).toBeLessThan(what.y + 1);
    } else expect(who.bottom, name).toBeLessThan(what.y);
    expect(follow.right, name).toBeLessThanOrEqual(who.right);
    await expect(page.locator(".edit")).toHaveCSS("background-color", "rgb(0, 110, 184)");
    // The menu covers nothing at the top of the page, whichever edge it is on.
    const menu = await inBox(page, "nav.menu"),
      back = await inBox(page, "header button");
    expect(menu.right <= back.x || menu.y >= back.bottom, name).toBe(true);
  }
});

test("a maker's page opens at their games with the first one ready to play, and switches to them as a member", async ({
  page,
}) => {
  await open(page, PROFILE, "links top");
  const kind = (name: string) =>
    page.getByRole("group", { name: "Show them as" }).getByRole("button", { name, exact: true });
  await expect(kind("Maker")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("link", { name: "Play Orbit Hop" })).toHaveAttribute("href", "/play/orbit-hop");
  await expect(page.getByRole("tab")).toHaveCount(0);
  await kind("Member").click();
  await expect(page.getByRole("tab")).toHaveText(["Reposts", "Reviews"]);
  await expect(page.getByRole("link", { name: "Play Orbit Hop" })).toHaveCount(0);
  // Someone who is only a member has nothing to switch.
  await open(page, PROFILE, "player open");
  await expect(page.getByRole("group", { name: "Show them as" })).toHaveCount(0);
  await page.getByRole("button", { name: "2 Reviews" }).click();
  await expect(page.getByRole("tab", { name: "Reviews" })).toHaveAttribute("aria-selected", "true");
});

test("your own page starts with what only you see, then the lists others see", async ({ page }) => {
  await open(page, PROFILE, "your own page");
  await expect(page.getByRole("tab")).toHaveText(["Library", "Reposts", "Reviews", "Saved", "Liked"]);
  await expect(page.getByText("Only you see this.")).toBeVisible();
  await expect(page.getByRole("link", { name: /Orbit Hop/ })).toHaveAttribute("href", "/play/orbit-hop");
  await expect(page.getByRole("button", { name: "Settings" })).toBeVisible();
  await expect(page.getByRole("button", { name: "More", exact: true })).toHaveCount(0);
  await page.getByRole("tab", { name: "Liked" }).click();
  await expect(page.getByText("Nothing liked yet")).toBeVisible();
});

test("your lists load whichever part of your page was open first, and a maker without games to show opens at them", async ({
  page,
}) => {
  await open(page, PROFILE, "your own page, a maker and creator");
  for (const kind of ["Creator", "Member"]) await page.getByRole("button", { name: kind, exact: true }).click();
  for (const tab of ["Reposts", "Reviews"]) {
    await page.getByRole("tab", { name: tab }).click();
    await expect(page.locator(`[data-person-tab="${tab.toLowerCase()}"]`)).toHaveAttribute("data-state", "ready");
  }
  await open(page, PROFILE, "a maker without games to show");
  await expect(page.getByRole("group", { name: "Show them as" })).toHaveCount(0);
  await expect(page.locator('[data-person-tab="reposts"]')).toHaveAttribute("data-state", "ready");
});

test("Share on a profile opens its card, and closing it gives the focus back", async ({ page }) => {
  await open(page, PROFILE, "player open");
  const share = page.getByRole("button", { name: "Share this page" });
  await share.press("Enter");
  await expect(page.getByRole("dialog")).toContainText("Share Fern");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(share).toBeFocused();
});

test("a Share card whose code doesn't come says so, and leaves the page usable", async ({ page }) => {
  await open(page, PROFILE, "player open");
  await page.route(/ShareCard/, route => route.abort());
  await page.getByRole("button", { name: "Share this page" }).click();
  await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
  await page.getByRole("tab", { name: "Reviews" }).click();
  await expect(page.getByRole("tab", { name: "Reviews" })).toHaveAttribute("aria-selected", "true");
});

test("Tab never stops under the menu or the row at the top of a profile", async ({ page }) => {
  await page.setViewportSize(LAYOUTS.phone.viewport);
  await open(page, PROFILE, "your own page");
  for (let i = 0; i < 20; i++) {
    await page.keyboard.press(tabKey(page));
    const under = await page.evaluate(async () => {
      // Safari's engine can scroll to what a key reached a moment after the key. What counts is where that ends.
      for (let was = NaN; was !== scrollY;) {
        was = scrollY;
        await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
      }
      const at = document.activeElement!;
      if (at === document.body || at.closest("header, nav.menu")) return "";
      const { left, top, width, height } = at.getBoundingClientRect();
      const hit = document.elementFromPoint(left + width / 2, top + height / 2);
      return at.contains(hit) ? "" : at.textContent!.trim();
    });
    expect(under).toBe("");
  }
});

test("a switch has a round thumb, and each switch of a list a box of its own", async ({ page }) => {
  for (const [name, { viewport }] of Object.entries(LAYOUTS)) {
    await page.setViewportSize(viewport);
    await open(page, "Controls/Small controls", "SwitchList");
    const thumb = await inBox(page, ".rk-switch .thumb");
    expect(Math.abs(thumb.width - (thumb.bottom - thumb.y)), name).toBeLessThan(1);
    const rows = page.locator(".rk-switch button"),
      [first, second] = [(await rows.nth(0).boundingBox())!, (await rows.nth(1).boundingBox())!];
    await expect(rows.first()).toHaveCSS("background-color", "rgb(0, 79, 70)");
    if (name === "sideways") expect(second.x).toBeGreaterThan(first.x + first.width);
    else expect(second.y, name).toBeGreaterThan(first.y + first.height);
  }
});
