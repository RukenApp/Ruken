import { expect, test } from "@playwright/test";
import { beforeRelease, gameId, member } from "./member.ts";

test("a wishlisted game that comes out lands in the inbox", async ({ page }, info) => {
  const { db, userId, open, screen, finish } = await member(page, info, "836");
  try {
    await db.wishlist.createMany({
      data: [gameId, "seed-game-soon"].map(gameId => ({ gameId, userId, addedAt: beforeRelease })),
    });
    await open();
    await expect(screen.locator("li")).toHaveText([/Orbit Hop is out now.*It was on your wishlist/]);
    await expect(screen.getByRole("link")).toHaveAttribute("href", "/g/test-orbit-hop");
  } finally {
    await finish();
  }
});
