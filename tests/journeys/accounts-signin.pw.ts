import { expect, test } from "@playwright/test";
import { hashPassword } from "better-auth/crypto";
import { accountFixture, secret } from "../support/accounts.ts";
import { openApp } from "../support/phone.ts";
import { waitForState } from "../support/wait.ts";
import { accountsOf } from "../../src/features/accounts/accounts.ts";
import { createFakeTexter } from "../../src/lib/server/text.ts";
import { WAIT_BUDGET_MS } from "../../src/lib/machines/budget.ts";
import { words } from "../../src/lib/words/en.ts";

test("sign in works for existing accounts, pauses after ten wrong tries, and password reset by text signs back in", async ({
  page,
  baseURL,
}, info) => {
  const { db, phone, numberHash, button, state, readCode, cleanup } = accountFixture(page, info, "505");
  const id = crypto.randomUUID();
  const w = words.gettingIn;
  const password = "eight123";
  const signIn = async (value: string) => {
    await openApp(page, "/sign-in?next=%2Ffeed");
    await page.getByLabel(words.field.phone, { exact: true }).fill(phone);
    await page.getByLabel(w.password).and(page.locator("input")).fill(value);
    await button(w.signIn).click();
  };
  try {
    await db.user.create({
      data: {
        id,
        name: "Dana",
        email: id + "@test.ruken.invalid",
        phoneNumber: phone,
        phoneNumberVerified: true,
        status: "pending_deletion",
        deletionRequests: { create: { requestedAt: new Date(), purgeAfter: new Date(Date.now() + 86400000) } },
        accounts: { create: { providerId: "credential", accountId: id, password: await hashPassword(password) } },
      },
    });
    await signIn(password);
    await expect(page).toHaveURL("/feed");
    await expect(page.getByText(w.welcome)).toBeVisible();
    await page.reload();
    await expect(page.getByText(w.welcome)).toHaveCount(0);
    expect((await page.request.post("/sign-out", { headers: { origin: "https://example.invalid" } })).status()).toBe(
      403,
    );
    expect((await page.request.post("/sign-out", { headers: { origin: baseURL! }, maxRedirects: 0 })).status()).toBe(
      303,
    );
    expect(await db.session.count({ where: { userId: id } })).toBe(0);
    await db.session.create({
      data: { userId: id, token: crypto.randomUUID(), expiresAt: new Date(Date.now() + 86400000) },
    });
    await db.computerKey.create({ data: { userId: id, name: "Laptop", keyHash: numberHash } });
    // Nine earlier guesses across clients exercise the account guard independently of the five-per-device limit.
    const service = accountsOf(
      { auth: { secret, baseURL, production: false }, texter: createFakeTexter() } as unknown as App.Locals["root"],
      db as never,
    );
    for (let i = 1; i < 10; i++) expect(await service.signIn(phone, "notright", "192.0.2." + i)).toBe("wrongpw");
    await signIn("notright");
    await state("signin", "locked");
    await button(w.text).click();
    await state("forgot", "blank");
    await button(w.text).click();
    await state("newpw", "waiting");
    await page.getByLabel(words.code.label, { exact: true }).fill(await readCode());
    await page.getByLabel(w.newPassword).and(page.locator("input")).fill("newpassword");
    await button(w.save).click();
    await expect(page).toHaveURL("/feed");
    expect(await db.computerKey.count({ where: { userId: id } })).toBe(0);
    expect(await db.signInGuard.count({ where: { numberHash } })).toBe(0);
    expect(await db.session.count({ where: { userId: id } })).toBe(1);
    expect((await (await page.request.get("/api/auth/get-session")).json()).user.id).toBe(id);
  } finally {
    await cleanup();
  }
});

test("signing in gives up when no answer comes, keeps what was typed and tries again, on the oldest browsers too", async ({
  page,
}) => {
  await page.addInitScript(budget => {
    // Safari 16.4, Chrome 111 and Firefox 114 don't have it.
    Reflect.deleteProperty(AbortSignal, "any");
    // The wait is the real one, made twenty times shorter.
    const wait = window.setTimeout.bind(window) as (run: TimerHandler, ms?: number, ...rest: unknown[]) => number;
    window.setTimeout = ((run: TimerHandler, ms?: number, ...rest: unknown[]) =>
      wait(run, ms === budget ? budget / 20 : ms, ...rest)) as typeof window.setTimeout;
  }, WAIT_BUDGET_MS);
  const w = words.gettingIn;
  await openApp(page, "/sign-in");
  const sheet = page.locator('[data-sheet="signin"]');
  const phone = sheet.getByLabel(words.field.phone, { exact: true });
  const signIn = page.getByRole("dialog").getByRole("button", { name: w.signIn, exact: true });
  let sent = 0;
  await page.route("**/api/accounts/getting-in", route => {
    if (++sent === 2) return route.fulfill({ json: { outcome: "wrongpw" } });
  });
  await phone.fill("3125550199");
  await sheet.getByLabel(w.password).and(page.locator("input")).fill("eight123");
  await signIn.click();
  await waitForState(sheet, "failed");
  await expect(sheet.getByText(w.failed)).toBeVisible();
  await expect(phone).toHaveValue("3125550199");
  await signIn.click();
  await waitForState(sheet, "wrongpw");
});
