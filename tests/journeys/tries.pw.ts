import { expect, test, type Page } from "@playwright/test";
import { layoutProblems } from "../support/layout.ts";
import { openApp, pageRoot, presetConsent } from "../support/phone.ts";
import { player, playing, screen } from "../support/playing.ts";
import { completeGame, studio } from "../support/studio.ts";
import { waitForState } from "../support/wait.ts";
import { words as app } from "../../src/lib/words/en.ts";
import { words as gamePage } from "../../src/lib/words/gamepage/en.ts";
import { words as w } from "../../src/lib/words/tries/en.ts";

const DAY = 86_400_000;
const link = (page: Page, name: string) => page.getByRole("link", { name, exact: true });
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const bar = (page: Page) => page.locator("[data-try-bar]");

/** The bar has a row of its own: the game ends where it begins, and both are on the screen. */
async function barUnderGame(page: Page) {
  await expect(bar(page)).toHaveText(w.bar);
  await expect(bar(page)).toBeInViewport({ ratio: 1 });
  const [game, row] = [await screen(page).boundingBox(), await bar(page).boundingBox()];
  expect(Math.abs(game!.y + game!.height - row!.y)).toBeLessThan(1);
  expect(game!.height).toBeGreaterThan(row!.height * 4);
}

test("a maker tries a game before it is sent, on this screen or by its link, and makes a new link when the old one stops", async ({
  page,
  browser,
}, info) => {
  const fixture = await studio(page, info, "893"),
    { db } = fixture;
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async (text: string) => {
          document.body.dataset.copied = text;
        },
      },
    });
  });
  const other = await browser.newPage({ viewport: page.viewportSize(), baseURL: "http://localhost:4173" });
  const stranger = await player(other);
  try {
    const {
      base,
      pull: { gameId },
    } = await completeGame(page, fixture, false);
    await openApp(page, base + "/check");
    await link(page, w.phone).click();
    await expect(page).toHaveURL(base + "/try");
    await expect(page.getByRole("heading", { level: 1, name: w.title })).toBeVisible();
    // Nobody playtests a game that hasn't passed its first check, so the page doesn't promise it.
    await expect(page.getByText(w.you)).toBeVisible();
    const { token } = await db.tryLink.findUniqueOrThrow({ where: { gameId } });
    await expect(page.locator("#preview code")).toHaveText("localhost:4173/try/" + token);
    await button(page, w.copy).press("Enter");
    await expect(page.locator("body")).toHaveAttribute("data-copied", "http://localhost:4173/try/" + token);
    expect(await layoutProblems(page)).toEqual([]);

    await link(page, w.play).click();
    await playing(page);
    await barUnderGame(page);
    await button(page, app.playCard.menu).press("Enter");
    await button(page, app.playCard.back).click();
    await expect(page).toHaveURL(base + "/try");

    // Their phone opens the same test.
    await openApp(page, "/try/" + token);
    await playing(page);
    await expect(page).toHaveURL(base + "/play?from=try");

    // A draft has no page, so its link says nothing about it to anyone else.
    await presetConsent(other);
    expect((await other.goto("/try/" + token))?.status()).toBe(404);
    await expect(other.locator("body")).not.toContainText(fixture.slug);

    await db.tryLink.update({ where: { gameId }, data: { madeAt: new Date(Date.now() - 8 * DAY) } });
    await openApp(other, "/try/" + token);
    await expect(other.getByRole("heading", { name: w.stopped })).toBeVisible();
    await openApp(page, "/try/" + token);
    await expect(page).toHaveURL(base + "/try");
    await waitForState(page.locator("#preview"), "stopped");
    expect(await layoutProblems(page)).toEqual([]);
    await page.route("**/try?/new", route => route.abort(), { times: 1 });
    await button(page, w.make).click();
    await expect(page.getByText(w.failed)).toBeVisible();
    await button(page, w.make).click();
    await waitForState(page.locator("#preview"), "ready");
    const next = await db.tryLink.findUniqueOrThrow({ where: { gameId } });
    expect(next.token).not.toBe(token);
    await expect(page.locator("#preview code")).toHaveText("localhost:4173/try/" + next.token);
  } finally {
    await stranger.cleanup();
    await other.close();
    await fixture.finish();
  }
});

