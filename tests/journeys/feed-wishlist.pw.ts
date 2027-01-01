import { expect, test } from "@playwright/test";
import { clip, player } from "../support/feed-actions.ts";
import { PAD, plugInPad, pressPad } from "../support/pad.ts";

test("a game not out yet shows Wishlist on its clip with no day and cannot be played", async ({ page }, info) => {
  const { finish, db, id } = await player(page, info, "707");
  try {
    const plays: string[] = [];
    page.on("request", request => {
      if (/\/(api\/)?play\//.test(new URL(request.url()).pathname)) plays.push(request.url());
    });
    await plugInPad(page);
    await clip(page, "test-soon");
    const button = page.locator(".info .play");
    await expect(button).toHaveText("Wishlist");
    await expect(page.locator(".info")).not.toContainText(/2027|June|Comes out/);
    await expect(page.getByRole("button", { name: "Play", exact: true })).toHaveCount(0);
    await page.keyboard.press("Enter");
    await expect(button).toHaveText("On your wishlist");
    await expect(page.getByText("We'll tell you when Test Solar Hop comes out")).toBeVisible();
    await pressPad(page, PAD.a);
    await expect(button).toHaveText("Wishlist");
    await page.getByRole("button", { name: "Undo" }).click();
    await expect(button).toHaveText("On your wishlist");
    expect(await db.wishlist.count({ where: { userId: id } })).toBe(1);
    await clip(page, "test-soon");
    await expect(button).toHaveText("On your wishlist");
    await button.click();
    await expect(button).toHaveText("Wishlist");
    expect(await db.wishlist.count({ where: { userId: id } })).toBe(0);
    expect(plays).toEqual([]);
    // It came out while the clip was on screen: the server refuses the wishlist, and the clip offers Play instead.
    await page.route("**/wishlist", route => route.fulfill({ status: 409 }), { times: 1 });
    await button.click();
    await expect(button).toHaveText("Play");
    await expect(page.locator(".toast[data-state=failed]")).toHaveCount(0);
  } finally {
    await finish();
  }
});
