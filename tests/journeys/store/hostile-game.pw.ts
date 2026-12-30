import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { words } from "../../../src/lib/words/en.ts";
import { GAMES_PORT } from "../../support/games-gate.ts";
import { openApp } from "../../support/phone.ts";
import { player, playing, screen } from "../../support/playing.ts";
import { stopClock, waitForState } from "../../support/wait.ts";

test("a game without the kit that fills the screen again and again gets no press onto the buy card", async ({
  page,
  browserName,
}) => {
  const who = await player(page),
    kit = `<script>${readFileSync("static/kit.js", "utf8")}</script>`;
  const card = page.getByRole("dialog", { name: "Buy Frog Island" }),
    pay = page.getByRole("button", { name: "Apple Pay", exact: true });
  try {
    await page.route("http://localhost:" + GAMES_PORT + "/g-*/**", async route => {
      if (route.request().method() !== "GET") return route.continue();
      const response = await route.fetch(),
        html = await response.text();
      expect(html).toContain(kit);
      await route.fulfill({ response, body: html.replace(kit, "") });
    });
    await page.clock.install();
    await openApp(page, "/play/test-store-frog");
    const game = (await playing(page)).contentFrame().locator("body");
    // As in Safari on an iPhone, no page can take the whole screen in a WebKit that stands in for a phone.
    test.skip(
      browserName === "webkit" && !(await game.evaluate(body => "requestFullscreen" in body)),
      "This WebKit has no full screen",
    );
    expect(await game.evaluate(() => "ruken" in window)).toBe(false);
    await page.evaluate(() =>
      document.addEventListener("fullscreenchange", () => {
        const { dataset } = document.body;
        if (!document.fullscreenElement) dataset.left = String(Number(dataset.left ?? 0) + 1);
      }),
    );
    await game.evaluate(() => parent.postMessage({ ruken: 1, type: "ruken:buy", code: "frog-island" }, "*"));
    await expect(screen(page)).toHaveAttribute("data-buying", "open");
    await pay.scrollIntoViewIfNeeded();
    const box = (await pay.boundingBox())!;
    const fill = () =>
      game.evaluate(body => {
        void body.requestFullscreen().catch(() => {});
      });
    const nothingStarted = async (times: number) => {
      await expect(page.locator("body")).toHaveAttribute("data-left", String(times));
      await expect(screen(page)).toHaveAttribute("data-buying", "resting");
      await pay.click();
      await expect(card.locator('.body [data-state="choosing"]')).toBeAttached();
    };
    // The second in which a press does nothing lasts until this test lets it pass. It starts again each time the game takes the screen.
    await stopClock(page);
    await fill();
    await nothingStarted(1);
    for (let times = 2; times <= 5; times++) {
      await page.clock.runFor(900);
      await fill();
      // This press comes while the screen changes hands.
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
      await nothingStarted(times);
    }
    expect(await who.bought()).toEqual([]);
    // Once it stops, the card can be used, and closing it goes back to the game.
    await page.clock.runFor(1000);
    await expect(screen(page)).toHaveAttribute("data-buying", "open");
    await card.getByRole("button", { name: "Close", exact: true }).click();
    await waitForState(screen(page), "playing");
    await expect(page.getByRole("button", { name: words.playCard.menu, exact: true })).toBeVisible();
    expect(await who.bought()).toEqual([]);
  } finally {
    await who.cleanup();
  }
});
