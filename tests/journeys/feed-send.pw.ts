import { expect, test } from "@playwright/test";
import { clip, player } from "../support/feed-actions.ts";
import { waitForState } from "../support/wait.ts";

test("a player sends a game to one friend and to all friends, undoes one, and sees it didn't send with no connection", async ({
  page,
}, info) => {
  const { db, id, finish, button } = await player(page, info, "711");
  try {
    const followedAt = new Date();
    await db.makerFollow.createMany({
      data: ["seed-maker-pixel", "seed-member-two"].flatMap(friend => [
        { followerId: id, makerId: friend, followedAt },
        { followerId: friend, makerId: id, followedAt },
      ]),
    });
    await clip(page, "test-orbit-hop");
    await page.locator('[data-action="share"]').click();
    const sheet = page.locator("dialog .share");
    await waitForState(sheet, "nobody");
    await button("Test Player Two").click();
    await waitForState(sheet, "one");
    await button("Send to Test Player Two").click();
    await waitForState(sheet, "sent");
    const count = () => db.gameSend.count({ where: { fromId: id, gameId: "seed-game-orbit" } });
    expect(await count()).toBe(1);
    await button("Undo").click();
    await waitForState(sheet, "undone");
    expect(await count()).toBe(0);
    await button("All friends").click();
    await page.getByRole("searchbox", { name: "Find a friend" }).fill("pixel");
    await button("Test Maker Pixel").click();
    const keys: (string | undefined)[] = [];
    await page.route("**/api/sends", route => {
      keys.push(route.request().headers()["idempotency-key"]);
      return keys.length === 1 ? route.abort() : route.continue();
    });
    await button("Send to 2 friends").click();
    await waitForState(sheet, "failed");
    await expect(sheet.getByText(/That didn't send/)).toBeVisible();
    await button("Try again").click();
    await waitForState(sheet, "sent");
    expect(keys[0]).toBeTruthy();
    expect(keys).toEqual([keys[0], keys[0]]);
    expect(await count()).toBe(2);
  } finally {
    await db.gameSend.deleteMany({ where: { fromId: id } });
    await db.makerFollow.deleteMany({ where: { makerId: id } });
    await finish();
  }
});

test("Share offers the link, more ways, and the QR code to a visitor and to a player with no friends", async ({
  page,
}, info) => {
  const { finish, button } = await player(page, info, "712");
  try {
    for (const state of ["no-friends", "signed-out"]) {
      if (state === "signed-out") await page.context().clearCookies();
      await clip(page);
      await page.locator('[data-action="share"]').click();
      await waitForState(page.locator("dialog .share"), state);
      await expect(page.locator("dialog .copy")).toBeVisible();
      await button("More ways").click();
      await waitForState(page.locator("dialog .ways"), "ways");
      await expect(page.locator("dialog [data-app]")).toHaveCount(7);
      await button("QR code").click();
      await waitForState(page.locator("dialog .qr[data-state=qr]"), "qr");
    }
  } finally {
    await finish();
  }
});
