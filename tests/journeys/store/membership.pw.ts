import { expect, test, type Page } from "@playwright/test";
import { words } from "../../../src/lib/words/en.ts";
import { words as store } from "../../../src/lib/words/store/en.ts";
import { PAD, plugInPad, pressPad, walkTo } from "../../support/pad.ts";
import { openApp, tabKey } from "../../support/phone.ts";
import { settingsFixture } from "../../support/settings.ts";
import { pageHasSettled, waitForState } from "../../support/wait.ts";
import { checkPage } from "../inbox/check-page.ts";

const w = store.membership;
const screen = (page: Page) => page.locator("[data-membership]");
const button = (page: Page, name: string) => page.getByRole("dialog").getByRole("button", { name, exact: true });

async function shows(page: Page, state: string) {
  await waitForState(screen(page), state);
  await pageHasSettled(page, "[data-membership]");
  await checkPage(page);
}

/** Starts and payments are only ever added, so the person stays: sign them out and free their number for the next run. */
async function release({ db, id, cleanup }: Awaited<ReturnType<typeof settingsFixture>>) {
  await db.session.deleteMany({ where: { userId: id } });
  await db.user.updateMany({ where: { id }, data: { phoneNumber: null, phoneNumberVerified: false } });
  await cleanup();
}

test("a member cancels and joins again", async ({ page, baseURL }, info) => {
  const person = await settingsFixture(page, info, "347");
  const { db, id } = person, where = { userId: id };
  async function pressWithKeys(name: string) {
    const control = button(page, name);
    for (let i = 0; i < 12 && !await control.evaluate(el => el === document.activeElement); i++) await page.keyboard.press(tabKey(page));
    await expect(control).toBeFocused();
    await page.keyboard.press("Enter");
  }
  try {
    expect((await page.request.post("/api/membership/checkout", { headers: { origin: baseURL! }, data: {} })).status()).toBe(200);
    await page.route("**/api/membership/cancel", route => route.fulfill({ status: 503 }), { times: 1 });
    await openApp(page, "/settings");
    await page.getByRole("dialog").getByRole("button", { name: w.title }).filter({ hasText: w.now }).click();
    await expect(page).toHaveURL("/settings/membership");
    await shows(page, "free");
    await expect(screen(page)).toContainText(w.freeLine);
    await pressWithKeys(w.cancel.go);
    await shows(page, "asking-cancel");
    await expect(screen(page)).toContainText(w.cancel.free);

    await pressWithKeys(w.cancel.go);
    await shows(page, "failed");
    await expect(page.getByRole("alert")).toHaveText(w.cancel.unsure);
    expect(await db.premiumMembership.findUnique({ where })).toMatchObject({ state: "active", cancelAt: null });

    await pressWithKeys(w.cancel.retry);
    await shows(page, "none");
    await expect(page.getByRole("status")).toBeFocused();
    expect(await db.premiumMembership.findUnique({ where })).toMatchObject({ state: "ended" });

    await pressWithKeys(w.again);
    await expect(page).toHaveURL("/join");
    const join = page.locator("[data-join]");
    await waitForState(join, "pick");
    await join.getByRole("button", { name: words.join.free, exact: true }).click();
    await waitForState(join, "done");
    await openApp(page, "/settings/membership");
    await waitForState(screen(page), "free");
    expect(await db.membershipStart.count({ where })).toBe(2);
  } finally {
    await release(person);
  }
});

test("a paid member keeps their membership", async ({ page }, info) => {
  const person = await settingsFixture(page, info, "348");
  const { db, id } = person, where = { userId: id };
  const now = new Date(), until = new Date(+now + 20 * 86400000);
  try {
    await db.premiumMembership.create({ data: {
      userId: id, provider: "fake", providerSubscriptionId: id, plan: "monthly", state: "active", currentPeriodEnd: until,
    } });
    await db.membershipCharge.create({ data: {
      userId: id, provider: "fake", providerPaymentId: id, cents: 999, periodStart: now, periodEnd: until, paidAt: now,
    } });
    await plugInPad(page);
    await openApp(page, "/settings/membership");
    await shows(page, "paid");
    const day = await page.evaluate(at => new Intl.DateTimeFormat("en", { dateStyle: "long" }).format(new Date(at)), until.toISOString());
    await expect(screen(page)).toContainText(w.paid("$9.99"));
    await expect(screen(page)).toContainText(w.next(day));

    await walkTo(page, button(page, w.cancel.go));
    await pressPad(page, PAD.a);
    await shows(page, "asking-cancel");
    await expect(screen(page)).toContainText(w.cancel.paid(day));
    await pressPad(page, PAD.b);
    await waitForState(screen(page), "paid");
    await expect(button(page, w.cancel.go)).toBeFocused();
    await pressPad(page, PAD.a);
    await waitForState(screen(page), "asking-cancel");
    await walkTo(page, button(page, w.cancel.go));
    await pressPad(page, PAD.a);
    await shows(page, "canceling");
    await expect(page.getByRole("status")).toBeFocused();
    await expect(screen(page)).toContainText(w.until(day));
    expect(await db.premiumMembership.findUnique({ where })).toMatchObject({ state: "canceling", currentPeriodEnd: until, cancelAt: until });

    await walkTo(page, button(page, w.cancel.keep));
    await pressPad(page, PAD.a);
    await shows(page, "paid");
    expect(await db.premiumMembership.findUnique({ where })).toMatchObject({ state: "active", currentPeriodEnd: until, cancelAt: null });
    expect(await db.membershipCharge.count({ where })).toBe(1);
  } finally {
    await release(person);
  }
});
