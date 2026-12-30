import { expect, test } from "@playwright/test";
import { words } from "../../src/lib/words/en.ts";
import { openApp } from "../support/phone.ts";
import { PAD, plugInPad, pressPad, walkTo } from "../support/pad.ts";
import { player, playing, screen } from "../support/playing.ts";
import { waitForState } from "../support/wait.ts";

test("a game loads in a cross-origin sandboxed iframe with draggable R tab, Play card, restart, and problem report", async ({
  page,
}) => {
  await plugInPad(page);
  await page.addInitScript(() => {
    if (parent === window) return;
    addEventListener("message", event => {
      // What the person owns is told whenever the game says it is ready, before or after what is waited on here.
      if (event.source !== parent || event.data?.ruken !== 1 || event.data.type === "ruken:owned") return;
      // Ruken answers the kit with the sound as it is. Only turning it off counts here.
      if (event.data.type === "ruken:mute" && !event.data.muted) return;
      // A reload may restore mute before or after restart, depending on when the kit announces itself.
      const target = event.data.type === "ruken:mute" ? document.body : document.documentElement;
      target.dataset.state = event.data.type;
    });
  });
  const hidden = await page.request.get("/play/test-night");
  expect(hidden.status()).toBe(404);
  expect(await hidden.text()).not.toContain("Test Night");
  const signedOut = await page.request.get("/play/test-orbit-hop", { maxRedirects: 0 });
  expect(signedOut.status()).toBe(303);
  expect(signedOut.headers().location).toContain("/sign-in?next=%2Fplay%2Ftest-orbit-hop");
  const member = await player(page);
  const w = words.playCard;
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const card = page.locator("[data-play-card]");
  try {
    await openApp(page, "/play/test-night");
    await waitForState(page.locator("[data-age-check]"), "start");
    await openApp(page, "/g/test-orbit-hop");
    await waitForState(page.locator("[data-game-page]"), "ready");
    await button(words.common.back).click();
    await waitForState(page.locator("[data-current=true] .clip"), "playing");
    await button(words.play.play).click();
    await expect(page).toHaveURL("/play/test-orbit-hop?by=feed");
    const frame = await playing(page);
    const game = frame.contentFrame().locator("html");
    await expect(frame).toHaveAttribute("sandbox", "allow-scripts allow-same-origin allow-pointer-lock");
    await expect(frame).toHaveAttribute("referrerpolicy", "strict-origin");
    await expect(frame).toHaveAttribute("allow", "gamepad; fullscreen; autoplay; clipboard-write; web-share");
    await expect(screen(page)).toHaveAttribute("data-moving", "no");
    const tab = button(w.menu);
    await expect(tab).toHaveAttribute("data-edge", "left");
    const box = (await tab.boundingBox())!;
    const { width, height } = page.viewportSize()!;
    await page.mouse.move(box.x + 20, box.y + 20);
    await page.mouse.down();
    await page.mouse.move(width - 24, height * 0.65, { steps: 6 });
    await expect(tab).toHaveAttribute("data-dragging", "yes");
    await page.mouse.up();
    await expect(tab).toHaveAttribute("data-edge", "right");
    await tab.click();
    await waitForState(screen(page), "paused");
    await expect(card).toHaveAttribute("data-side", "right");
    await expect(card).toContainText(w.paused);
    await waitForState(game, "ruken:pause");
    await button(w.sound).click();
    await waitForState(frame.contentFrame().locator("body"), "ruken:mute");
    await expect(button(w.sound)).toHaveAttribute("aria-pressed", "false");
    await button(w.keep).click();
    await waitForState(game, "ruken:resume");
    await expect(tab).toHaveAttribute("data-edge", "right");
    await pressPad(page, PAD.menu);
    await waitForState(card, "open");
    await pressPad(page, PAD.menu);
    await waitForState(screen(page), "playing");
    await tab.click();
    const first = await frame.elementHandle();
    await button(w.restart).click();
    await waitForState(card, "restart");
    await button(w.restart).click();
    await playing(page);
    await waitForState(game, "ruken:restart");
    expect(await first!.evaluate(el => el.isConnected)).toBe(false);
    await tab.click();
    await button(w.problem).click();
    await button(w.broken[2]).click();
    await page.getByRole("textbox").fill("Test note");
    await button(words.report.send).click();
    await waitForState(card, "problemsent");
    expect(await member.reports()).toEqual([{ reason: "broken", note: w.broken[2] + "\nTest note" }]);
    await button(w.keep).click();
    await tab.click();
    await button(w.problem).click();
    await button(w.unsafe).click();
    await waitForState(card, "problem.unsafe");
    await button(words.report.reasons[3]).click();
    await button(words.report.send).click();
    await waitForState(card, "problemsent.unsafe");
    expect(await member.reports()).toEqual([{ reason: "scam", note: words.report.reasons[3] }]);
    await button(w.back).click();
    await expect(page).toHaveURL("/g/test-orbit-hop");
    await waitForState(page.locator("[data-game-page]"), "ready");
  } finally {
    await member.cleanup();
  }
});

test("someone with a gamepad pauses a game and types what is wrong with it", async ({ page }) => {
  await plugInPad(page);
  const member = await player(page),
    field = page.getByRole("textbox"),
    keys = page.getByRole("group", { name: "Keyboard" });
  try {
    await openApp(page, "/play/test-orbit-hop");
    await playing(page);
    await pressPad(page, PAD.menu);
    await waitForState(page.locator("[data-play-card]"), "open");
    const problem = page.getByRole("button", { name: words.playCard.problem, exact: true });
    await walkTo(page, problem);
    await pressPad(page, PAD.a);
    await walkTo(page, field);
    await pressPad(page, PAD.a);
    await expect(keys.getByRole("button", { name: "e", exact: true })).toBeFocused();
    await pressPad(page, PAD.a);
    await expect(field).toHaveValue("e");
    // Menu puts the keyboard away and leaves the game paused.
    await pressPad(page, PAD.menu);
    await expect(keys).toHaveCount(0);
    await waitForState(screen(page), "paused");
  } finally {
    await member.cleanup();
  }
});
