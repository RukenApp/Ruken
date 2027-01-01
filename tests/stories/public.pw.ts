// The public pages' frame, where the catalogue test cannot see: what has the focus stays clear of the top row, and the menu
// and More open and close by hand, by keys and with a gamepad.
import { expect, test, type Page } from "@playwright/test";
import { layoutProblems } from "../support/layout.ts";
import { PAD, plugInPad, pressPad } from "../support/pad.ts";
import { storyHasSettled, storyPath, tabKey } from "./support/story.ts";

const PHONE = [360, 640] as const,
  TABLET = [820, 1180] as const,
  COMPUTER = [1440, 900] as const;

async function open(page: Page, name: string, [width, height]: readonly [number, number]) {
  await page.setViewportSize({ width, height });
  await page.goto(storyPath("frame-public--public-frame-" + name));
  await storyHasSettled(page);
}
const frame = (page: Page) => page.locator("[data-public-frame]");
const menu = (page: Page) => page.getByRole("navigation", { name: "Main" });
const more = (page: Page) => menu(page).locator("details");
/** What has the focus, and how much of it the top row or the screen's edges hide. */
const focused = (page: Page) =>
  page.evaluate(() => {
    const at = document.activeElement!,
      box = at.getBoundingClientRect(),
      row = document.querySelector("header.top")!;
    const top = row.contains(at) || at.matches(".skip") ? 0 : row.getBoundingClientRect().bottom;
    return {
      name: at.textContent!.trim() || at.getAttribute("aria-label"),
      hidden: Math.max(0, Math.round(top - box.top), Math.round(box.bottom - innerHeight)),
    };
  });

for (const size of [PHONE, [844, 390], [667, 330], TABLET, [1000, 600], COMPUTER] as const)
  test(`no control that takes the focus is covered at ${size.join("x")}`, async ({ page }) => {
    await open(page, "signed-out", size);
    for (const key of [tabKey(page), tabKey(page).replace("Tab", "Shift+Tab")]) {
      const seen = [];
      for (let i = 0; i < 22; i++) {
        await page.keyboard.press(key);
        if (await page.evaluate(() => document.activeElement !== document.body)) seen.push(await focused(page));
      }
      expect(seen.length).toBeGreaterThan(12);
      expect(
        seen.filter(({ hidden }) => hidden),
        key,
      ).toEqual([]);
    }
  });

test("a press by hand on a control the screen's edge cuts moves nothing", async ({ page }) => {
  await open(page, "signed-out", PHONE);
  const link = page.getByRole("button", { name: "Read more" }).first();
  await link.evaluate(el => scrollBy(0, el.getBoundingClientRect().bottom - innerHeight - 10));
  const at = await page.evaluate(() => scrollY),
    box = (await link.boundingBox())!;
  await page.mouse.click(box.x + 20, box.y + 10);
  expect(await page.evaluate(() => scrollY)).toBe(at);
});

test("the first Tab offers to skip the menu", async ({ page }) => {
  await open(page, "signed-out", COMPUTER);
  await page.keyboard.press(tabKey(page));
  const skip = page.getByRole("link", { name: "Skip to the page" });
  await expect(skip).toBeFocused();
  expect((await skip.boundingBox())!.height).toBeGreaterThanOrEqual(48);
  // The catalogue stops links from leading anywhere, so what the link names is checked in its place.
  await expect(page.locator((await skip.getAttribute("href"))!)).toHaveAttribute("tabindex", "-1");
});

for (const size of [PHONE, [667, 330], TABLET] as const)
  test(`the menu opens over the page and gives the focus back at ${size.join("x")}`, async ({ page }) => {
    await open(page, "signed-out", size);
    await page.getByRole("button", { name: "Menu" }).press("Enter");
    await expect(frame(page)).toHaveAttribute("data-state", "open");
    await expect(menu(page).getByRole("link", { name: "Home" })).toBeFocused();
    await expect(page.locator(".page")).toHaveJSProperty("inert", true);
    expect(await layoutProblems(page)).toEqual([]);
    const row = (await page.locator("header.top").boundingBox())!,
      list = (await menu(page).boundingBox())!;
    expect([list.x, Math.round(list.y - row.y - row.height), list.width]).toEqual([0, 0, size[0]]);
    await page.keyboard.press("Escape");
    await expect(menu(page)).toBeHidden();
    await expect(page.getByRole("button", { name: "Menu" })).toBeFocused();
    await page.getByRole("button", { name: "Menu" }).click();
    await page.getByRole("button", { name: "Close the menu" }).click();
    await expect(menu(page)).toBeHidden();
  });

test("the menu opens with More open on a page inside it, on the line for that page", async ({ page }) => {
  await open(page, "menu-open-inside-more", PHONE);
  await expect(more(page)).toHaveAttribute("open", "");
  const line = menu(page).getByRole("link", { name: "Terms" });
  await expect(line).toHaveAttribute("aria-current", "page");
  await expect(line).toBeFocused();
  await expect(line).toBeInViewport({ ratio: 1 });
});

