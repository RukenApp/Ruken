import { expect, test, type Page } from "@playwright/test";
import { openApp, pageRoot, presetConsent } from "../support/phone.ts";
import { settingsFixture } from "../support/settings.ts";
import { lookAgain, pageHasSettled, waitForState } from "../support/wait.ts";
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
    await page.locator("nav.menu").getByRole("link", { name: words.menu.feed }).click();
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

test("Back pressed while a page still comes in moves the page back", async ({ page }, info) => {
  const account = await settingsFixture(page, info, "259");
  try {
    const wrong = await watchMoves(page);
    // A slow computer takes a while over its picture of the old page, and Back is pressed before the new one is there.
    await page.addInitScript(() => {
      const start = document.startViewTransition?.bind(document);
      if (!start) return;
      document.startViewTransition = ((change: ViewTransitionUpdateCallback) => {
        document.startViewTransition = start;
        const back = new Promise(done => addEventListener("popstate", done, { once: true }));
        history.back();
        return start(async () => {
          await back;
          // Kit has heard the press by the time an answer is back.
          await fetch("/health");
          await change?.();
        });
      }) as typeof document.startViewTransition;
    });
    await openApp(page, "/me");
    test.skip(!(await canMove(page)), "this browser changes pages without a move");
    await page.locator("nav.menu").getByRole("link", { name: words.menu.feed }).click();
    await expect(html(page)).toHaveAttribute("data-going", "back");
    await expect(page).toHaveURL(/\/me$/);
    await expect(page.locator("[data-you]")).toBeVisible();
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

/** Keeps the page's script from coming until it is let go, so what shows before it stays on screen to be looked at. */
async function holdScript(page: Page) {
  const address = "**/_app/**/*.js";
  let letGo = () => {};
  const held = new Promise<void>(done => (letGo = done));
  await page.route(address, async route => {
    await held;
    await route.fallback();
  });
  return async () => {
    letGo();
    await waitForState(pageRoot(page), "ready");
    await page.unroute(address);
  };
}

for (const motion of ["on", "off"])
  test(`Ruken shows itself opening once, not between its pages, with animations ${motion}`, async ({ page }, info) => {
    const account = await settingsFixture(page, info, motion === "on" ? "260" : "261");
    // The opening screen's own word. In a browser only its thin line ever shows (home.pw.ts), so this is one of Ruken's apps.
    const opening = page.locator("[data-opening] .name");
    /** A whole new page: what it says is there before its script is, and the opening screen isn't. */
    const next = async (press: () => Promise<unknown>, address: string, there: string) => {
      const letGo = await holdScript(page);
      await Promise.all([page.waitForURL("**" + address, { waitUntil: "commit" }), press()]);
      await expect(page.locator(there).first()).toBeVisible();
      await expect(opening).toBeHidden();
      await letGo();
      await expect(page.locator(there).first()).toBeVisible();
    };
    const settings = "dialog.card h2.title";
    try {
      await page.addInitScript(choice => {
        localStorage.setItem("rk_motion", choice);
        Object.assign(window, { rukenApp: Object.freeze({ kind: "phone", system: "android", version: "9.0.0" }) });
      }, motion);
      await presetConsent(page);
      const letGo = await holdScript(page);
      await page.goto("/me", { waitUntil: "commit" });
      await expect(opening).toBeVisible();
      await letGo();
      await expect(opening).toHaveCount(0);
      await next(
        () => page.getByRole("button", { name: words.feed.settings, exact: true }).first().click(),
        "/settings",
        settings,
      );
      // The card that was drawn with the page is the one that opens, so it doesn't come in a second time.
      await expect(page.locator("dialog.card")).toHaveAttribute("data-arrives", "whole");
      expect(await page.locator("dialog.card").evaluate(card => card.matches(":modal"))).toBe(true);
      await next(() => page.goBack({ waitUntil: "commit" }), "/me", "[data-you]");
      await next(() => page.goForward({ waitUntil: "commit" }), "/settings", settings);
      await next(() => page.reload({ waitUntil: "commit" }), "/settings", settings);
    } finally {
      await account.finish();
    }
  });

test("a page whose script never comes still offers Try again, from inside Ruken too", async ({ page }, info) => {
  const letGo = await holdScript(page);
  // Come to from a page of ours, with nothing loaded before: WebKit reloads a page with the scripts it has in memory, which nothing can hold.
  await page.goto("/search", { waitUntil: "commit", referer: info.project.use.baseURL + "/feed" });
  // The page has only begun to come, so this waits for its first line.
  await expect(page.locator("html")).toHaveAttribute("data-inside");
  await expect(page.locator("[data-opening] .name")).toBeHidden();
  // It waits one whole budget before it says so.
  await lookAgain(() => expect(page.locator('[data-opening][data-state="failed"]')).toBeVisible());
  await letGo();
});

test("the page that goes stays whole until the next one is over it", async ({ page }, info) => {
  const account = await settingsFixture(page, info, "262");
  try {
    await page.addInitScript(() => {
      const start = document.startViewTransition?.bind(document);
      if (!start) return;
      document.startViewTransition = ((change: ViewTransitionUpdateCallback) => {
        const move = start(change);
        void move.ready.then(() => {
          const old = document
            .getAnimations()
            .filter(one => (one.effect as KeyframeEffect).pseudoElement === "::view-transition-old(root)");
          document.documentElement.dataset.oldMoves = String(old.length);
        });
        return move;
      }) as typeof document.startViewTransition;
    });
    await openApp(page, "/settings");
    test.skip(!(await canMove(page)), "this browser changes pages without a move");
    await page.locator("dialog[open] button.row").filter({ hasText: people.video.title }).click();
    await expect(page).toHaveURL(/\/settings\/video$/);
    await expect(html(page)).toHaveAttribute("data-old-moves", "0");
    await expect(page.locator("dialog.card")).toHaveAttribute("data-arrives", "whole");
    await expect(html(page)).not.toHaveAttribute("data-arriving");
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
    // Reviews opened from a paused game have one way on, back to the game.
    for (const path of ["/studio/new", "/g/test-orbit-hop/reviews?fromPlay=1"]) {
      await openApp(page, path);
      await expect(page.locator("nav.menu"), path).toHaveCount(0);
    }
    expect(await page.locator("main").evaluate(main => getComputedStyle(main.parentElement!).paddingLeft)).toBe("0px");
  } finally {
    await account.finish();
  }
});
