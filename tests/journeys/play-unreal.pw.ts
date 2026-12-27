import { expect, test, type Page } from "@playwright/test";
import { PrismaPg } from "@prisma/adapter-pg";
import { GAMES } from "../../scripts/seed-preview.ts";
import { words as browser } from "../../src/lib/words/browser/en.ts";
import { words } from "../../src/lib/words/en.ts";
import { PrismaClient } from "../support/generated/prisma/client.ts";
import { openApp } from "../support/phone.ts";
import { player, playing, screen } from "../support/playing.ts";
import { waitForState } from "../support/wait.ts";

const game = GAMES.find(({ slug }) => slug === "test-drift")!;

/** A new player, and an Unreal engine in the game. No other journey plays this one, and each browser here has a file of its own. */
async function withEngine(page: Page, run: () => Promise<void>) {
  const member = await player(page), db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.TEST_DATABASE_URL! }) });
  const { id } = await db.gameFile.create({ data: { pullId: game.pullId, path: `Drift/Binaries/Wasm/${crypto.randomUUID()}.wasm`, bytes: 1, contentType: "application/wasm" } });
  try {
    await run();
  } finally {
    await db.gameFile.delete({ where: { id } });
    await db.$disconnect();
    await member.cleanup();
  }
}

test("an Unreal game gets its threads where the browser has them, and any other browser says which to use", async ({ page, browserName }) => {
  await withEngine(page, async () => {
    // A test machine has no graphics card to offer.
    await page.addInitScript(() => { if (!("gpu" in navigator)) Object.defineProperty(navigator, "gpu", { value: {} }); });
    await openApp(page, "/play/" + game.slug);
    if (browserName === "chromium") {
      const frame = await playing(page);
      const inside = (await (await frame.elementHandle())!.contentFrame())!;
      expect(await inside.evaluate(() => [crossOriginIsolated, typeof SharedArrayBuffer])).toEqual([true, "function"]);
      // Only the game is set apart. Ruken's page, with its sign-in and its payments, is as it always was.
      expect(await page.evaluate(() => crossOriginIsolated)).toBe(false);
      // Any other game is as it was too.
      await openApp(page, "/play/test-orbit-hop");
      const other = (await (await (await playing(page)).elementHandle())!.contentFrame())!;
      expect(await other.evaluate(() => crossOriginIsolated)).toBe(false);
      return;
    }
    const card = page.getByRole("dialog", { name: browser.needs(game.name) });
    await waitForState(screen(page), "needs-browser");
    await expect(card.getByText(browser.how)).toBeVisible();
    await expect(screen(page).locator("iframe")).toHaveCount(0);
    await card.getByRole("button", { name: words.gameLoading.back, exact: true }).click();
    await expect(page).toHaveURL("/g/" + game.slug);
  });
});

test("a card that didn't come is asked for again, and the game never starts in its place", async ({ page, browserName }) => {
  await withEngine(page, async () => {
    // Without WebGPU no browser can run it.
    await page.addInitScript(() => Object.defineProperty(navigator, "gpu", { value: undefined }));
    let lost = true;
    await page.route("**/_app/immutable/**/*.js", async route => {
      const response = await route.fetch();
      await (lost && (await response.text()).includes("can't run here") ? route.abort() : route.fulfill({ response }));
    });
    await openApp(page, "/play/" + game.slug);
    await waitForState(screen(page), "failed");
    lost = false;
    await page.getByRole("button", { name: words.common.tryAgain, exact: true }).click();
    // Another browser may remember that the file was lost. Then this card stays, with Go back on it.
    if (browserName === "chromium") await waitForState(screen(page), "needs-browser");
    await expect(screen(page).locator("iframe")).toHaveCount(0);
  });
});
