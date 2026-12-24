import { expect, test, type Page } from "@playwright/test";
import { words } from "../../../src/lib/words/en.ts";
import { checkPage } from "../inbox/check-page.ts";
import { PAD, plugInPad, pressPad, walkTo } from "../../support/pad.ts";
import { openApp, tabKey } from "../../support/phone.ts";
import { player, playing, screen } from "../../support/playing.ts";
import { waitForState } from "../../support/wait.ts";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const card = (page: Page) => page.getByRole("dialog", { name: "Buy Frog Island" });
const extras = (page: Page) => page.locator("[data-extras]"), note = (page: Page) => page.locator("[data-play-note]");
const buyFrog = (page: Page) => extras(page).getByRole("article", { name: "Frog Island", exact: true }).getByRole("button");
const STORE = "**/api/games/test-store-frog/extras";
const mine = async (who: Awaited<ReturnType<typeof player>>) => (await who.bought()).map(({ extra: { code }, priceCents }) => [code, priceCents]);

interface Kit { buy(code: string): void; onowned(call: (codes: string[]) => void): void; onbuycard(call: (open: boolean) => void): void }

/** Plays the seeded game with a store. Its page then says what it owns, and all it is told besides that and its sound. */
async function play(page: Page) {
  await page.addInitScript(() => {
    // A test that plays twice adds this twice.
    if (parent === window || "heard" in window) return;
    Object.assign(window, { heard: true });
    addEventListener("message", ({ source, data }) => {
      if (source !== parent || data?.ruken !== 1 || ["ruken:mute", "ruken:owned"].includes(data.type)) return;
      const { dataset } = document.body;
      dataset.told = [dataset.told, data.type + (data.type === "ruken:buy-card" ? ":" + data.open : "")].filter(Boolean).join(" ");
    });
  });
  await openApp(page, "/play/test-store-frog");
  const game = (await playing(page)).contentFrame().locator("body");
  await game.evaluate(body => (window as unknown as { ruken: Kit }).ruken.onowned(codes => { body.dataset.owned = codes.join(" "); }));
  await expect(game).toHaveAttribute("data-owned", "");
  return { game, ask: (code: string) => game.evaluate((_, code) => (window as unknown as { ruken: Kit }).ruken.buy(code), code) };
}
async function openExtras(page: Page) {
  await button(page, words.playCard.menu).click();
  await button(page, "Extras").click();
  await expect(extras(page)).toHaveAttribute("data-extras", "ready");
}

test("an extra bought while playing unlocks in the game", async ({ page }) => {
  const who = await player(page);
  try {
    const { game } = await play(page);
    await openExtras(page);
    await checkPage(page);
    await expect(button(page, "The whole store")).toBeVisible();
    await buyFrog(page).click();
    await checkPage(page);
    await button(page, "Add a card").click();
    await card(page).getByRole("radio", { name: "A card that works" }).click();
    await button(page, "Pay $2.99").click();
    await playing(page);
    await expect(game).toHaveAttribute("data-owned", "frog-island");
    await expect(note(page)).toContainText("Frog Island is yours");
    // It went on where it was, with the keys in its hands, and never heard that someone looked at a card.
    await expect(game).toHaveAttribute("data-told", "ruken:pause ruken:resume");
    await expect(screen(page).locator("iframe")).toBeFocused();
    expect(await mine(who)).toEqual([["frog-island", 299]]);
    await openExtras(page);
    await expect(extras(page).locator('[data-extra="owned"]')).toContainText("Frog Island");
    // The next play is told as it opens.
    await openApp(page, "/play/test-store-frog");
    const next = (await playing(page)).contentFrame().locator("body");
    expect(await next.evaluate(() => new Promise(resolve => (window as unknown as { ruken: Kit }).ruken.onowned(resolve)))).toEqual(["frog-island"]);
  } finally { await who.cleanup(); }
});

test("a game opens the buy card and only the person can pay", async ({ page }) => {
  const who = await player(page);
  try {
    await page.clock.install();
    const { game, ask } = await play(page);
    // Someone is pressing as fast as they can, right where a button that pays comes up.
    await page.evaluate(() => {
      const watch = new MutationObserver(() => {
        const pay = document.querySelector<HTMLElement>("dialog .ways button");
        if (!pay) return;
        watch.disconnect();
        pay.click();
        document.body.dataset.pressed = "yes";
      });
      watch.observe(document.body, { childList: true, subtree: true });
    });
    await ask("frog-island");
    await expect(card(page)).toContainText("Test Frog Hop opened this.");
    await expect(page.locator("body")).toHaveAttribute("data-pressed", "yes");
    await expect(screen(page)).toHaveAttribute("data-buying", "open");
    await expect(card(page).locator('.body [data-state="choosing"]')).toBeAttached();
    await expect(card(page).locator(".total")).toHaveText("Total$2.99");
    await expect(game).toHaveAttribute("data-told", "ruken:pause ruken:buy-card:true");
    await checkPage(page);

    // Asking again changes nothing, and closing goes straight back to the game.
    await ask("party-hats");
    const read = page.waitForResponse(STORE);
    await button(page, "Close").click();
    await waitForState(screen(page), "playing");
    await expect(game).toHaveAttribute("data-told", "ruken:pause ruken:buy-card:true ruken:buy-card:false ruken:resume");
    expect(await mine(who)).toEqual([]);

    // For ten seconds after that a game may ask as often as it likes.
    await read;
    let looked = 0;
    await page.route(STORE, route => { looked++; return route.continue(); });
    for (let i = 0; i < 5; i++) await ask("frog-island");
    await button(page, words.playCard.menu).click();
    await waitForState(page.locator("[data-play-card]"), "open");
    expect(looked).toBe(0);
    await button(page, "Keep playing").click();
    await page.clock.fastForward(10_000);
    await ask("frog-island");
    await expect(screen(page)).toHaveAttribute("data-buying", "open");
    await button(page, "Add a card").click();
    await card(page).getByRole("radio", { name: "A card that works" }).click();
    await button(page, "Pay $2.99").click();
    await playing(page);
    await expect(game).toHaveAttribute("data-owned", "frog-island");
    expect(await mine(who)).toEqual([["frog-island", 299]]);
  } finally { await who.cleanup(); }
});

