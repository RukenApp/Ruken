import { expect, test, type Page } from "@playwright/test";
import { openApp } from "../../support/phone.ts";
import { player, playing } from "../../support/playing.ts";

interface Kit { stat(code: string, value: number): void; event(code: string): void }

/** Plays the seeded game that has a stat and an event, says these, and gives the one report the page sends as it is hidden. */
async function report(page: Page, said: { stats: number[]; events: number }, before?: () => Promise<void>) {
  await openApp(page, "/play/test-store-frog");
  const game = (await playing(page)).contentFrame().locator("body");
  await game.evaluate((_, { stats, events }) => {
    const { ruken } = window as unknown as { ruken: Kit };
    for (const value of stats) ruken.stat("best-time", value);
    for (let i = 0; i < events; i++) ruken.event("level-3-done");
    ruken.stat("never-listed", 1);
  }, said);
  const sent = page.waitForResponse(response => new URL(response.url()).pathname === "/api/play/report");
  await before?.();
  // The file that sends them may still be on its way, so the page is hidden until it has gone.
  const hide = setInterval(() => void page.evaluate(() => {
    Object.defineProperty(document, "hidden", { configurable: true, value: true });
    document.dispatchEvent(new Event("visibilitychange"));
  }).catch(() => {}), 200);
  try {
    const response = await sent;
    expect(response.status()).toBe(204);
    return response.request().postDataJSON();
  } finally { clearInterval(hide); }
}

test("a game's stats and events go in one report, and events only with the person's yes", async ({ page, baseURL }) => {
  const member = await player(page);
  const choose = (value: string) => page.context().addCookies([{ name: "rk_consent", value: "v2.9999-12-31." + value, url: baseURL! }]);
  try {
    await choose("00");
    expect(await report(page, { stats: [50, 40, 60], events: 2 })).toMatchObject({ kind: "signals", stats: { "best-time": [40, 60], "never-listed": [1, 1] }, events: {} });
    expect(await member.signals()).toEqual({ stats: [40], events: [] });
    await choose("01");
    expect(await report(page, { stats: [45], events: 3 })).toMatchObject({ stats: { "best-time": [45, 45] }, events: { "level-3-done": 3 } });
    expect(await member.signals()).toEqual({ stats: [40], events: [3] });
    // A no said during a play counts at once.
    expect(await report(page, { stats: [44], events: 4 }, () => choose("00"))).toMatchObject({ stats: { "best-time": [44, 44] }, events: {} });
    expect(await member.signals()).toEqual({ stats: [40], events: [3] });
  } finally { await member.cleanup(); }
});
