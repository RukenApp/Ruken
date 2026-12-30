import { expect, test, type Page } from "@playwright/test";
import { consentValue } from "../../../src/features/shell/consent.ts";
import { words } from "../../../src/lib/words/en.ts";
import { openApp } from "../../support/phone.ts";
import { player, playing } from "../../support/playing.ts";
import { catchPostHog } from "../../support/stand-ins.ts";

interface Kit {
  stat(code: string, value: number): void;
  event(code: string): void;
}

/** Saves an answer to "Shows what people like" as Ruken does now, so a yes is one to events also once `COVERED_SINCE` is set. */
const choose = (page: Page, url: string, analytics: boolean) =>
  page
    .context()
    .addCookies([{ name: "rk_consent", value: consentValue({ errors: false, analytics }, new Date()), url }]);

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
  const hide = setInterval(
    () =>
      void page
        .evaluate(() => {
          Object.defineProperty(document, "hidden", { configurable: true, value: true });
          document.dispatchEvent(new Event("visibilitychange"));
        })
        .catch(() => {}),
    200,
  );
  try {
    const response = await sent;
    expect(response.status()).toBe(204);
    return response.request().postDataJSON();
  } finally {
    clearInterval(hide);
  }
}

test("a game's stats and events go in one report, and events only with the person's yes", async ({ page, baseURL }) => {
  const member = await player(page);
  try {
    await choose(page, baseURL!, false);
    expect(await report(page, { stats: [50, 40, 60], events: 2 })).toMatchObject({
      kind: "signals",
      stats: { "best-time": [40, 60], "never-listed": [1, 1] },
      events: {},
    });
    expect(await member.signals()).toEqual({ stats: [40], events: [] });
    await choose(page, baseURL!, true);
    expect(await report(page, { stats: [45], events: 3 })).toMatchObject({
      stats: { "best-time": [45, 45] },
      events: { "level-3-done": 3 },
    });
    expect(await member.signals()).toEqual({ stats: [40], events: [3] });
    // A no said during a play counts at once.
    expect(await report(page, { stats: [44], events: 4 }, () => choose(page, baseURL!, false))).toMatchObject({
      stats: { "best-time": [44, 44] },
      events: {},
    });
    expect(await member.signals()).toEqual({ stats: [40], events: [3] });
  } finally {
    await member.cleanup();
  }
});

test("turning Shows what people like off deletes the events games told us, on Cookies, in Settings and on the cookie card", async ({
  page,
  baseURL,
}) => {
  const member = await player(page);
  await catchPostHog(page.context());
  const yes = () => choose(page, baseURL!, true);
  const likes = page.getByRole("switch", { name: words.cookies.likes.title });
  const choice = async () => (await page.context().cookies()).find(({ name }) => name === "rk_consent")?.value;
  try {
    await yes();
    await report(page, { stats: [40], events: 2 });
    expect(await member.signals()).toEqual({ stats: [40], events: [2] });

    // The no counts at once, also when the deleting fails, and the page says that it did.
    await openApp(page, "/cookies");
    await page.route("**/api/me/events", route => route.fulfill({ status: 503 }), { times: 1 });
    await likes.click();
    const failed = page.getByText(words.cookies.notDeleted);
    await expect(failed).toBeVisible();
    await expect(likes).not.toBeChecked();
    expect(await choice()).toMatch(/\.00$/);
    expect(await member.signals()).toEqual({ stats: [40], events: [2] });
    await page.getByRole("button", { name: words.common.tryAgain }).press("Enter");
    await expect(likes).toBeFocused();
    await expect(failed).toBeHidden();
    expect(await member.signals()).toEqual({ stats: [40], events: [] });

    await yes();
    await member.event();
    await openApp(page, "/settings/cookies");
    await page.route("**/api/me/events", route => route.fulfill({ status: 503 }), { times: 1 });
    await likes.click();
    const save = page.getByRole("button", { name: words.cookies.save, exact: true });
    await save.click();
    await expect(failed).toBeVisible();
    await save.click();
    await expect(page).toHaveURL(/\/settings$/);
    expect(await choice()).toMatch(/\.00$/);
    expect(await member.signals()).toEqual({ stats: [40], events: [] });

    // Off already, Save deletes what another browser's yes left. Signed out meanwhile, it asks them to sign in.
    await member.event();
    await openApp(page, "/settings/cookies");
    await page.route("**/api/me/events", route => route.fulfill({ status: 401 }), { times: 1 });
    // By key: Safari on a Mac gives a clicked button no focus, so there is none to keep.
    await save.press("Enter");
    await expect(page.getByText(words.cookies.signInToDelete)).toBeVisible();
    await expect(page.getByRole("button", { name: words.common.signIn, exact: true })).toBeFocused();
    expect(await member.signals()).toEqual({ stats: [40], events: [1] });
    // Another choice can be saved again.
    await likes.click();
    await expect(save).toBeVisible();
    await expect(page.getByText(words.cookies.signInToDelete)).toHaveCount(0);
    // They left it there, and the next visit finishes it.
    const finished = () =>
      page.waitForResponse(
        response => new URL(response.url()).pathname === "/api/me/events" && response.status() === 204,
      );
    let done = finished();
    await openApp(page, "/feed");
    await done;
    expect(await member.signals()).toEqual({ stats: [40], events: [] });

    // A no on the card of a new browser deletes them too.
    await member.event();
    await openApp(page, "/feed", "unset");
    done = finished();
    await page.locator(".notice").getByRole("button", { name: words.cookies.save, exact: true }).click();
    await done;
    expect(await member.signals()).toEqual({ stats: [40], events: [] });
    await expect.poll(() => page.evaluate(() => Object.keys(localStorage))).toEqual([]);
  } finally {
    await member.cleanup();
  }
});
