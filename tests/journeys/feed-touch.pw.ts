import { expect, test, type Page } from "@playwright/test";
import { words } from "../../src/lib/words/en.ts";
import { clip, player, selectClip } from "../support/feed-actions.ts";
import { hold } from "../support/hold.ts";
import { openApp } from "../support/phone.ts";
import { waitForState } from "../support/wait.ts";

const feed = (page: Page) => page.locator("[data-feed]");
const like = (page: Page) => page.locator('[data-action="like"]');
/** A finger's tap on the clip that plays, `times` times in a row. */
const tap = (page: Page, times: number) =>
  page.locator("[data-current=true] .clip video").evaluate((video, times) => {
    for (let i = 0; i < times; i++) {
      video.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerType: "touch" }));
      video.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, pointerType: "touch" }));
      video.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    }
  }, times);
/** A finger comes down on the first clip and moves down by `far`. */
const pull = (page: Page, far: number) =>
  page.locator("[data-moving]").evaluate(async (pager, far) => {
    // One touch that moves along, as Safari does it.
    const touch = { clientX: 100, clientY: 0 };
    const at = (type: string, y: number) => {
      touch.clientY = y;
      pager.dispatchEvent(
        Object.assign(new Event(type, { bubbles: true }), {
          touches: type === "touchend" ? [] : [touch],
          changedTouches: [touch],
        }),
      );
    };
    at("touchstart", 200);
    // What answers the pull comes with the first touch.
    const until = performance.now() + 5000;
    while (!pager.querySelector("[data-pull]") && performance.now() < until) {
      await new Promise(requestAnimationFrame);
      at("touchmove", 200 + far);
    }
    at("touchend", 200 + far);
  }, far);

test("two taps on a clip like it and stay in the feed, and one tap opens its game", async ({ page }, info) => {
  const { finish, id, db } = await player(page, info, "724");
  try {
    await clip(page, "test-orbit-hop");
    await waitForState(like(page), "off");
    await tap(page, 2);
    await waitForState(like(page), "on");
    // Two more leave the like as it is.
    await tap(page, 2);
    await expect(like(page)).toHaveAttribute("aria-pressed", "true");
    await expect(page).toHaveURL(/\/feed$/);
    expect(await db.gameMark.count({ where: { userId: id } })).toBe(1);
    // The first tap asked for the game's page. What was done since shows on it.
    const save = page.locator('[data-action="save"]');
    await save.click();
    await waitForState(save, "on");
    const fresh = page.waitForRequest("**/g/test-orbit-hop/__data.json*");
    await tap(page, 1);
    await fresh;
    await expect(page.locator("[data-game-page=ready]")).toBeVisible();
    await expect(page).toHaveURL(/\/g\/test-orbit-hop$/);
  } finally {
    await finish();
  }
});

test("pulling the first clip down asks for the feed again, and a short pull doesn't", async ({ page }) => {
  await openApp(page, "/feed");
  await waitForState(feed(page), "ready");
  let asked = 0;
  await page.route("**/feed/__data.json*", route => {
    asked++;
    return route.continue();
  });
  await pull(page, 40);
  await expect(page.locator("[data-pull]")).toHaveCount(0);
  expect(asked).toBe(0);
  await pull(page, 300);
  await expect.poll(() => asked).toBe(1);
  await waitForState(feed(page), "ready");
  await waitForState(page.locator("[data-current=true] .clip"), "playing");
});

/** What someone does with the sign-in card after Like, and comes back to the feed still signed out. */
const LEFT: [string, (page: Page) => Promise<void>][] = [
  [
    "closed",
    async page => {
      await expect(page.getByLabel(words.field.phone, { exact: true })).toBeVisible();
      await page.getByRole("button", { name: words.common.close, exact: true }).click();
    },
  ],
  [
    "left for About",
    async page => {
      await page.getByRole("link", { name: words.gettingIn.about }).click();
      await expect(page).toHaveURL("/about");
      await page.getByRole("link", { name: "See the games" }).first().click();
    },
  ],
  [
    "left while it was on its way",
    async page => {
      await page.getByRole("tab", { name: "Followed" }).click();
      await expect(page).toHaveURL("/feed/followed");
      await page.getByRole("tab", { name: "Fresh" }).click();
    },
  ],
];
test("a Like left at the sign-in card doesn't come true when they are signed in later", async ({ page }, info) => {
  const { finish, db, id, phone, password, button } = await player(page, info, "729");
  try {
    for (const [left, leave] of LEFT) {
      await test.step(left, async () => {
        await page.context().clearCookies();
        await clip(page, "test-orbit-hop");
        const late = left.endsWith("way") ? await hold(page, "**/sign-in/__route.js*") : undefined;
        await like(page).click();
        await button(words.common.signIn).click();
        await late?.asked;
        await leave(page);
        await late?.release();
        await expect(page).toHaveURL("/feed");
        await waitForState(feed(page), "ready");
        // They sign in beside it, in another tab of the same browser.
        const beside = await page.context().newPage();
        await openApp(beside, "/sign-in?next=%2Fsettings");
        await beside.getByLabel(words.field.phone, { exact: true }).fill(phone);
        await beside.getByLabel(words.gettingIn.password).and(beside.locator("input")).fill(password);
        await beside.getByRole("button", { name: words.gettingIn.signIn, exact: true }).click();
        await expect(beside).toHaveURL("/settings");
        await beside.close();
        // A finger pulls the feed down, which asks for all of it again, and it is theirs now.
        await page.locator("[data-moving]").evaluate(el => el.scrollTo({ top: 0, behavior: "instant" }));
        await expect(page.locator("[data-entry]").first()).toHaveAttribute("data-current", "true");
        const asked = page.waitForResponse("**/feed/__data.json*");
        await pull(page, 300);
        await asked;
        await waitForState(feed(page), "ready");
        await selectClip(page, "test-orbit-hop");
        // Signed in, Save goes through, and it is all that does.
        await page.locator('[data-action="save"]').click();
        await waitForState(page.locator('[data-action="save"]'), "on");
        await waitForState(like(page), "off");
        expect(await db.gameMark.findMany({ where: { userId: id }, select: { kind: true } })).toEqual([
          { kind: "save" },
        ]);
        await db.gameMark.deleteMany({ where: { userId: id } });
      });
    }
  } finally {
    await finish();
  }
});

