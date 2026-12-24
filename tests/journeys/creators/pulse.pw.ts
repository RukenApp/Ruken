// How many are playing now, from the maker's switch to the feed. It writes its own plays, as nobody else plays this game.
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { clip } from "../../support/feed-actions.ts";
import { openApp } from "../../support/phone.ts";
import { completeGame, studio } from "../../support/studio.ts";
import { waitForState } from "../../support/wait.ts";

const card = (page: Page) => page.locator("[data-pulse]");
const mark = (page: Page) => page.locator(".info [data-pulse]");

/** The feed is on this game's clip, and says nothing of how many play it. */
async function noMark(page: Page, slug: string) {
  await expect(page.locator(".info h1")).toHaveText(slug);
  await expect(mark(page)).toHaveCount(0);
}

/** A maker's game that is out, with this many people who have it open. */
async function played(page: Page, info: TestInfo, area: string, people: number) {
  const fixture = await studio(page, info, area), { db, slug } = fixture;
  try {
    const { base, pull: { id: pullId, gameId } } = await completeGame(page, fixture);
    await db.game.update({ where: { slug }, data: { releasedAt: new Date(0) } });
    // Plays are never deleted, so the same people play in every run.
    const players = Array.from({ length: people }, (_, n) => "pulse-player-" + n);
    await db.user.createMany({ data: players.map(id => ({ id, name: "Player", email: id + "@test.ruken.invalid" })), skipDuplicates: true });
    const startedAt = new Date(Date.now() - 600_000);
    const sessions = players.map(userId => ({ userId, id: crypto.randomUUID().replaceAll("-", "").slice(0, 22), gameId, pullId }));
    await db.playPass.createMany({ data: sessions.map(one => ({ ...one, madeAt: startedAt, expiresAt: new Date(Date.now() + 3_600_000) })) });
    await db.playSession.createMany({ data: sessions.map(one => ({ ...one, passId: one.id, basis: "free_game" as const, tokenHash: "a".repeat(64), startedAt })) });
    return { ...fixture, base,
      /** Each of them was there a minute before the last five-minute mark. The server has counted for that mark already, so it is told to count again. */
      async counted() {
        const now = Date.now(), receivedAt = new Date(now - now % 300_000 - 60_000);
        await db.playBeat.createMany({ data: sessions.map(({ id }) => ({ sessionId: id, receivedAt, attentive: true })) });
        expect((await page.request.delete("/api/test-sink/playing-now")).status()).toBe(204);
      } };
  } catch (error) {
    await fixture.finish();
    throw error;
  }
}

test("a maker turns Playing now on and the feed shows how many", async ({ page }, info) => {
  const game = await played(page, info, "748", 12), { base, slug } = game;
  try {
    await openApp(page, base);
    await expect(card(page)).toContainText("Off. Turn it on to show how many are playing beside the name.");
    await card(page).getByRole("switch").click();
    await waitForState(card(page).locator(".rk-switch"), "on");
    // A mark can pass between the count and the page. Then they are counted for the new one.
    await expect(async () => {
      await game.counted();
      await openApp(page, base);
      await expect(card(page)).toContainText("On. 10 playing now.");
      await clip(page, slug);
      // The number is there from the start or not at all, so there is nothing to wait for.
      expect(await mark(page).allTextContents()).toEqual(["10 playing"]);
    }).toPass();
    await expect(page.getByRole("img", { name: "About 10 people playing now", exact: true })).toBeVisible();
    // Back brings the same clip, and no number that may be old.
    await page.locator(".info h1 button").click();
    await expect(page).toHaveURL("/g/" + slug);
    await page.goBack();
    await expect(page.locator("[data-current=true]")).toHaveAttribute("data-slug", slug);
    await noMark(page, slug);
    await openApp(page, base);
    await card(page).getByRole("switch").click();
    await waitForState(card(page).locator(".rk-switch"), "off");
    await clip(page, slug);
    await noMark(page, slug);
  } finally { await game.finish(); }
});

test("with fewer than 10 the feed shows nothing and the maker reads Fewer than 10", async ({ page }, info) => {
  const game = await played(page, info, "749", 9), { base, slug } = game;
  try {
    await openApp(page, base);
    await card(page).getByRole("switch").click();
    await waitForState(card(page).locator(".rk-switch"), "on");
    await game.counted();
    await openApp(page, base);
    await expect(card(page)).toHaveAttribute("data-pulse", "few");
    await expect(card(page)).toContainText("On. Fewer than 10 playing now, so the mark hides.");
    await clip(page, slug);
    await noMark(page, slug);
  } finally { await game.finish(); }
});
