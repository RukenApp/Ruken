// How many are playing now, from the maker's switch to the feed. It writes its own plays, as nobody else plays this game.
import { expect, test, type Browser, type Page, type TestInfo } from "@playwright/test";
import { openApp } from "../../support/phone.ts";
import { completeGame, studio } from "../../support/studio.ts";
import { lookAgain, waitForState } from "../../support/wait.ts";

const card = (page: Page) => page.locator("[data-pulse]");
const mark = (page: Page) => page.locator(".info [data-pulse]");

/** The feed plays this game's clip. */
async function onClip(page: Page, slug: string) {
  const current = page.locator("[data-current=true]");
  await expect(current).toHaveAttribute("data-slug", slug);
  await waitForState(current.locator(".clip"), "playing");
}

/** The feed is on this game's clip, and says nothing of how many play it. */
async function noMark(page: Page, slug: string) {
  await onClip(page, slug);
  await expect(page.locator(".info h1")).toHaveText(slug);
  await expect(mark(page)).toHaveCount(0);
}

/** Opens the game's own address and goes Back, which is the feed with this game's clip on top. */
async function fromGame(page: Page, slug: string) {
  await openApp(page, "/g/" + slug);
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await onClip(page, slug);
}

/**
 * A maker's game that is out, with this many people who have it open, and a visitor who isn't signed in.
 *
 * All journeys share one feed, and a game that comes or goes there changes the list another one is reading. So no list ever has this game.
 * While its maker works it is an 18+ game, which no list shows. While the visitor looks its maker is leaving Ruken, whose games no list
 * shows either, though the game's own address still opens.
 */
async function played(page: Page, browser: Browser, info: TestInfo, area: string, people: number) {
  const fixture = await studio(page, info, area),
    { db, id, slug } = fixture,
    { baseURL, viewport, isMobile, hasTouch } = info.project.use;
  const visitor = await browser.newPage({ baseURL, viewport, isMobile, hasTouch });
  const finish = async () => {
    await visitor.close();
    await fixture.finish();
  };
  try {
    const {
      base,
      pull: { id: pullId, gameId },
    } = await completeGame(page, fixture, false);
    await db.game.update({
      where: { slug },
      data: {
        state: "live",
        livePullId: pullId,
        releasedAt: new Date(0),
        ageRating: "age_18",
        contentMarks: ["gore"],
        changedAt: null,
      },
    });
    // Plays are never deleted, so the same people play in every run.
    const players = Array.from({ length: people }, (_, n) => "pulse-player-" + n);
    await db.user.createMany({
      data: players.map(id => ({ id, name: "Player", email: id + "@test.ruken.invalid" })),
      skipDuplicates: true,
    });
    const startedAt = new Date(Date.now() - 600_000);
    const sessions = players.map(userId => ({
      userId,
      id: crypto.randomUUID().replaceAll("-", "").slice(0, 22),
      gameId,
      pullId,
    }));
    await db.playPass.createMany({
      data: sessions.map(one => ({ ...one, madeAt: startedAt, expiresAt: new Date(Date.now() + 3_600_000) })),
    });
    await db.playSession.createMany({
      data: sessions.map(one => ({
        ...one,
        passId: one.id,
        basis: "free_game" as const,
        tokenHash: "a".repeat(64),
        startedAt,
      })),
    });
    /** Each of them was there a minute before the last five-minute mark. The server has counted for that mark already, so it is told to count again. */
    async function counted() {
      const now = Date.now(),
        receivedAt = new Date(now - (now % 300_000) - 60_000);
      await db.playBeat.createMany({
        data: sessions.map(({ id }) => ({ sessionId: id, receivedAt, attentive: true })),
      });
      const told = await page.request.delete("/api/test-sink/playing-now", { headers: { origin: baseURL! } });
      expect(told.status(), await told.text()).toBe(204);
    }
    return {
      base,
      slug,
      visitor,
      counted,
      finish,
      /** Looks once they are counted. A mark can pass between the count and the page, so before each new look they are counted for the new one. */
      async seen(look: () => Promise<void>) {
        // The first count is outside, so what is wrong with it shows at once.
        await counted();
        let again = false;
        await lookAgain(async () => {
          if (again) await counted();
          again = true;
          await look();
        });
      },
      forVisitor: () =>
        db.$transaction([
          db.user.update({ where: { id }, data: { status: "pending_deletion" } }),
          db.game.update({ where: { slug }, data: { ageRating: "age_3", contentMarks: [] } }),
        ]),
      async forMaker() {
        await db.game.update({ where: { slug }, data: { ageRating: "age_18", contentMarks: ["gore"] } });
        // A list reads the games first and their makers next. One that has read the old age is done when this page is.
        await openApp(visitor, "/feed");
        await db.user.update({ where: { id }, data: { status: "active" } });
      },
    };
  } catch (error) {
    await finish();
    throw error;
  }
}

test("a maker turns Playing now on and the feed shows how many", async ({ page, browser }, info) => {
  const game = await played(page, browser, info, "748", 12),
    { base, slug, visitor } = game;
  try {
    await openApp(page, base);
    await expect(card(page)).toContainText("Off. Turn it on to show how many are playing beside the name.");
    await card(page).getByRole("switch").click();
    await waitForState(card(page).locator(".rk-switch"), "on");
    await game.seen(async () => {
      await openApp(page, base);
      await expect(card(page)).toContainText("On. 10 playing now.");
    });
    await game.forVisitor();
    await game.seen(async () => {
      // The first page after a count starts it and doesn't wait for it, so the number is on the next one.
      await openApp(visitor, "/feed");
      await fromGame(visitor, slug);
      // The number is there from the start or not at all, so there is nothing to wait for.
      expect(await mark(visitor).allTextContents()).toEqual(["10 playing"]);
    });
    await expect(visitor.getByRole("img", { name: "About 10 people playing now", exact: true })).toBeVisible();
    // Back brings the same clip, and no number that may be old.
    await visitor.getByRole("button", { name: "Search", exact: true }).click();
    await expect(visitor.getByRole("searchbox")).toBeVisible();
    await visitor.goBack();
    await expect(visitor).toHaveURL("/g/" + slug);
    await noMark(visitor, slug);
    await game.forMaker();
    await openApp(page, base);
    await card(page).getByRole("switch").click();
    await waitForState(card(page).locator(".rk-switch"), "off");
    await game.forVisitor();
    await fromGame(visitor, slug);
    await noMark(visitor, slug);
  } finally {
    await game.finish();
  }
});

test("with fewer than 10 the feed shows nothing and the maker reads Fewer than 10", async ({ page, browser }, info) => {
  const game = await played(page, browser, info, "749", 9),
    { base, slug, visitor } = game;
  try {
    await openApp(page, base);
    await card(page).getByRole("switch").click();
    await waitForState(card(page).locator(".rk-switch"), "on");
    await game.counted();
    await openApp(page, base);
    await expect(card(page)).toHaveAttribute("data-pulse", "few");
    await expect(card(page)).toContainText("On. Fewer than 10 playing now, so the mark hides.");
    await game.forVisitor();
    await fromGame(visitor, slug);
    await noMark(visitor, slug);
  } finally {
    await game.finish();
  }
});
