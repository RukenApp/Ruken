import { expect, test } from "@playwright/test";
import { AS_LIVE_COOKIE } from "../../../src/lib/hidden.ts";
import { countScript } from "../../support/first-load.ts";
import { player, playing } from "../../support/playing.ts";
import { waitForState } from "../../support/wait.ts";

// The most script each page may bring once the store and the kit are on it: the browser's reading on `main` before Slice 9.
// The store and the kit fit in that since the picture viewer and the report card come late, and the play page got a sixth smaller
// once the page for a game that is gone came late too, and the game page left the Studio's words behind. Lower them when a page gets smaller; never raise them.
const GAME_PAGE_SCRIPT_LIMIT = 178_000;
/** The same page on ruken.io, where reviews, talks and playtests are off and their script stays away (src/routes/g/[slug]/+page.ts). */
const LIVE_GAME_PAGE_SCRIPT_LIMIT = 166_000;
const PLAY_SCRIPT_LIMIT = 133_000;

test("the game page's script stays within its limit", async ({ page }) => {
  const script = countScript(page);
  await page.goto("/g/test-orbit-hop");
  await waitForState(page.locator("[data-game-page]"), "ready");
  const bytes = await script();
  console.log({ page: "/g/[slug]", bytes });
  expect(bytes).toBeGreaterThan(0);
  expect(bytes).toBeLessThan(GAME_PAGE_SCRIPT_LIMIT);
});

test("on ruken.io the game page brings no script for what is hidden there", async ({ page, baseURL }) => {
  await page.context().addCookies([{ name: AS_LIVE_COOKIE, value: "1", url: baseURL! }]);
  const script = countScript(page);
  await page.goto("/g/test-orbit-hop");
  await waitForState(page.locator("[data-game-page]"), "ready");
  const bytes = await script();
  console.log({ page: "/g/[slug], as on ruken.io", bytes });
  expect(bytes).toBeGreaterThan(0);
  expect(bytes).toBeLessThan(LIVE_GAME_PAGE_SCRIPT_LIMIT);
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
  } finally {
    await member.cleanup();
  }
});
