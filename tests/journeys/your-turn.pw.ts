import { expect, test } from "@playwright/test";
import { player } from "../support/feed-actions.ts";
import { openApp, pageRoot, tabKey } from "../support/phone.ts";
import { waitForState } from "../support/wait.ts";

test("a friend's game shows in Your turn with a dot, Remove takes it away only at the server's yes, and Undo brings it back", async ({
  page,
}, info) => {
  const { db, id, finish } = await player(page, info, "713");
  const release = Promise.withResolvers<void>();
  try {
    const gameId = "seed-game-orbit";
    await db.gameSend.createMany({
      data: ["seed-member-two", "seed-maker-pixel"].map(fromId => ({
        fromId,
        toId: id,
        gameId,
        sentAt: new Date(),
      })),
    });
    await openApp(page, "/feed");
    const tab = page.getByRole("tab", { name: "Your turn" });
    await expect(tab).toHaveAttribute("data-new", "true");
    await expect(tab).toHaveAccessibleName("Your turn, new");
    const seen = page.waitForResponse("**/api/your-turn/seen");
    await tab.click();
    await waitForState(page.locator('[data-tab="your-turn"]'), "ready");
    expect((await seen).ok()).toBeTruthy();
    await expect(tab).not.toHaveAttribute("data-new");
    await expect(tab).toHaveAccessibleName("Your turn");
    const current = page.locator("[data-current=true]");
    await expect(page.locator("[data-slug]")).toHaveCount(1);
    await expect(page.locator("[data-senders] .face")).toHaveCount(2);
    const keys: (string | undefined)[] = [];
    await page.route("**/api/your-turn/remove", async route => {
      keys.push(route.request().headers()["idempotency-key"]);
      if (keys.length === 1) {
        await release.promise;
        return route.fulfill({ status: 503 });
      }
      await route.continue();
    });
    // Undo leaves after four seconds, and a slow computer can take longer than that to get to it.
    await page.evaluate(() => document.documentElement.style.setProperty("--toast-stay", "60000ms"));
    const remove = page.getByRole("button", { name: "Remove from Your turn" });
    if (info.project.name.endsWith(" phone")) {
      const more = page.locator('[data-action="more"]');
      await more.press("Enter");
      await waitForState(page.locator("[data-taste]"), "ready");
      for (let i = 0; i < 20 && !(await remove.evaluate(el => el === document.activeElement)); i++)
        await page.keyboard.press(tabKey(page));
      await expect(remove).toBeFocused();
      await page.keyboard.press("Enter");
      await expect(more).toBeFocused();
    } else await remove.click();
    const status = page.locator("[data-turn]");
    await waitForState(status, "removing");
    await expect(current).toHaveAttribute("data-slug", "test-orbit-hop");
    release.resolve();
    await waitForState(status, "remove-failed");
    await expect(current).toHaveAttribute("data-slug", "test-orbit-hop");
    await page.getByRole("button", { name: "Try again" }).click();
    await waitForState(status, "removed");
    expect(keys).toEqual([expect.any(String), keys[0]]);
    await expect(page.getByText("Nothing sent to you yet")).toBeVisible();
    await expect(page.getByText("Removed from Your turn")).toBeVisible();
    await page.route("**/api/commands/*/undo", route => route.fulfill({ status: 503 }), { times: 1 });
    await page.getByRole("button", { name: "Undo" }).click();
    const retry = page.getByRole("button", { name: "Try again" });
    await expect(retry).toBeVisible();
    await waitForState(status, "removed");
    await retry.click();
    await waitForState(status, "shown");
    await expect(current).toHaveAttribute("data-slug", "test-orbit-hop");
    await page.reload();
    await waitForState(pageRoot(page), "ready");
    await expect(current).toHaveAttribute("data-slug", "test-orbit-hop");
    // A slow computer draws little until the clip has started, and the move needs what it draws.
    await waitForState(current.locator(".clip"), "playing");
    await page.keyboard.press("PageDown");
    await waitForState(page.locator('[data-tab="your-turn"]'), "end");
    await expect(page.locator("[data-moving]")).toHaveAttribute("data-moving", "no");
    await expect(page.getByText("That's all your friends sent")).toBeVisible();
    await page.getByText("Back to Fresh").click();
    await expect(tab).not.toHaveAttribute("data-new");
    // That it was seen is kept: the dot stays away when the feed opens again.
    await openApp(page, "/feed");
    await waitForState(page.locator('[data-tab="fresh"]'), "ready");
    await expect(tab).toHaveAccessibleName("Your turn");
    await expect(tab).not.toHaveAttribute("data-new");
  } finally {
    release.resolve();
    await db.yourTurnRemoval.deleteMany({ where: { userId: id } });
    await db.gameSend.deleteMany({ where: { toId: id } });
    await finish();
  }
});

test("a game a friend's age may not see is left out of their Your turn", async ({ page }, info) => {
  const { db, id, finish } = await player(page, info, "714");
  try {
    await db.user.update({ where: { id }, data: { adultOn: new Date("2030-01-01") } });
    await db.gameSend.create({
      data: { fromId: "seed-member-two", toId: id, gameId: "seed-game-night", sentAt: new Date() },
    });
    await openApp(page, "/feed/followed");
    const tab = page.getByRole("tab", { name: "Your turn" });
    await expect(tab).not.toHaveAttribute("data-new");
    await tab.click();
    await waitForState(page.locator('[data-tab="your-turn"]'), "empty");
    await expect(page.locator("[data-slug]")).toHaveCount(0);
  } finally {
    await db.gameSend.deleteMany({ where: { toId: id } });
    await finish();
  }
});
