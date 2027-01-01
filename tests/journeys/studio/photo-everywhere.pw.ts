import { expect, test, type Page } from "@playwright/test";
import { words } from "../../../src/lib/words/en.ts";
import { openApp } from "../../support/phone.ts";
import { player, playing } from "../../support/playing.ts";
import { completeGame, studio } from "../../support/studio.ts";
import { waitForState } from "../../support/wait.ts";

// Owner, 2026-12-31: a maker's new photo showed on their page, and the pause card kept the plain square.
test("a maker's new photo shows everywhere others see their name, and the next one takes its place", async ({
  page,
  browser,
}, info) => {
  const fixture = await studio(page, info, "604");
  const { db, id, slug, handle } = fixture;
  const context = await browser.newContext({ baseURL: info.project.use.baseURL, viewport: page.viewportSize() }),
    other = await context.newPage();
  const member = await player(other);
  try {
    await completeGame(page, fixture);
    // It plays by touch, so no phone asks for a gamepad in place of the loading card.
    await db.game.update({
      where: { slug },
      data: { releasedAt: new Date(0), playsOn: "phone_and_computer", controls: ["gamepad", "touch"] },
    });
    const face = (on: Page, within: string) => on.locator(within).getByRole("img", { name: "Dana" });
    const seen = new Set<string>();
    for (let time = 0; time < 2; time++) {
      await openApp(page, "/make/page/photo");
      await page.locator('input[type="file"]').setInputFiles("src/stories/clips/ladder/maker-photo.jpg");
      await fixture.button("Save").click();
      await expect(page).toHaveURL(/\/make\/page(\?|$)/);
      const { photoKey } = await db.makerPage.findUniqueOrThrow({ where: { userId: id } });
      expect(photoKey).not.toBeNull();
      seen.add(photoKey!);
      const shows = async (within: string, on = other) => {
        const picture = face(on, within).first();
        await expect(picture, within).toHaveAttribute("src", "/media/" + photoKey);
        // It is there to be seen, and not only asked for.
        await expect
          .poll(() => picture.evaluate(img => (img as HTMLImageElement).naturalWidth), within)
          .toBeGreaterThan(0);
      };
      await shows("main", page);
      await openApp(page, "/@" + handle);
      await shows("main", page);
      await openApp(other, "/@" + handle);
      await shows("main");
      await openApp(other, "/g/" + slug);
      await waitForState(other.locator("[data-game-page]"), "ready");
      await shows("[data-game-page]");

      // The card while the game loads, then the one while it is paused.
      const held = Promise.withResolvers<void>();
      const gate = /\/g-[^/]+\//;
      await other.route(gate, async route => {
        await held.promise;
        await route.continue();
      });
      await other.goto("/play/" + slug, { waitUntil: "domcontentloaded" });
      await shows("[data-game-loading]");
      held.resolve();
      await playing(other);
      await other.unroute(gate);
      await other.getByRole("button", { name: words.playCard.menu, exact: true }).click();
      await waitForState(other.locator("[data-play-card]"), "open");
      await shows("[data-play-card]");
      await other.screenshot({ path: info.outputPath("paused.png") });
    }
    expect(seen.size).toBe(2);
  } finally {
    await member.cleanup();
    await context.close();
    await fixture.finish();
  }
});

test("the feed that comes back after another page has each maker's photo as it is now", async ({ page }) => {
  const old = "/media/photos/00000000000000d1.png",
    current = page.locator("[data-current=true]"),
    stale = page.locator(`[data-feed] img[src="${old}"]`);
  await page.route("**" + old, route => route.fulfill({ path: "src/stories/clips/ladder/maker-photo.jpg" }));
  // The feed as it was before its makers changed their photos.
  await page.route(
    url => url.pathname === "/feed",
    async route => {
      const response = await route.fetch();
      await route.fulfill({
        response,
        body: (await response.text()).replace(/\/media\/photos\/[^"]+/g, old),
      });
    },
    { times: 1 },
  );
  await openApp(page, "/feed");
  await waitForState(current.locator(".clip"), "playing");
  // Other journeys' games come and go here, so this one goes on to a maker who is always in Fresh.
  await expect(async () => {
    if (await page.locator('[data-feed] img[alt="Test Maker Pixel"]').count()) return;
    await page.keyboard.press("PageDown");
    throw new Error("Not at that maker's game yet");
  }).toPass();
  await expect(page.locator("[data-moving]")).toHaveAttribute("data-moving", "no");
  await expect(stale).toHaveAttribute("alt", "Test Maker Pixel");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  // The address changes a moment before the feed goes. Back in between never leaves it, so nothing is asked for again.
  await expect(page.getByRole("searchbox")).toBeVisible();
  const answer = page.waitForResponse(response => new URL(response.url()).pathname === "/feed/__data.json");
  await page.goBack();
  await answer;
  await waitForState(current.locator(".clip"), "playing");
  await expect(stale).toHaveCount(0);
});
