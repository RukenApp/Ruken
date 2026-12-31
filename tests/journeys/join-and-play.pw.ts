import { checkAxe } from "./inbox/check-page.ts";
import { selectClip } from "../support/feed-actions.ts";
import { playing } from "../support/playing.ts";
import { expect, test } from "@playwright/test";
import { hashPassword } from "better-auth/crypto";
import { words } from "../../src/lib/words/en.ts";
import { words as joining } from "../../src/lib/words/joining/en.ts";
import { accountFixture } from "../support/accounts.ts";
import { openApp } from "../support/phone.ts";
import { waitForState } from "../support/wait.ts";

test("tapping Play signed out signs in, joins for $0 without a payment method, and launches the game", async ({
  page,
  baseURL,
}, info) => {
  const { db, phone, button, state, cleanup } = accountFixture(page, info, "603");
  const id = crypto.randomUUID();
  const password = "eight123";
  const screen = page.locator("[data-join]");
  const press = (name: string) => screen.getByRole("button", { name, exact: true }).click();
  const endpoint = "/api/membership/checkout";
  const w = joining;
  try {
    await db.user.create({
      data: {
        id,
        name: "Dana",
        email: id + "@test.ruken.invalid",
        phoneNumber: phone,
        phoneNumberVerified: true,
        adultOn: new Date("2000-01-01"),
        accounts: { create: { providerId: "credential", accountId: id, password: await hashPassword(password) } },
      },
    });
    expect((await page.request.post(endpoint, { headers: { origin: baseURL! } })).status()).toBe(401);
    await openApp(page, "/join");
    await waitForState(screen, "signed-out");
    await press(w.free);
    await expect(page.getByRole("dialog").getByText(w.return)).toBeVisible();
    await page.keyboard.press("Escape");
    await press(w.notNow);
    await expect(page).toHaveURL("/feed");
    const item = page.locator("[data-current=true]");
    await waitForState(item.locator(".clip"), "playing");
    await selectClip(page, "test-orbit-hop");
    const slug = await item.getAttribute("data-slug");
    const name = await page.locator(".info h1").innerText();
    // Sign-in and joining stand in between, so the address says that the feed brought them.
    const play = "/play/" + slug + "?by=feed";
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
    expect((await page.request.post("/webhooks/coinflow", { data: { deliveryId: "test" } })).status()).toBe(404);
    await openApp(page, "/join/pay" + query);
    await expect(page).toHaveURL("/join" + query);
    await waitForState(screen, "pick");
    await expect(screen).not.toContainText(/How you pay|\bcard\b/i);
    await expect(screen.locator('input[autocomplete^="cc-"]')).toHaveCount(0);
    await checkAxe(page);

    const attempts: unknown[] = [];
    for (const phase of ["offline", "failed"] as const) {
      await page.route(
        endpoint,
        route => {
          attempts.push(route.request().postDataJSON());
          return phase === "offline" ? route.abort() : route.fulfill({ status: 503 });
        },
        { times: 1 },
      );
      await press(phase === "offline" ? w.free : words.common.tryAgain);
      await waitForState(screen, phase);
      await expect(screen.getByRole("alert")).toHaveText(phase === "offline" ? w.joinOffline : w.joinFailed);
      await expect(screen.getByRole("button", { name: words.common.tryAgain })).toBeFocused();
      const where = { userId: id };
      expect(await db.checkoutIntent.count({ where })).toBe(0);
      expect(await db.membershipStart.count({ where })).toBe(0);
      expect(await db.premiumMembership.count({ where })).toBe(0);
      expect(await db.billingCustomer.count({ where })).toBe(0);
    }
    const submission = page.waitForRequest(request => request.url().endsWith(endpoint));
    await press(words.common.tryAgain);
    await waitForState(screen, "done");
    await checkAxe(page);
    await expect(page).toHaveURL("/join/done" + query);
    await expect(screen.getByRole("link", { name: w.play(name) })).toHaveAttribute("href", play);
    const data = (await submission).postDataJSON();
    expect(data).toEqual({ idempotencyKey: expect.any(String), next: play });
    expect(attempts).toEqual([data, data]);
    expect(await db.billingCustomer.count({ where: { userId: id } })).toBe(0);
    expect((await page.request.post(endpoint, { headers: { origin: baseURL! }, data })).status()).toBe(200);
    expect(await db.membershipStart.count({ where: { userId: id } })).toBe(1);
    expect(await db.premiumMembership.findUnique({ where: { userId: id } })).toMatchObject({
      state: "active",
      plan: "monthly",
      isBetaFree: true,
      provider: "beta",
    });
    await screen.getByRole("link", { name: w.play(name) }).click();
    await expect(page).toHaveURL(play);
    await playing(page);
    await openApp(page, "/join" + query);
    await waitForState(screen, "member");
    await openApp(page, "/join/pay" + query);
    await expect(page).toHaveURL("/join" + query);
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
