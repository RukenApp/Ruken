import { expect, test } from "@playwright/test";
import { clip, player } from "../support/feed-actions.ts";
import { hold } from "../support/hold.ts";
import { PAD, plugInPad, pressPad } from "../support/pad.ts";
import { openApp } from "../support/phone.ts";
import { waitForState } from "../support/wait.ts";

test("a player follows a maker from a clip, finds their games in Followed, and unfollows with Undo", async ({
  page,
}, info) => {
  const { finish } = await player(page, info, "705");
  try {
    await clip(page, "test-orbit-hop");
    const follow = page.locator(".info .follow");
    await follow.click();
    await expect(follow).toHaveAttribute("aria-pressed", "true");
    await page.getByRole("tab", { name: "Followed" }).click();
    await waitForState(page.locator('[data-tab="followed"]'), "ready");
    await expect(page.locator('[data-slug="test-orbit-hop"]')).toHaveCount(1);
    await expect(page.locator('[data-slug="test-soon"]')).toHaveCount(1);
    await expect(page.locator('[data-slug="test-mossy-maze"]')).toHaveCount(0);
    // Each tab has its own controls. A tab changed from Play goes on from the next tab's Play.
    const play = page.locator(".info .play");
    await play.focus();
    await page.evaluate(() => window.dispatchEvent(new WheelEvent("wheel", { deltaX: -120 })));
    await waitForState(page.locator('[data-tab="fresh"]'), "ready");
    await expect(play).toBeFocused();
    await page.getByRole("tab", { name: "Followed" }).click();
    await waitForState(page.locator('[data-tab="followed"]'), "ready");
    await follow.click();
    await expect(page.getByText("Stopped following Test Maker Pixel")).toBeVisible();
    await page.getByRole("button", { name: "Undo" }).click();
    await expect(follow).toHaveAttribute("aria-pressed", "true");
    await page.reload();
    await expect(follow).toHaveAttribute("aria-pressed", "true");
    // Without Undo it lasts: the maker's games are gone from Followed the next time it opens.
    await follow.click();
    await expect(page.getByText("Stopped following Test Maker Pixel")).toBeVisible();
    await openApp(page, "/feed/followed");
    await waitForState(page.locator('[data-tab="followed"]'), "empty");
  } finally {
    await finish();
  }
});

test("Followed left while loading shows a maker followed since", async ({ page }, info) => {
  const { finish, db, id } = await player(page, info, "716");
  try {
    await clip(page, "test-orbit-hop");
    const early = await hold(page, "**/feed/followed/__data.json*");
    await page.getByRole("tab", { name: "Followed" }).click();
    await early.asked;
    await page.getByRole("tab", { name: "Fresh" }).click();
    await early.release();
    await page.locator(".info .follow").click();
    await expect.poll(() => db.makerFollow.count({ where: { followerId: id } })).toBe(1);
    await page.getByRole("tab", { name: "Followed" }).click();
    await waitForState(page.locator('[data-tab="followed"]'), "ready");
    await expect(page.locator('[data-slug="test-orbit-hop"]')).toHaveCount(1);
  } finally {
    await finish();
  }
});

test("Followed shows No makers yet, the end card, and the sign-in card", async ({ page }, info) => {
  const { finish, db, id } = await player(page, info, "706");
  try {
    await openApp(page, "/feed/followed");
    const tab = page.locator('[data-tab="followed"]');
    await waitForState(tab, "empty");
    await expect(tab.getByText("No makers yet")).toBeVisible();
    await expect(tab.getByText("Follow a maker and their games show up here.")).toBeVisible();
    await db.makerFollow.create({ data: { followerId: id, makerId: "seed-maker-pixel", followedAt: new Date() } });
    await page.reload();
    await waitForState(tab, "ready");
    await page.locator("[data-moving]").evaluate(el => el.scrollTo({ top: el.scrollHeight, behavior: "instant" }));
    await waitForState(tab, "end");
    await expect(tab.getByText("That's all from your makers")).toBeVisible();
    await expect(tab.getByText("You've seen every game from makers you follow.")).toBeVisible();
    await tab.getByText("Back to Fresh").click();
    await expect(page).toHaveURL("/feed");
    await page.context().clearCookies();
    await openApp(page, "/feed/followed");
    await waitForState(tab, "signed-out");
    await expect(tab.getByText("Sign in to see makers you follow")).toBeVisible();
  } finally {
    await finish();
  }
});

test("a sideways swipe, the shoulder buttons, and the arrow keys move between three equal tabs", async ({ page }) => {
  await plugInPad(page);
  await clip(page);
  const tabs = page.getByRole("tab");
  const widths = await tabs.evaluateAll(nodes => nodes.map(n => n.getBoundingClientRect().width));
  expect(widths).toHaveLength(3);
  expect(Math.max(...widths) - Math.min(...widths)).toBeLessThan(1);
  const first = await page.locator("[data-current=true]").getAttribute("data-id");
  const swipe = (x: number) =>
    page.evaluate(start => {
      // One touch that moves along, as Safari does it.
      const point = { clientX: start, clientY: 200 };
      for (const [type, clientX] of [
        ["touchstart", start],
        ["touchend", start - 100],
      ] as const) {
        point.clientX = clientX;
        window.dispatchEvent(Object.assign(new Event(type), { touches: [point], changedTouches: [point] }));
      }
    }, x);
  await swipe(1);
  await expect(page).toHaveURL("/feed");
  await swipe(220);
  await expect(page).toHaveURL("/feed/followed");
  await pressPad(page, PAD.rb);
  await expect(page).toHaveURL("/feed/your-turn");
  await tabs.last().focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/feed/followed");
  await page.evaluate(() => window.dispatchEvent(new WheelEvent("wheel", { deltaX: -120 })));
  await expect(page).toHaveURL("/feed");
  await expect(page.locator("[data-current=true]")).toHaveAttribute("data-id", first!);
});
