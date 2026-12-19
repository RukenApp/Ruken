import { selectClip } from "../support/feed-actions.ts";
import { playing } from "../support/playing.ts";
import { expect, test } from "@playwright/test";
import { hashPassword } from "better-auth/crypto";
import { words } from "../../src/lib/words/en.ts";
import { accountFixture } from "../support/accounts.ts";
import { openApp } from "../support/phone.ts";
import { waitForState } from "../support/wait.ts";

test("tapping Play signed out signs in, joins for $0 through checkout, and launches the game", async ({ page, baseURL }, info) => {
  const { db, phone, button, state, cleanup } = accountFixture(page, info, "603");
  const id = crypto.randomUUID();
  const password = "eight123";
  const screen = page.locator("[data-join]");
  const press = (name: string) => screen.getByRole("button", { name, exact: true }).click();
  const endpoint = "/api/membership/checkout";
  const w = words.join;
  try {
    await db.user.create({ data: {
      id, name: "Dana", email: id + "@test.ruken.invalid", phoneNumber: phone, phoneNumberVerified: true,
      adultOn: new Date("2000-01-01"), accounts: { create: { providerId: "credential", accountId: id, password: await hashPassword(password) } },
    } });
    expect((await page.request.post(endpoint, { headers: { origin: baseURL! } })).status()).toBe(401);
    await openApp(page, "/join");
    await waitForState(screen, "signed-out");
    await press(w.continue);
    await expect(page.getByRole("dialog").getByText(w.return)).toBeVisible();
    await page.keyboard.press("Escape");
    await press(w.notNow);
    await expect(page).toHaveURL("/feed");
    const item = page.locator("[data-current=true]");
    await waitForState(item.locator(".clip"), "playing");
    await selectClip(page, "test-orbit-hop");
    const slug = await item.getAttribute("data-slug");
    const name = await page.locator(".info h1").innerText();
    const play = "/play/" + slug;
    const query = "?next=" + encodeURIComponent(play);
    await page.getByRole("button", { name: words.play.play, exact: true }).click();
    await button(words.common.signIn).click();
    await state("signin", "blank");
    await expect(page).toHaveURL("/sign-in" + query);
    await page.getByLabel(words.field.phone, { exact: true }).fill(phone);
    await page.getByLabel(words.gettingIn.password).and(page.locator("input")).fill(password);
    await button(words.gettingIn.signIn).click();
    await waitForState(screen, "pick");
    await expect(page).toHaveURL("/join" + query);
    await expect(screen.getByRole("radio", { name: /Quarterly/ })).toBeDisabled();
    await expect(screen.getByRole("radio", { name: /Yearly/ })).toBeDisabled();
    expect((await page.request.post(endpoint, { headers: { origin: "https://example.invalid" } })).status()).toBe(403);
    await press(w.continue);
    await waitForState(screen, "blank");
    await expect(page).toHaveURL("/join/pay" + query);
    await expect(screen.getByRole("button", { name: w.free })).toBeDisabled();
    await press(words.cardForm.crypto);
    await waitForState(screen, "crypto");
    await button(w.here).click();
    await waitForState(screen, "cwait");
    await button(w.stop).click();
    await waitForState(screen, "cfail");
    await page.keyboard.press("Escape");
    await waitForState(screen, "blank");
    const fields = words.cardForm;
    const fill = (label: string, value: string) => screen.getByLabel(label, { exact: true }).fill(value);
    await fill(fields.number, "4000000000000002");
    await fill(fields.expires, "08/29");
    await fill(fields.code, "737");
    await fill(fields.name, "Dana");
    await waitForState(screen, "filled");
    await press(w.free);
    await waitForState(screen, "failed");
    expect(await db.premiumMembership.count({ where: { userId: id } })).toBe(0);
    await fill(fields.number, "4242424242424242");
    await waitForState(screen, "filled");
    const submission = page.waitForRequest(request => request.url().endsWith(endpoint));
    await press(w.free);
    await waitForState(screen, "done");
    await expect(page).toHaveURL("/join/done" + query);
    await expect(screen.getByRole("link", { name: w.play(name) })).toHaveAttribute("href", play);
    const data = (await submission).postDataJSON();
    expect(data).toEqual({ idempotencyKey: expect.any(String), method: "card", next: play, paymentToken: "fake-card" });
    expect((await page.request.post(endpoint, { headers: { origin: baseURL! }, data })).status()).toBe(200);
    expect(await db.membershipStart.count({ where: { userId: id } })).toBe(1);
    expect(await db.premiumMembership.findUnique({ where: { userId: id } })).toMatchObject({
      state: "active", plan: "monthly", isBetaFree: true, provider: "fake",
    });
    await screen.getByRole("link", { name: w.play(name) }).click();
    await expect(page).toHaveURL(play);
    await playing(page);
    await openApp(page, "/join" + query);
    await waitForState(screen, "member");
    await openApp(page, "/join/done?next=%2Fg%2Ftest-night");
    await waitForState(screen, "done");
    await expect(screen.getByRole("link", { name: w.feed })).toHaveAttribute("href", "/feed");
    await expect(screen).not.toContainText("Test Night");
  } finally {
    // Starts are append-only. Release the fixture number while retaining its synthetic ledger owner.
    await db.session.deleteMany({ where: { userId: id } });
    await db.user.updateMany({ where: { id }, data: { phoneNumber: null, phoneNumberVerified: false } });
    await cleanup();
  }
});