test("turning a tablet on its side leaves the menu beside the page, and the page in reach", async ({ page }) => {
  await open(page, "menu-open-inside-more", TABLET);
  await expect(frame(page)).toHaveAttribute("data-state", "open");
  await page.setViewportSize({ width: 1180, height: 820 });
  await expect(frame(page)).toHaveAttribute("data-state", "closed");
  await expect(more(page)).not.toHaveAttribute("open");
  await expect(page.locator(".page")).toHaveJSProperty("inert", false);
});

test("More opens beside the menu on a computer, and closes by keys, by a press outside, and when it would cover the focus", async ({
  page,
}) => {
  await open(page, "signed-out", COMPUTER);
  const summary = more(page).locator("summary"),
    changelog = menu(page).getByRole("link", { name: "Changelog" });
  await summary.press("Enter");
  await expect(changelog).toBeVisible();
  expect((await changelog.boundingBox())!.x).toBeGreaterThan(256);
  await changelog.focus();
  await page.keyboard.press("Escape");
  await expect(changelog).toBeHidden();
  await expect(summary).toBeFocused();
  await summary.click();
  await page.mouse.click(1200, 500);
  await expect(changelog).toBeHidden();
  await summary.press("Enter");
  await expect(changelog).toBeVisible();
  await page.getByRole("button", { name: "Read more" }).first().focus();
  await expect(changelog).toBeHidden();
});

for (const size of [
  [1000, 600],
  [1024, 520],
  [1133, 590],
] as const)
  test(`More and the whole menu fit a short computer screen at ${size.join("x")}`, async ({ page }) => {
    await open(page, "more-open", size);
    const box = (await more(page).locator(".parts").boundingBox())!;
    expect(box.y + box.height).toBeLessThanOrEqual(size[1]);
    expect(box.x + box.width).toBeLessThanOrEqual(size[0]);
    const language = menu(page).getByRole("button", { name: /English/ });
    await language.focus();
    await expect(language).toBeInViewport({ ratio: 1 });
  });

test("a gamepad opens the menu on a phone, and Back closes it", async ({ page }) => {
  await plugInPad(page);
  await open(page, "signed-out", PHONE);
  for (let i = 0; i < 6 && (await focused(page)).name !== "Menu"; i++) await pressPad(page, PAD.rt);
  await expect(page.getByRole("button", { name: "Menu" })).toBeFocused();
  await pressPad(page, PAD.a);
  await expect(menu(page).getByRole("link", { name: "Home" })).toBeFocused();
  await pressPad(page, PAD.rt);
  await expect(menu(page).getByRole("link", { name: "How we choose" })).toBeFocused();
  await pressPad(page, PAD.b);
  await expect(menu(page)).toBeHidden();
  await expect(page.getByRole("button", { name: "Menu" })).toBeFocused();
});

test("a gamepad goes into More on a computer, and Back closes only that", async ({ page }) => {
  await plugInPad(page);
  await open(page, "signed-out", COMPUTER);
  await pressPad(page, PAD.view);
  await expect(menu(page).getByRole("link", { name: "Home" })).toBeFocused();
  for (let i = 0; i < 3; i++) await pressPad(page, PAD.rt);
  await expect(more(page).locator("summary")).toBeFocused();
  await pressPad(page, PAD.a);
  await expect(more(page)).toHaveAttribute("open", "");
  await pressPad(page, PAD.right);
  expect(await more(page).locator(".parts a:focus").count()).toBe(1);
  await pressPad(page, PAD.b);
  await expect(more(page)).not.toHaveAttribute("open");
  await expect(more(page).locator("summary")).toBeFocused();
});

for (const size of [PHONE, COMPUTER] as const)
  test(`signed in, one link back takes the place of joining at ${size.join("x")}`, async ({ page }) => {
    await open(page, "signed-in", size);
    if (size === PHONE) await page.getByRole("button", { name: "Menu" }).click();
    await expect(page.getByRole("link", { name: "Back to the feed" })).toHaveCount(1);
    await expect(page.getByRole("link", { name: /Sign in|Join free/ })).toHaveCount(0);
  });

for (const name of ["signed-out", "menu-open-inside-more"])
  test(`words at twice their size still fit a phone: ${name}`, async ({ page }) => {
    await open(page, name, PHONE);
    await page.addStyleTag({ content: "html { font-size: 200% !important }" });
    await expect(page.locator("html")).toHaveCSS("font-size", "32px");
    expect(await layoutProblems(page)).toEqual([]);
    if (name !== "signed-out") expect(await menu(page).evaluate(el => el.scrollWidth - el.clientWidth)).toBe(0);
  });