test("a game that asks for what this person can't buy opens nothing and hears nothing", async ({ page }) => {
  const who = await player(page);
  try {
    type Change = (store: { step: string }) => object | null;
    const as: Change = store => store;
    let change = as;
    await page.route(STORE, async route => {
      const store = change(await (await route.fetch()).json());
      return store ? route.fulfill({ json: store }) : route.fulfill({ status: 404 });
    });
    for (const [code, answer] of [
      // Out of the store, over, or never in it.
      ["rain-levels", as], ["season-1-pass", as], ["never-made", as],
      // Buying is off for a bit, their own game, a playtester who isn't a member, and buying that isn't open.
      ...["none", "join", "sign-in"].map((step): [string, Change] => ["frog-island", store => ({ ...store, step })]),
      ["frog-island", () => null],
    ] as [string, Change][]) {
      change = answer;
      const { game, ask } = await play(page);
      const read = page.waitForResponse(STORE);
      await ask(code);
      await (await read).finished();
      // The menu opens as ever, so no card stood in its way.
      await button(page, words.playCard.menu).click();
      await waitForState(page.locator("[data-play-card]"), "open");
      await expect(page.getByRole("dialog"), code).toHaveCount(1);
      await expect(game, code).toHaveAttribute("data-told", "ruken:pause");
    }
  } finally { await who.cleanup(); }
});

test("a payment whose answer was lost while playing is told in the game", async ({ page }) => {
  const who = await player(page);
  try {
    const { game } = await play(page);
    await openExtras(page);
    await page.route("**/api/extras/*/buy", async route => { await route.fetch(); await route.abort(); }, { times: 1 });
    await buyFrog(page).click();
    await button(page, "Apple Pay").click();
    await expect(card(page).locator('.body [data-state="unsure"]')).toBeAttached();
    await card(page).locator(".actions").getByRole("button", { name: "Close", exact: true }).click();
    await expect(extras(page).locator('[data-extra="owned"]')).toContainText("Frog Island");
    await expect(game).toHaveAttribute("data-owned", "frog-island");
    await button(page, "Keep playing").click();
    await expect(note(page)).toContainText("Frog Island is yours");
    expect(await mine(who)).toEqual([["frog-island", 299]]);
  } finally { await who.cleanup(); }
});

test("an extra is bought while playing with keys alone, and Extras rests with no connection", async ({ page, context }) => {
  const who = await player(page);
  const press = async (name: string, role: "button" | "radio" = "button", key = "Enter") => {
    const to = page.getByRole("dialog").last().getByRole(role, { name, exact: true });
    await expect(to).toBeVisible();
    for (let i = 0; i < 30 && !await to.evaluate(one => one === document.activeElement); i++) await page.keyboard.press(tabKey(page));
    await expect(to).toBeFocused();
    await page.keyboard.press(key);
  };
  try {
    const { game } = await play(page);
    await context.setOffline(true);
    await button(page, words.playCard.menu).focus();
    await page.keyboard.press("Enter");
    await expect(button(page, "Extras")).toBeDisabled();
    await context.setOffline(false);
    await expect(button(page, "Extras")).toBeEnabled();
    await press("Extras");
    await press("Buy · $2.99");
    await press("Add a card");
    await press("A card that works", "radio", "Space");
    await press("Pay $2.99");
    await playing(page);
    await expect(game).toHaveAttribute("data-owned", "frog-island");
  } finally {
    await context.setOffline(false);
    await who.cleanup();
  }
});

test("an extra is bought while playing with a gamepad", async ({ page }) => {
  const who = await player(page);
  const press = async (to: ReturnType<typeof button>) => {
    await expect(to).toBeVisible();
    await walkTo(page, to);
    await pressPad(page, PAD.a);
  };
  try {
    await plugInPad(page);
    const { game } = await play(page);
    await pressPad(page, PAD.menu);
    await press(button(page, "Extras"));
    await press(buyFrog(page));
    // B leaves the card for Extras, and Menu does nothing under it.
    await expect(card(page)).toBeVisible();
    await pressPad(page, PAD.menu);
    await expect(card(page)).toBeVisible();
    await pressPad(page, PAD.b);
    await expect(card(page)).toHaveCount(0);
    await press(buyFrog(page));
    await press(button(page, "Add a card"));
    await press(card(page).getByRole("radio", { name: "A card that works" }));
    await press(button(page, "Pay $2.99"));
    await playing(page);
    await expect(game).toHaveAttribute("data-owned", "frog-island");
    expect(await mine(who)).toEqual([["frog-island", 299]]);
  } finally { await who.cleanup(); }
});
