import { expect, test } from "@playwright/test";
import { words } from "../../src/lib/words/en.ts";
import { BEAT_EVERY_MS } from "../../src/lib/play-beat.ts";
import { openApp, pageRoot, presetConsent, tabKey } from "../support/phone.ts";
import { GAMES_PORT } from "../support/games-gate.ts";
import { player, playing, screen } from "../support/playing.ts";
import { lookAgain, waitForState } from "../support/wait.ts";

test("game loading handles failure, retry, Tell the maker, and offline play without losing the game", async ({
  page,
  context,
}) => {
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
      await route.fulfill({
        response,
        body: (await response.text()).replace('type: "ruken:ready"', 'type: "ruken:achievement", code: "first"'),
      });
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

test("a problem report that doesn't send says so, and sends once on the next press", async ({ page }) => {
  const member = await player(page),
    w = words.playCard;
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  try {
    await openApp(page, "/play/test-orbit-hop");
    await playing(page);
    await button(w.menu).click();
    await button(w.problem).click();
    await expect(button(words.report.pickReason)).toBeDisabled();
    await button(w.broken[1]).click();
    await page.getByRole("textbox").fill("After the first level");
    await page.route("**/api/games/*/report", route => route.fulfill({ status: 503 }), { times: 1 });
    await button(words.report.send).click();
    await waitForState(page.locator(".report"), "failed");
    await expect(page.getByRole("alert")).toHaveText(words.report.didntSend);
    await expect(page.getByRole("textbox")).toHaveValue("After the first level");
    expect(await member.reports()).toEqual([]);
    await page.locator("[data-play-card] footer .main").click();
    await waitForState(page.locator("[data-play-card]"), "problemsent");
    expect(await member.reports()).toEqual([{ reason: "broken", note: w.broken[1] + "\nAfter the first level" }]);
    await button(w.keep).click();
    await playing(page);
  } finally {
    await member.cleanup();
  }
});

test("Tell the maker can be pressed again when it didn't send, and Go back leaves the game that won't load", async ({
  page,
}) => {
  const member = await player(page);
  const press = (name: string) => page.getByRole("button", { name, exact: true }).click();
  try {
    await page.route("http://localhost:" + GAMES_PORT + "/g-*/**", route => route.fulfill({ status: 503, body: "" }));
    await openApp(page, "/play/test-orbit-hop");
    await waitForState(screen(page), "failed");
    // Once may be the connection, so the maker is not told yet.
    await expect(page.getByRole("button", { name: words.gameLoading.tell })).toHaveCount(0);
    await press(words.common.tryAgain);
    await waitForState(screen(page), "failed-again");
    await page.route("**/api/play/load-failed", route => route.fulfill({ status: 503 }), { times: 1 });
    await press(words.gameLoading.tell);
    await expect(page.getByRole("alert")).toHaveText(words.report.didntSend);
    await waitForState(screen(page), "failed-again");
    expect(await member.reports()).toEqual([]);
    await press(words.gameLoading.tell);
    await waitForState(screen(page), "told-maker");
    expect(await member.reports()).toEqual([{ reason: "broken", note: null }]);
    await press(words.gameLoading.back);
    await expect(page).toHaveURL("/g/test-orbit-hop");
    await waitForState(page.locator("[data-game-page]"), "ready");
  } finally {
    await member.cleanup();
  }
});

test("keys alone move the game menu, look round the pause card and go back to the game", async ({ page }) => {
  const member = await player(page),
    w = words.playCard;
  const card = page.locator("[data-play-card]"),
    menu = page.getByRole("button", { name: w.menu, exact: true });
  try {
    await openApp(page, "/play/test-orbit-hop");
    await playing(page);
    await menu.focus();
    await expect(menu).toHaveAttribute("data-edge", "left");
    await page.keyboard.press("ArrowRight");
    await expect(menu).toHaveAttribute("data-edge", "right");
    await page.keyboard.press("Enter");
    await waitForState(card, "open");
    await expect(card).toHaveAttribute("data-side", "right");
    // Tab goes round the card and never into the game under it.
    for (let step = 0; step < 14; step++) {
      await page.keyboard.press(tabKey(page));
      await expect(card.locator(":focus")).toHaveCount(1);
    }
    await page.getByRole("button", { name: w.problem, exact: true }).press("Enter");
    await waitForState(card, "problem");
    await page.getByRole("button", { name: w.unsafe, exact: true }).press("Enter");
    await waitForState(card, "problem.unsafe");
    for (const state of ["problem", "open"]) {
      await page.keyboard.press("Escape");
      await waitForState(card, state);
    }
    await page.getByRole("button", { name: w.restart, exact: true }).press("Enter");
    await waitForState(card, "restart");
    await page.keyboard.press("Escape");
    await waitForState(screen(page), "playing");
    await expect(page.locator("[data-play-screen] iframe")).toBeFocused();
  } finally {
    await member.cleanup();
  }
});

test("a game takes the whole screen and gives it back", async ({ page }) => {
  const member = await player(page),
    w = words.playCard;
  const full = page.getByRole("button", { name: w.full, exact: true });
  try {
    await openApp(page, "/play/test-orbit-hop");
    await playing(page);
    await page.getByRole("button", { name: w.menu, exact: true }).click();
    // As in Safari on an iPhone, no page can take the whole screen in a WebKit that stands in for a phone.
    if (!(await page.evaluate(() => !!document.fullscreenEnabled))) return await expect(full).toHaveCount(0);
    await expect(full).toHaveAttribute("aria-pressed", "false");
    await full.click();
    await expect(full).toHaveAttribute("aria-pressed", "true");
    expect(await page.evaluate(() => document.fullscreenElement === document.documentElement)).toBe(true);
    // Keys from here: in the full screen of WebKit on Linux, Playwright's pointer lands beside the button it aims at.
    await page.getByRole("button", { name: w.keep, exact: true }).press("Enter");
    await playing(page);
    await page.getByRole("button", { name: w.menu, exact: true }).press("Enter");
    await expect(full).toHaveAttribute("aria-pressed", "true");
    await full.press("Enter");
    await expect(full).toHaveAttribute("aria-pressed", "false");
    expect(await page.evaluate(() => document.fullscreenElement)).toBeNull();
  } finally {
    await member.cleanup();
  }
});

test("Play for a game that isn't there or is off Ruken says so, and leads on", async ({ page }) => {
  const member = await player(page),
    game = page.locator("[data-game-page]");
  try {
    await presetConsent(page);
    expect((await page.goto("/play/no-such-game"))!.status()).toBe(404);
    await waitForState(pageRoot(page), "ready");
    await waitForState(game, "missing");
    await page.getByRole("button", { name: words.gamePage.find, exact: true }).click();
    await expect(page).toHaveURL("/search");
    expect((await page.goto("/play/test-off"))!.status()).toBe(404);
    await waitForState(pageRoot(page), "ready");
    await waitForState(game, "gone");
    await expect(game).toContainText(words.gamePage.gone("Test Moon Run", false));
    await page.getByRole("button", { name: words.feed.back, exact: true }).click();
    await expect(page).toHaveURL("/feed");
    expect((await page.request.get("/play/test-soon")).status()).toBe(404);
  } finally {
    await member.cleanup();
  }
});

test("time in a game counts only while someone plays, and brings it to Keep playing", async ({ page }) => {
  const member = await player(page);
  try {
    await page.clock.install();
    await openApp(page, "/play/test-orbit-hop");
    const frame = await playing(page);
    await frame.contentFrame().locator("canvas").click();
    await expect(frame).toBeFocused();
    const beats: boolean[] = [];
    page.on("response", response => {
      if (new URL(response.url()).pathname === "/api/play/beat" && response.status() === 204)
        beats.push(response.request().postDataJSON().attentive);
    });
    // The server drops a beat that comes too soon by its own clock, so the page's clock goes on until one is taken.
    const beat = (look: () => void) =>
      lookAgain(async () => {
        await page.clock.runFor(BEAT_EVERY_MS);
        look();
      });
    // The first may still hold the moment before the game had the focus.
    await beat(() => expect(beats).toContain(true));
    await page.getByRole("button", { name: words.playCard.menu, exact: true }).click();
    await waitForState(screen(page), "paused");
    const paused = beats.length;
    await beat(() => expect(beats.length).toBeGreaterThan(paused));
    expect(beats.slice(paused)).not.toContain(true);
    // Ruken keeps both, so the time counts for the player and for the game's maker.
    expect(new Set(await member.beats())).toEqual(new Set([true, false]));
    await openApp(page, "/me");
    await expect(page.getByRole("link", { name: /Orbit Hop/ })).toHaveAttribute("href", "/play/test-orbit-hop");
  } finally {
    await member.cleanup();
  }
});