test("a playtester plays the newest files by the link, and anyone else can ask to", async ({ page, browser }, info) => {
  const fixture = await studio(page, info, "894"),
    { db, slug } = fixture;
  const other = await browser.newPage({ viewport: page.viewportSize(), baseURL: "http://localhost:4173" });
  const someone = await player(other);
  try {
    const {
      base,
      pull: { gameId },
    } = await completeGame(page, fixture);
    await db.game.update({ where: { id: gameId }, data: { playtestAsking: true } });
    await openApp(page, base);
    await page.getByRole("link", { name: w.title }).click();
    await expect(page.getByText(w.team)).toBeVisible();
    const { token } = await db.tryLink.findUniqueOrThrow({ where: { gameId } });

    await openApp(other, "/try/" + token);
    const card = other.getByRole("dialog", { name: w.only });
    await expect(card).toBeVisible();
    expect(await layoutProblems(other)).toEqual([]);
    await button(other, w.see).click();
    await expect(card).toBeHidden();
    await waitForState(other.locator("[data-playtest]"), "can-ask");

    await openApp(other, "/try/" + token);
    await other.route("**/api/playtest/*", route => route.abort(), { times: 1 });
    await card.getByRole("button", { name: w.asking }).click();
    await expect(card.getByRole("alert")).toBeVisible();
    await card.getByRole("button", { name: w.asking }).click();
    await waitForState(other.locator("[data-playtest]"), "asked");
    await expect(card).toBeHidden();
    // They read it once: neither taking the ask back nor a reload brings it up again.
    await button(other, gamePage.playtestNotes.stop).press("Enter");
    await other.getByRole("dialog").getByRole("button", { name: gamePage.playtestNotes.stop, exact: true }).click();
    await waitForState(other.locator("[data-playtest]"), "can-ask");
    await expect(other.getByRole("dialog")).toHaveCount(0);
    await other.reload();
    await waitForState(other.locator("[data-playtest]"), "can-ask");
    await expect(other).toHaveURL("/g/" + slug);
    await expect(card).toHaveCount(0);
    // A game that is out has no card, whatever the address says.
    await openApp(other, "/g/test-orbit-hop?try");
    await expect(other.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(card).toHaveCount(0);
    await openApp(other, "/g/" + slug);
    await button(other, gamePage.playtestNotes.ask).click();
    await waitForState(other.locator("[data-playtest]"), "asked");

    await db.playtester.updateMany({ where: { gameId }, data: { state: "in", decidedAt: new Date() } });
    const asked: string[] = [];
    other.on("request", request => {
      const { pathname } = new URL(request.url());
      if (pathname.startsWith("/api/") && pathname !== "/api/play/beat") asked.push(pathname);
    });
    await openApp(other, "/try/" + token);
    asked.length = 0;
    const game = (await playing(other)).contentFrame().locator("body");
    await barUnderGame(other);
    // What the game says they earned goes nowhere.
    await game.evaluate(() => (window as unknown as { ruken: { earn(code: string): void } }).ruken.earn("first"));
    await button(other, app.playCard.menu).press("Enter");
    await button(other, app.playCard.back).click();
    await expect(other).toHaveURL("/g/" + slug);
    expect(asked.filter(path => /play\/(?!beat)|kit|report/.test(path))).toEqual([]);
    expect(await db.playSession.findFirstOrThrow({ where: { gameId, userId: { not: fixture.id } } })).toMatchObject({
      basis: "playtest",
    });

    // Signed out, the link waits behind Sign in.
    await other.context().clearCookies({ name: "rk_session" });
    await presetConsent(other);
    await other.goto("/try/" + token);
    await expect(other).toHaveURL("/sign-in?next=" + encodeURIComponent("/try/" + token));
    await waitForState(pageRoot(other), "ready");
    await expect(other.getByText(gamePage.playtestNotes.ask)).toHaveCount(0);
  } finally {
    await db.playtester.deleteMany({ where: { game: { slug } } });
    await someone.cleanup();
    await other.close();
    await fixture.finish();
  }
});