test("clips that Ruken itself couldn't send say so, without blaming the connection", async ({ page }) => {
  await openApp(page, "/feed");
  await waitForState(feed(page), "ready");
  const last = () =>
    page.locator("[data-moving]").evaluate(el => el.scrollTo({ top: el.scrollHeight, behavior: "instant" }));
  await page.route("**/api/feed?*", route => route.fulfill({ status: 503 }), { times: 1 });
  await last();
  await waitForState(feed(page), "moreFailed");
  await expect(feed(page)).toContainText(words.pageBroke.line);
  // The next time it's the connection, and the line is the usual one again.
  await page.route("**/api/feed?*", route => route.abort(), { times: 1 });
  await page.getByRole("button", { name: "Try again" }).click();
  await waitForState(feed(page), "moreFailed");
  await expect(feed(page)).not.toContainText(words.pageBroke.line);
});

test("a game's page loaded again takes one Back to leave, as it did before", async ({ page }) => {
  const game = page.locator("[data-game-page=ready]");
  /** The page is up, and the clip that Back shows is written under it. */
  const opened = async () => {
    await expect(game).toBeVisible();
    await expect.poll(() => page.evaluate(() => JSON.stringify(history.state))).toContain("shared");
  };
  const back = async () => {
    await page.goBack();
    await waitForState(page.locator("[data-current=true] .clip"), "playing");
    await expect(page.locator("[data-game-page]")).toHaveCount(0);
  };
  await openApp(page, "/g/test-orbit-hop");
  await opened();
  const steps = await page.evaluate(() => history.length);
  for (let i = 0; i < 2; i++) {
    await page.reload();
    await opened();
    await waitForState(page.locator("[data-page]"), "ready");
  }
  expect(await page.evaluate(() => history.length)).toBe(steps);
  await back();
  // The clip has the game's address, so loading it again opens the game, with the clip under it once more.
  await page.reload();
  await opened();
  expect(await page.evaluate(() => history.length)).toBe(steps);
  await back();
});

test("a second tap that is slow to lift still likes the clip", async ({ page }, info) => {
  await page.clock.install();
  const { finish } = await player(page, info, "727");
  try {
    await clip(page, "test-orbit-hop");
    const finger = (type: "pointerdown" | "pointerup" | "click") =>
      page.locator("[data-current=true] .clip video").evaluate((video, type) => {
        const how = { bubbles: true, pointerType: "touch" };
        video.dispatchEvent(type === "click" ? new MouseEvent(type, how) : new PointerEvent(type, how));
      }, type);
    await page.clock.pauseAt(Date.now() + 60_000);
    await tap(page, 1);
    await page.clock.runFor(200);
    await finger("pointerdown");
    await page.clock.runFor(200);
    await finger("pointerup");
    await finger("click");
    await page.clock.resume();
    await waitForState(like(page), "on");
    await expect(page).toHaveURL(/\/feed$/);
  } finally {
    await finish();
  }
});

test("a button pressed right after one tap on a clip wins over the game", async ({ page }) => {
  await page.clock.install();
  await openApp(page, "/feed");
  await waitForState(page.locator("[data-current=true] .clip"), "playing");
  await tap(page, 1);
  await page.locator('[data-action="share"]').evaluate((button: HTMLButtonElement) => button.click());
  await expect(page.getByRole("dialog")).toBeVisible();
  // Longer than the tap waits for a second one.
  await page.clock.runFor(600);
  await expect(page).toHaveURL(/\/feed$/);
  await expect(page.getByRole("dialog")).toBeVisible();
});
