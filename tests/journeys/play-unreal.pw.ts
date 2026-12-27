import { expect, test } from "@playwright/test";
import { PrismaPg } from "@prisma/adapter-pg";
import { GAMES } from "../../scripts/seed-preview.ts";
import { words as browser } from "../../src/lib/words/browser/en.ts";
import { words } from "../../src/lib/words/en.ts";
import { PrismaClient } from "../support/generated/prisma/client.ts";
import { openApp } from "../support/phone.ts";
import { player, playing, screen } from "../support/playing.ts";
import { waitForState } from "../support/wait.ts";

const game = GAMES.find(({ slug }) => slug === "test-cloud")!;

test("an Unreal game gets its threads where the browser has them, and any other browser says which to use", async ({ page, browserName }) => {
  const member = await player(page), db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.TEST_DATABASE_URL! }) });
  // The file that makes it an Unreal game. No other journey plays this one, and each browser here has a file of its own.
  const { id } = await db.gameFile.create({ data: { pullId: game.pullId, path: `Cloud/Binaries/Wasm/${crypto.randomUUID()}.wasm`, bytes: 1, contentType: "application/wasm" } });
  try {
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
    await waitForState(screen(page), "needs-browser");
    const card = page.getByRole("dialog", { name: browser.needs(game.name) });
    await expect(card.getByText(browser.how)).toBeVisible();
    await expect(screen(page).locator("iframe")).toHaveCount(0);
    await card.getByRole("button", { name: words.gameLoading.back, exact: true }).click();
    await expect(page).toHaveURL("/g/" + game.slug);
  } finally {
    await db.gameFile.delete({ where: { id } });
    await db.$disconnect();
    await member.cleanup();
  }
});
