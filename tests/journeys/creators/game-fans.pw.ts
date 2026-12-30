import { expect, test } from "@playwright/test";
import { openApp } from "../../support/phone.ts";
import { PAD, plugInPad, pressPad, walkTo } from "../../support/pad.ts";
import { grownUp, earlierClip } from "../../support/posts.ts";
import { completeGame, studio } from "../../support/studio.ts";
import { waitForState } from "../../support/wait.ts";

test("the maker keeps fan clips, hides them and brings them back from the game page", async ({ page }, info) => {
  await plugInPad(page);
  const fixture = await studio(page, info, "873"),
    { db, slug } = fixture;
  const tile = page.locator("[data-fans]"),
    card = page.locator("[data-fan-switch]");
  const toggle = card.getByRole("switch"),
    dialog = page.getByRole("dialog");
  try {
    // Only an adult who knows the address can open it. No shared feed ever sees this game.
    const { pull } = await completeGame(page, fixture, false);
    await db.game.update({
      where: { slug },
      data: {
        state: "live",
        livePullId: pull.id,
        ageRating: "age_18",
        contentMarks: ["gore"],
        releasedAt: new Date(0),
        changedAt: null,
      },
    });
    const clip = await earlierClip(db, await grownUp(db), pull.gameId);
    const path = "/g/" + slug,
      change = tile.getByRole("link", { name: "Change" });
    await openApp(page, path);
    await waitForState(tile, "some");
    await expect(tile).toContainText("Fan clips and streams are on for your game.");
    await change.press("Enter");
    await waitForState(card, "on");
    await toggle.press("Space");
    await expect(dialog).toHaveAccessibleName("Turn fan clips and streams off?");
    await dialog.getByRole("button", { name: "Keep them on" }).press("Enter");
    await waitForState(card, "on");
    expect(await db.fanClipsOff.count({ where: { gameId: pull.gameId } })).toBe(0);
    await toggle.press("Enter");
    await dialog.getByRole("button", { name: "Turn them off" }).press("Enter");
    await waitForState(card, "off");
    await expect(card).toContainText("Off. The clip is hidden and streams don't show.");
    expect((await page.request.get("/c/" + clip)).status()).toBe(404);
    await openApp(page, path);
    await waitForState(tile, "off-maker");
    await expect(tile.locator(".game")).toHaveCount(0);
    await change.click();
    await waitForState(card, "off");
    await walkTo(page, toggle);
    await pressPad(page, PAD.a);
    await waitForState(card, "on");
    await openApp(page, path);
    await waitForState(tile, "some");
    await tile.getByRole("button", { name: /Test Creator/ }).press("Enter");
    await expect(page).toHaveURL("/c/" + clip);
  } finally {
    await fixture.finish();
  }
});
