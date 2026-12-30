import { expect } from "@playwright/test";
import { test } from "./member-test.ts";
import { player } from "../../support/feed-actions.ts";
import { PAD, plugInPad, pressPad } from "../../support/pad.ts";
import { openApp, tabKey } from "../../support/phone.ts";
import { waitForState } from "../../support/wait.ts";
import { checkPage } from "../inbox/check-page.ts";

test("search finds members for a signed-in member", async ({ page }, info) => {
  const url = "/search?q=player%20two";
  await openApp(page, url);
  const members = page.locator("[data-members]");
  await expect(members).toHaveAttribute("data-members", "signed-out");
  await expect(members).toContainText("Sign in to find people.");
  await expect(page.getByText("@test-player-two")).toHaveCount(0);
  await checkPage(page);
  const account = await player(page, info, "777");
  try {
    await openApp(page, url);
    await waitForState(page.getByRole("region", { name: "Search" }), "results");
    await expect(members).toHaveAttribute("data-members", "ready");
    await expect(members).toContainText("@test-player-two");
    await checkPage(page);
    const follow = members.locator("[data-following]");
    for (let i = 0; i < 10 && !(await follow.evaluate(el => el === document.activeElement)); i++)
      await page.keyboard.press(tabKey(page));
    await expect(follow).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(follow).toHaveAttribute("aria-pressed", "true");
    await openApp(page, url);
    await expect(follow).toHaveAttribute("aria-pressed", "true");
    await plugInPad(page);
    await openApp(page, url);
    const who = members.getByRole("button", { name: /@test-player-two/ });
    await who.focus();
    // Follow is beside the name, or under it where the two don't fit.
    const name = (await who.boundingBox())!,
      stacked = (await follow.boundingBox())!.y >= name.y + name.height;
    await pressPad(page, stacked ? PAD.down : PAD.right);
    await expect(follow).toBeFocused();
    await pressPad(page, PAD.a);
    await expect(follow).toHaveAttribute("aria-pressed", "false");
    await pressPad(page, stacked ? PAD.up : PAD.left);
    await expect(who).toBeFocused();
    await pressPad(page, PAD.a);
    await expect(page).toHaveURL("/@test-player-two");
  } finally {
    await account.finish();
  }
});

test("an under-18 is found only by their address", async ({ page }, info) => {
  const account = await player(page, info, "778");
  try {
    for (const q of ["Test Player Five", "test-player-fiv", "@test-player-fiv"]) {
      await openApp(page, "/search?q=" + encodeURIComponent(q));
      await expect(page.locator("[data-members]")).toHaveAttribute("data-members", "none");
      await expect(page.getByText("@test-player-five")).toHaveCount(0);
    }
    for (const q of ["test-player-five", "@test-player-five"]) {
      await openApp(page, "/search?q=" + encodeURIComponent(q));
      const group = page.locator('[data-members="ready"]');
      await expect(group).toContainText("Test Player Five");
      await expect(group.locator("img")).toHaveCount(0);
      await expect(group.getByText("T", { exact: true })).toBeVisible();
      await checkPage(page);
    }
  } finally {
    await account.finish();
  }
});
