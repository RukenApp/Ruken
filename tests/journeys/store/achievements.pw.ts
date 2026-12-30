import { expect, test, type Page } from "@playwright/test";
import { RETIRED } from "../../../scripts/seed-store.ts";
import { words } from "../../../src/lib/words/en.ts";
import { words as gameWords } from "../../../src/lib/words/gamepage/en.ts";
import { GAMES_PORT } from "../../support/games-gate.ts";
import { openApp } from "../../support/phone.ts";
import { player, playing, screen } from "../../support/playing.ts";
import { completeGame, studio } from "../../support/studio.ts";
import { waitForState } from "../../support/wait.ts";

const isReport = (address: string) => new URL(address).pathname === "/api/play/report";
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

/** Makes the sample game say these codes as it opens, with this branch's kit. `opens` runs just before it does. */
async function saying(page: Page, codes: string[], opens = () => {}) {
  await page.route("https://ruken.io/kit.js", route =>
    route.fulfill({ path: "static/kit.js", contentType: "text/javascript" }),
  );
  await page.route("http://localhost:" + GAMES_PORT + "/g-*/**", async route => {
    if (route.request().method() !== "GET") return route.continue();
    const response = await route.fetch(),
      html = await response.text(),
      line = "window.ruken?.onrestart(restart);";
    expect(html).toContain(line);
    opens();
    await route.fulfill({
      response,
      body: html.replace(line, () => line + codes.map(code => `window.ruken?.earn("${code}");`).join("")),
    });
  });
}

test("a game reports an achievement and the note shows once", async ({ page }) => {
  const member = await player(page);
  const said: string[] = [];
  page.on("request", request => {
    if (isReport(request.url())) said.push(request.postDataJSON().code);
  });
  try {
    // The connection is lost as the game opens and back when the page tries again, so neither the report nor the note's own
    // file can come before then. The page keeps the report and sends it again.
    let tries = 0,
      offline = false;
    await page.route("**/_app/immutable/**", route => (offline ? route.abort() : route.continue()));
    await page.route("**/api/play/report", route => {
      if (!tries++) return route.abort();
      offline = false;
      return route.continue();
    });
    // The sample says one twice, and one its maker never listed.
    await saying(page, ["first", "first", "never-listed"], () => {
      offline = !tries;
    });
    await openApp(page, "/play/test-orbit-hop");
    const frame = await playing(page),
      note = page.locator("[data-play-note]");
    await frame.contentFrame().locator("canvas").click();
    await expect(note).toContainText("First light");
    // Other journeys play this game too, so it may have its 50 players.
    await expect(note).toHaveAttribute("data-state", /^(new|few|achievement)$/);
    expect(
      await note.evaluate(el => {
        const { x, y, width, height } = el.getBoundingClientRect();
        return [document.activeElement?.tagName, document.elementFromPoint(x + width / 2, y + height / 2)?.tagName];
      }),
    ).toEqual(["IFRAME", "IFRAME"]);
    await waitForState(note, "hidden");
    expect(said).toEqual(["first", "first", "never-listed"]);

    // The next play says it again, and nothing shows.
    const answer = (code: string) =>
      page.waitForResponse(response => isReport(response.url()) && response.request().postDataJSON().code === code);
    const again = answer("first"),
      last = answer("never-listed");
    await openApp(page, "/play/test-orbit-hop");
    await playing(page);
    expect((await again).status()).toBe(204);
    await last;
    // The note's own file comes with the first note, so a play without one has nothing there.
    await expect(note).toHaveCount(0);
    await openApp(page, "/g/test-orbit-hop/achievements");
    await expect(page.locator(".award").filter({ hasText: "First light" })).toContainText(words.gamePage.earned);
  } finally {
    await member.cleanup();
  }
});

test("an achievement a lost connection held back is sent after the game is closed", async ({ page }) => {
  const member = await player(page);
  try {
    let online = false;
    await page.route("**/api/play/report", route => (online ? route.continue() : route.abort()));
    await saying(page, ["first"]);
    const lost = page.waitForEvent("requestfailed", request => isReport(request.url()));
    await openApp(page, "/play/test-orbit-hop");
    await playing(page);
    await lost;
    await button(page, words.playCard.menu).click();
    await waitForState(screen(page), "paused");
    await button(page, words.playCard.back).click();
    await expect(page).toHaveURL("/g/test-orbit-hop");
    await waitForState(page.locator("[data-game-page]"), "ready");
    await expect(screen(page)).toHaveCount(0);
    const sent = page.waitForResponse(response => isReport(response.url()));
    online = true;
    await page.evaluate(() => window.dispatchEvent(new Event("online")));
    expect((await sent).status()).toBe(200);
    await openApp(page, "/g/test-orbit-hop/achievements");
    await expect(page.locator(".award").filter({ hasText: "First light" })).toContainText(words.gamePage.earned);
  } finally {
    await member.cleanup();
  }
});

test("a maker who tries their own game sees the note, and nothing is kept", async ({ page }, info) => {
  const fixture = await studio(page, info, "747"),
    { db } = fixture;
  try {
    const { base, pull } = await completeGame(page, fixture, false);
    const { id: achievementId } = await db.gameAchievement.create({
      data: { gameId: pull.gameId, code: "first", title: "First fern", description: "Cross the pond.", position: 1 },
    });
    await saying(page, ["first"]);
    await openApp(page, base + "/play");
    await playing(page);
    await expect(page.locator("[data-play-note]")).toContainText("First fern");
    expect(await db.playerAchievement.count({ where: { achievementId } })).toBe(0);
  } finally {
    await fixture.finish();
  }
});

test("a retired achievement stays with those who earned it", async ({ page }) => {
  const list = "/g/test-store-frog/achievements",
    old = page.locator(".award").filter({ hasText: RETIRED.title });
  const member = await player(page);
  try {
    await openApp(page, list);
    await waitForState(page.locator("[data-game-page]"), "ready");
    await expect(old).toHaveCount(0);
    await member.earns(RETIRED.id);
    await openApp(page, list);
    await expect(old).toContainText(gameWords.retired);
    await expect(old).toContainText(words.gamePage.earned);
  } finally {
    await member.cleanup();
  }
});
