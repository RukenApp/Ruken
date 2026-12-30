import { expect } from "@playwright/test";
import { test } from "./member-test.ts";
import { player } from "../../support/feed-actions.ts";
import { openApp } from "../../support/phone.ts";
import { waitForState } from "../../support/wait.ts";
import { checkPage } from "../inbox/check-page.ts";

test("a stranger sees only the name of an under-18 member", async ({ page }) => {
  await openApp(page, "/@test-player-five");
  const top = page.locator("[data-maker-page]");
  await expect(top).toHaveAttribute("data-privacy", "friends");
  await expect(top).toContainText("Only friends can see more.");
  await expect(top.getByRole("button", { name: "Follow", exact: true })).toBeVisible();
  await expect(top.locator("main img, main nav, [data-person-tab]")).toHaveCount(0);
  for (const tab of ["reviews", "reposts"]) {
    const response = await page.request.get("/api/pages/test-player-five/items?tab=" + tab);
    expect(response.status()).toBe(404);
  }
  await checkPage(page);
});

test("a friend sees more", async ({ page }, info) => {
  const { db, id, finish } = await player(page, info, "765");
  const teen = "seed-member-five",
    followedAt = new Date();
  try {
    await db.makerFollow.createMany({
      data: [
        { followerId: id, makerId: teen, followedAt },
        { followerId: teen, makerId: id, followedAt },
      ],
    });
    await openApp(page, "/@test-player-five");
    const top = page.locator("[data-maker-page]");
    await expect(top).toHaveAttribute("data-relation", "friend");
    await expect(top.locator(".identity img, main nav")).toHaveCount(0);
    await waitForState(top.locator('[data-person-tab="reposts"]'), "ready");
    await checkPage(page);
  } finally {
    await db.makerFollow.deleteMany({ where: { makerId: id } });
    await finish();
  }
});
