import { expect, test, type Page } from "@playwright/test";
import { openApp } from "../support/phone.ts";
import { settingsFixture } from "../support/settings.ts";
import { pageHasSettled } from "../support/wait.ts";
import { words } from "../../src/lib/words/en.ts";
import { words as people } from "../../src/lib/words/people/en.ts";

// Animations (owner, 2026-12-29 15:58 UTC): one page follows another as in an app, and Settings turns every move off.
const html = (page: Page) => page.locator("html");
/** Counts the pages that move in, and what the browser says when one of them fails. */
async function watchMoves(page: Page) {
  await page.addInitScript(() => {
    const start = document.startViewTransition?.bind(document);
    if (!start) return;
    document.startViewTransition = ((change: ViewTransitionUpdateCallback) => {
      document.documentElement.dataset.movedPages = String(
        Number(document.documentElement.dataset.movedPages ?? 0) + 1,
      );
      return start(change);
    }) as typeof document.startViewTransition;
  });
  const wrong: string[] = [];
  page.on("pageerror", error => wrong.push(error.message));
  return wrong;
}
const canMove = (page: Page) => page.evaluate(() => "startViewTransition" in document);
const moved = (page: Page) => page.evaluate(() => Number(document.documentElement.dataset.movedPages ?? 0));

test("a page moves in from the side it lies on, and one that asks for less motion stays still", async ({
  page,
}, info) => {
  const account = await settingsFixture(page, info, "232");
  try {
    const wrong = await watchMoves(page);
    await openApp(page, "/me");
    test.skip(!(await canMove(page)), "this browser changes pages without a move");
    await page.locator("nav.menu").getByRole("button", { name: words.menu.feed }).click();
    await expect(page).toHaveURL(/\/feed$/);
    await expect(html(page)).toHaveAttribute("data-going", "on");
    expect(await moved(page)).toBe(1);
    await page.goBack();
    await expect(page).toHaveURL(/\/me$/);
    await expect(html(page)).toHaveAttribute("data-going", "back");
    expect(await moved(page)).toBe(2);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goForward();
    await expect(page).toHaveURL(/\/feed$/);
    expect(await moved(page)).toBe(2);
    expect(wrong).toEqual([]);
  } finally {
    await account.finish();
  }
});

test("Animations in Settings turns every move off on this device, and on again", async ({ page }, info) => {
  const account = await settingsFixture(page, info, "233");
  try {
    await watchMoves(page);
    await openApp(page, "/settings");
    const animations = page.getByRole("switch", { name: people.moves.title });
    await expect(animations).toBeChecked();
    await animations.click();
    await expect(animations).not.toBeChecked();
    await expect(html(page)).toHaveAttribute("data-motion", "off");
    await page.reload();
    await expect(html(page)).toHaveAttribute("data-motion", "off");
    await expect(animations).not.toBeChecked();
    const press = () =>
      animations.evaluate(node =>
        getComputedStyle(node)
          .transitionDuration.split(",")
          .every(time => time.trim() === "0s"),
      );
    expect(await press()).toBe(true);
    await page.locator("dialog[open] button.row").filter({ hasText: people.video.title }).click();
    await expect(page).toHaveURL(/\/settings\/video$/);
    expect(await moved(page)).toBe(0);
    await page.goBack();
    await pageHasSettled(page, "[data-settings]");
    await animations.click();
    await expect(html(page)).toHaveAttribute("data-motion", "on");
    expect(await press()).toBe(false);
  } finally {
    await account.finish();
  }
});

test("the menu keeps its shape and place between the feed and the other pages", async ({ page }, info) => {
  const account = await settingsFixture(page, info, "238");
  const places = async () => {
    await expect(page.locator("nav.menu:visible")).toHaveCount(1);
    return page.locator("nav.menu :is(a, button):visible").evaluateAll(all =>
      all.map(one => {
        const { x, y, width, height } = one.getBoundingClientRect();
        return [one.getAttribute("aria-label") ?? one.textContent, x, y, width, height];
      }),
    );
  };
  try {
    await openApp(page, "/feed");
    const onFeed = await places();
    for (const path of ["/me", "/inbox", "/studio"]) {
      await openApp(page, path);
      expect(await places(), path).toEqual(onFeed);
    }
    // Search keeps the whole screen on a phone or tablet. On a computer it keeps the menu, with itself lit.
    await openApp(page, "/search");
    if (info.project.name.endsWith("computer")) {
      expect(await places()).toEqual(onFeed);
      const lit = page.locator("nav.menu [aria-current]");
      await expect(lit).toHaveCount(1);
      await expect(lit).toHaveAccessibleName(words.common.search);
    } else await expect(page.locator("nav.menu")).toBeHidden();
    // So do a game's page and the Studio's rooms. A form that asks one thing after another has no menu anywhere.
    for (const path of [
      "/g/test-orbit-hop",
      "/g/test-orbit-hop/reviews",
      "/g/test-orbit-hop/talks",
      "/g/no-such-game",
      "/studio/creator",
      "/studio/notices",
      "/studio/switch",
    ]) {
      await openApp(page, path);
      if (info.project.name.endsWith("computer")) {
        expect(await places(), path).toEqual(onFeed);
        // In the page's own colours, so it can be read on any of them.
        const colour = (one: string) =>
          page
            .locator(one + ":visible")
            .first()
            .evaluate(node => getComputedStyle(node).color);
        expect(await colour("nav.menu button"), path).toBe(await colour("header.top"));
        // The feed stays loaded, out of sight, under a game's page, with a menu of its own.
      } else await expect(page.locator("nav.menu:visible"), path).toHaveCount(0);
    }
    await openApp(page, "/studio/new");
    await expect(page.locator("nav.menu")).toHaveCount(0);
  } finally {
    await account.finish();
  }
});
