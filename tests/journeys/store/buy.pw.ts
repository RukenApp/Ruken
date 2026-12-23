import { expect, test, type Page } from "@playwright/test";
import { hashPassword } from "better-auth/crypto";
import { checkPage } from "../inbox/check-page.ts";
import { accountFixture } from "../../support/accounts.ts";
import { PAD, plugInPad, pressPad, walkTo } from "../../support/pad.ts";
import { openApp, tabKey } from "../../support/phone.ts";
import { player } from "../../support/playing.ts";
import { waitForState } from "../../support/wait.ts";

const store = "/g/test-store-frog/store";
const card = (page: Page) => page.getByRole("dialog");
const button = (page: Page, name: string) => card(page).getByRole("button", { name, exact: true });
const works = (page: Page) => card(page).getByRole("radio", { name: "A card that works" });
const extra = (page: Page, name = "Frog Island") => page.locator('[data-store="page"]').getByRole("article", { name, exact: true });
const drawn = (page: Page, state: string) => expect(card(page).locator(`.body [data-state="${state}"]`).first()).toBeAttached();
const mine = async (who: Awaited<ReturnType<typeof player>>) => (await who.bought()).map(({ extra: { code }, priceCents }) => [code, priceCents]);

test("a member buys an extra once", async ({ page }) => {
  const who = await player(page);
  try {
    await openApp(page, store);
    await extra(page).getByRole("button").click();
    await drawn(page, "choosing");
    await expect(page).toHaveURL(store + "?buy=frog-island");
    await expect(card(page)).toContainText("This can't be refunded.");
    await checkPage(page);
    await button(page, "Pay $2.99").click();
    await works(page).click();
    await button(page, "Pay $2.99").dblclick();
    await drawn(page, "paid");
    await expect(card(page)).toHaveAccessibleName("Frog Island is yours");
    await checkPage(page);
    expect(await mine(who)).toEqual([["frog-island", 299]]);
    // A reload shows what is true, and pays nothing.
    await page.reload();
    await drawn(page, "paid");
    await button(page, "Back to the store").click();
    await expect(extra(page)).toHaveAttribute("data-extra", "owned");
    await expect(page).toHaveURL(store);
    await expect.poll(() => page.evaluate(() => document.activeElement !== document.body)).toBe(true);
    expect(await mine(who)).toEqual([["frog-island", 299]]);
  } finally { await who.cleanup(); }
});

test("a payment whose answer was lost is there after a reload, and is paid once", async ({ page }) => {
  const who = await player(page);
  try {
    await openApp(page, store + "?buy=party-hats");
    await page.route("**/api/extras/*/buy", async route => { await route.fetch(); await route.abort(); }, { times: 1 });
    await button(page, "Apple Pay").click();
    await drawn(page, "unsure");
    await expect(button(page, "Pay $1.99")).toHaveCount(0);
    await page.reload();
    await drawn(page, "paid");
    expect(await mine(who)).toEqual([["party-hats", 199]]);
  } finally { await who.cleanup(); }
});

test("a declined card takes nothing and can be tried again", async ({ page }) => {
  const who = await player(page);
  try {
    await openApp(page, store + "?buy=frog-island");
    await button(page, "Add a card").click();
    await card(page).getByRole("radio", { name: "A card that's turned down" }).click();
    await button(page, "Pay $2.99").click();
    await drawn(page, "declined");
    expect(await mine(who)).toEqual([]);
    await button(page, "Use another card").click();
    await works(page).click();
    await button(page, "Pay $2.99").click();
    await drawn(page, "paid");
    expect(await mine(who)).toEqual([["frog-island", 299]]);
  } finally { await who.cleanup(); }
});

test("a signed-out person signs in and comes back to the store", async ({ page }, info) => {
  const { db, phone, state, cleanup } = accountFixture(page, info, "704");
  const id = crypto.randomUUID(), password = "eight123";
  try {
    await db.user.create({ data: {
      id, name: "Dana", email: id + "@test.ruken.invalid", phoneNumber: phone, phoneNumberVerified: true, adultOn: new Date("2000-01-01"),
      accounts: { create: { providerId: "credential", accountId: id, password: await hashPassword(password) } },
    } });
    await openApp(page, store);
    await extra(page).getByRole("button").click();
    await expect(card(page)).toContainText("Then Frog Island stays with your account.");
    await button(page, "Sign in").click();
    await state("signin", "blank");
    await page.getByLabel("Phone number", { exact: true }).fill(phone);
    await page.getByLabel("Password").and(page.locator("input")).fill(password);
    await button(page, "Sign in").click();
    // They aren't a member yet, so joining comes first. Then the same extra is open again, with nothing started.
    const join = page.locator("[data-join]");
    await waitForState(join, "pick");
    await join.getByRole("button", { name: "Join free", exact: true }).click();
    await expect(page).toHaveURL(store + "?buy=frog-island");
    await drawn(page, "choosing");
    expect(await db.extraCheckout.count({ where: { userId: id } })).toBe(0);
    await button(page, "Close").click();
    await expect(page).toHaveURL(store);
  } finally { await cleanup(); }
});

test("an extra is bought with keys alone", async ({ page }) => {
  const who = await player(page);
  const press = async (to: ReturnType<typeof button>, key = "Enter") => {
    for (let i = 0; i < 30 && !await to.evaluate(one => one === document.activeElement); i++) await page.keyboard.press(tabKey(page));
    await expect(to).toBeFocused();
    await page.keyboard.press(key);
  };
  try {
    await openApp(page, store);
    await press(extra(page).getByRole("button"));
    await press(button(page, "Add a card"));
    await press(works(page), "Space");
    await press(button(page, "Pay $2.99"));
    await drawn(page, "paid");
    await press(button(page, "Back to the store"));
    await expect(extra(page)).toHaveAttribute("data-extra", "owned");
    expect(await mine(who)).toEqual([["frog-island", 299]]);
  } finally { await who.cleanup(); }
});

test("an extra is bought with a gamepad", async ({ page }) => {
  const who = await player(page);
  const press = async (to: ReturnType<typeof button>) => {
    await expect(to).toBeVisible();
    await walkTo(page, to);
    await pressPad(page, PAD.a);
  };
  try {
    await plugInPad(page);
    await openApp(page, store);
    await press(extra(page).getByRole("button"));
    await press(button(page, "Add a card"));
    await press(works(page));
    await press(button(page, "Pay $2.99"));
    await drawn(page, "paid");
    // B closes the card, and the store is there with the extra in it.
    await pressPad(page, PAD.b);
    await expect(extra(page)).toHaveAttribute("data-extra", "owned");
    await expect(page).toHaveURL(store);
    expect(await mine(who)).toEqual([["frog-island", 299]]);
  } finally { await who.cleanup(); }
});
