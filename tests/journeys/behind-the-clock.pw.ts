// The phone apps put the page behind the phone's clock and battery, and the computer app behind its window's own buttons.
// Pages say how high that strip is as `--window-top` (src/lib/ui/tokens.css): their colour and pictures fill it, and
// nothing a person reads or presses is in it, before a scroll or after.
import { expect, test, type Page } from "@playwright/test";
import { words } from "../../src/lib/words/en.ts";
import { openApp } from "../support/phone.ts";
import { player, playing, screen } from "../support/playing.ts";
import { pageHasSettled, waitForState } from "../support/wait.ts";

const STRIP = 44;

/** As the apps do it. The phone's own height for it is the browser's to give, so here it is set as the computer app sets it. */
async function inTheApp(page: Page) {
  await page.addInitScript(strip => {
    Object.assign(window, {
      rukenApp: Object.freeze({ kind: "phone", system: "android", version: "0.1.1", behindClock: true }),
    });
    const set = () => document.documentElement?.style.setProperty("--window-top", strip + "px");
    set();
    addEventListener("DOMContentLoaded", set);
  }, STRIP);
}

/** What a person would read or press in the strip. What scrolls past behind it is fine, so that is only asked of a page at its top. */
const inTheStrip = (page: Page) =>
  page.evaluate(strip => {
    const stays = (el: Element | null): boolean =>
      !!el && (["fixed", "sticky"].includes(getComputedStyle(el).position) || stays(el.parentElement));
    const top = document.querySelector("dialog:modal") ?? document.body,
      found: string[] = [];
    for (const el of top.querySelectorAll(
      "button, a[href], input, textarea, h1, h2, h3, p, b, strong, small, span, div, li, dt, dd, label, summary, svg",
    )) {
      const box = el.getBoundingClientRect(),
        words =
          el.matches("button, a, input, svg") ||
          [...el.childNodes].some(one => one.nodeType === 3 && one.textContent!.trim());
      if (
        !words ||
        getComputedStyle(el).clipPath !== "none" ||
        box.width < 2 ||
        box.height < 2 ||
        box.bottom <= 0 ||
        box.top >= strip - 0.5 ||
        !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })
      )
        continue;
      if (scrollY > 0 && !stays(el)) continue;
      found.push(
        `${el.tagName.toLowerCase()} "${el.textContent!.trim().slice(0, 40) || el.getAttribute("aria-label") || ""}" at ${Math.round(box.top)}`,
      );
    }
    return found;
  }, STRIP);

async function clear(page: Page, name: string) {
  await pageHasSettled(page);
  expect.soft(await inTheStrip(page), name).toEqual([]);
  await page.evaluate(() => scrollTo({ top: 300, behavior: "instant" }));
  await pageHasSettled(page);
  expect.soft(await inTheStrip(page), name + ", scrolled").toEqual([]);
}

test("in the apps nothing to read or press is behind the clock, signed out", async ({ page }) => {
  await inTheApp(page);
  await openApp(page, "/feed");
  await expect(page.locator("meta[name=viewport]")).toHaveAttribute("content", /, viewport-fit=cover$/);
  await waitForState(page.locator("[data-current=true] .clip"), "playing");
  expect(
    (await page.locator("[data-current=true] .clip").boundingBox())!.y,
    "the clip fills the strip",
  ).toBeLessThanOrEqual(0);
  await clear(page, "/feed");
  for (const path of [
    "/search",
    "/g/test-orbit-hop",
    "/@test-pixel",
    "/about",
    "/rules",
    "/terms",
    "/sign-in",
    "/studio",
    "/nothing-here",
  ]) {
    await openApp(page, path);
    await clear(page, path);
  }
});

test("in the apps nothing to read or press is behind the clock, signed in and in a game", async ({ page }) => {
  await inTheApp(page);
  const member = await player(page);
  try {
    for (const path of [
      "/feed",
      "/inbox",
      "/inbox/alerts",
      "/me",
      "/settings",
      "/settings/people",
      "/join",
      "/make",
      "/make/new",
      "/g/test-orbit-hop/reviews",
    ]) {
      await openApp(page, path);
      await clear(page, path);
    }
    await openApp(page, "/play/test-orbit-hop");
    const frame = await playing(page);
    expect((await frame.boundingBox())!.y, "a game starts under the strip").toBe(STRIP);
    expect((await screen(page).boundingBox())!.y).toBe(0);
    expect.soft(await inTheStrip(page)).toEqual([]);
    await page.getByRole("button", { name: words.playCard.menu, exact: true }).click();
    await waitForState(screen(page), "paused");
    expect.soft(await inTheStrip(page)).toEqual([]);
  } finally {
    await member.cleanup();
  }
});

test("in a browser there is no strip", async ({ page }) => {
  await openApp(page, "/feed");
  await expect(page.locator("meta[name=viewport]")).toHaveAttribute("content", "width=device-width, initial-scale=1");
  expect(await page.evaluate(() => getComputedStyle(document.body, "::before").height)).toBe("0px");
  // Where the size comes from in the phone apps, as the tests above set their own.
  const said = await page.evaluate(() =>
    [...document.styleSheets]
      .flatMap(sheet => [...sheet.cssRules])
      .flatMap(rule =>
        rule instanceof CSSStyleRule && rule.selectorText === ":root"
          ? [rule.style.getPropertyValue("--window-top").trim()]
          : [],
      )
      .filter(Boolean),
  );
  expect(said).toEqual([expect.stringMatching(/^env\(safe-area-inset-top, ?0(px)?\)$/)]);
});
