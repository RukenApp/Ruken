import { expect, test } from "@playwright/test";
import { player } from "../../support/feed-actions.ts";
import { openApp } from "../../support/phone.ts";
import { waitForState } from "../../support/wait.ts";

test("the wishlist says where the news will come", async ({ page }, info) => {
  const { db, id, finish } = await player(page, info, "839");
  try {
    await db.wishlist.createMany({
      data: ["seed-game-soon", "seed-game-orbit"].map(gameId => ({ userId: id, gameId, addedAt: new Date() })),
    });
    await openApp(page, "/me/games");
    await page.getByRole("tab", { name: "Wishlist" }).click();
    const library = page.locator('[data-you="library"]');
    await waitForState(library, "ready");
    const footer = library.getByText("We'll tell you in your inbox the day each one comes out.");
    await expect(footer).toBeVisible();
    await library.locator('[data-slug="test-soon"] button[aria-pressed]').click();
    await expect(footer).toHaveCount(0);
    await expect(library).toContainText("Orbit Hop");
  } finally {
    await finish();
  }
});
