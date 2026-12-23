import { expect, test } from "@playwright/test";
import { countScript } from "../../support/first-load.ts";
import { player, playing } from "../../support/playing.ts";
import { waitForState } from "../../support/wait.ts";

// The most script each page may bring once the store and the kit are on it. These two came from the build's import graph.
// The browser's reading on `main` replaces them: that reading plus 3,300 B and 2,700 B (Slice 9 spec, Budgets).
const GAME_PAGE_SCRIPT_LIMIT = 218_000;
const PLAY_SCRIPT_LIMIT = 186_000;

test("the game page's script stays within its limit", async ({ page }) => {
  const script = countScript(page);
  await page.goto("/g/test-orbit-hop");
  await waitForState(page.locator("[data-game-page]"), "ready");
  const bytes = await script();
  console.log({ page: "/g/[slug]", bytes });
  expect(bytes).toBeGreaterThan(0);
  expect(bytes).toBeLessThan(GAME_PAGE_SCRIPT_LIMIT);
});

test("the play page's script stays within its limit", async ({ page }) => {
  const member = await player(page);
  try {
    const script = countScript(page);
    await page.goto("/play/test-orbit-hop");
    await playing(page);
    const bytes = await script();
    console.log({ page: "/play/[slug]", bytes });
    expect(bytes).toBeGreaterThan(0);
    expect(bytes).toBeLessThan(PLAY_SCRIPT_LIMIT);
  } finally { await member.cleanup(); }
});
