import { expect, test } from "@playwright/test";
import { words } from "../../src/lib/words/en.ts";
import { openApp, pageRoot, presetConsent } from "../support/phone.ts";
import { GAMES_PORT } from "../support/games-gate.ts";
import { player, playing, screen } from "../support/playing.ts";
import { waitForState } from "../support/wait.ts";

test("game loading handles failure, retry, Tell the maker, and offline play without losing the game", async ({ page, context }) => {
  const member = await player(page);
  const press = (name: string) => page.getByRole("button", { name, exact: true }).click();
  const path = "/play/test-orbit-hop";
  const gate = "http://localhost:" + GAMES_PORT + "/g-*/**";
  try {
    await page.emulateMedia({ reducedMotion: "reduce" });
    const stalled = Promise.withResolvers<void>();
    await page.route(gate, async route => {
      await stalled.promise;
      await route.fulfill({ status: 503, body: "" });
    });
    // The window load event waits for the deliberately stalled iframe.
    await presetConsent(page);
    await page.goto(path, { waitUntil: "domcontentloaded" });
    await waitForState(pageRoot(page), "ready");
    await waitForState(screen(page), "getting-ready");
    await expect(screen(page)).toHaveAttribute("data-moving", "no");
    await expect(page.getByRole("progressbar")).toBeVisible();
    stalled.resolve();
    await waitForState(screen(page), "failed");
    await press(words.common.tryAgain);
    await waitForState(screen(page), "failed-again");
    await press(words.gameLoading.tell);
    await waitForState(screen(page), "told-maker");
    expect(await member.reports()).toEqual([{ reason: "broken", note: null }]);
    await press(words.gameLoading.back);
    await expect(page).toHaveURL("/g/test-orbit-hop");
    await page.unroute(gate);
    // The sample still runs when it never says it is ready. Nothing else it says can enable Sound.
    await page.route(gate, async route => {
      if (route.request().method() !== "GET") return route.continue();
      const response = await route.fetch();
      await route.fulfill({ response, body: (await response.text()).replace('type: "ruken:ready"', 'type: "ruken:achievement", code: "first"') });
    });
    await openApp(page, path);
    const frame = await playing(page);
    const before = await frame.elementHandle();
    await context.setOffline(true);
    await press(words.playCard.menu);
    await expect(page.getByRole("button", { name: words.playCard.sound })).toHaveCount(0);
    await expect(page.getByText(words.playCard.offline)).toBeVisible();
    await press(words.playCard.keep);
    await playing(page);
    expect(await before!.evaluate(el => el.isConnected)).toBe(true);
    await frame.contentFrame().locator("canvas").click();
  } finally {
    await context.setOffline(false);
    await member.cleanup();
  }
});
