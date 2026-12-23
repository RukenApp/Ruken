import { expect, test } from "@playwright/test";
import { RETIRED } from "../../../scripts/seed-store.ts";
import { words } from "../../../src/lib/words/en.ts";
import { words as gameWords } from "../../../src/lib/words/gamepage/en.ts";
import { GAMES_PORT } from "../../support/games-gate.ts";
import { openApp } from "../../support/phone.ts";
import { player, playing } from "../../support/playing.ts";
import { waitForState } from "../../support/wait.ts";

test("a game reports an achievement and the note shows once", async ({ page }) => {
  const member = await player(page);
  const said: string[] = [];
  const isReport = (address: string) => new URL(address).pathname === "/api/play/report";
  page.on("request", request => { if (isReport(request.url())) said.push(request.postDataJSON().code); });
  try {
    // The sample says one twice, and one its maker never listed.
    await page.route("http://localhost:" + GAMES_PORT + "/g-*/**", async route => {
      if (route.request().method() !== "GET") return route.continue();
      const response = await route.fetch(), html = await response.text(), line = "window.ruken?.onrestart(restart);";
      expect(html).toContain(line);
      await route.fulfill({ response, body: html.replace(line, () => line + ["first", "first", "never-listed"]
        .map(code => `window.ruken?.earn("${code}");`).join("")) });
    });
    // The connection is lost just then. The page keeps it and sends it again.
    await page.route("**/api/play/report", route => route.abort(), { times: 1 });
    await openApp(page, "/play/test-orbit-hop");
    const frame = await playing(page), note = page.locator("[data-play-note]");
    await frame.contentFrame().locator("canvas").click();
    await expect(note).toContainText("First light");
    // Other journeys play this game too, so it may have its 50 players.
    await expect(note).toHaveAttribute("data-state", /^(new|achievement)$/);
    expect(await note.evaluate(el => {
      const { x, y, width, height } = el.getBoundingClientRect();
      return [document.activeElement?.tagName, document.elementFromPoint(x + width / 2, y + height / 2)?.tagName];
    })).toEqual(["IFRAME", "IFRAME"]);
    await waitForState(note, "hidden");
    expect(said).toEqual(["first", "first", "never-listed"]);

    // The next play says it again, and nothing shows.
    const again = page.waitForResponse(response => isReport(response.url()));
    await openApp(page, "/play/test-orbit-hop");
    await playing(page);
    expect((await again).status()).toBe(204);
    await waitForState(note, "hidden");
    await openApp(page, "/g/test-orbit-hop/achievements");
    await expect(page.locator(".award").filter({ hasText: "First light" })).toContainText(words.gamePage.earned);
  } finally { await member.cleanup(); }
});

test("a retired achievement stays with those who earned it", async ({ page }) => {
  const list = "/g/test-store-frog/achievements", old = page.locator(".award").filter({ hasText: RETIRED.title });
  const member = await player(page);
  try {
    await openApp(page, list);
    await waitForState(page.locator("[data-game-page]"), "ready");
    await expect(old).toHaveCount(0);
    await member.earns(RETIRED.id);
    await openApp(page, list);
    await expect(old).toContainText(gameWords.retired);
    await expect(old).toContainText(words.gamePage.earned);
  } finally { await member.cleanup(); }
});
