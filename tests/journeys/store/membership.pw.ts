import { expect, test, type Page } from "@playwright/test";
import { words } from "../../../src/lib/words/en.ts";
import { words as joining } from "../../../src/lib/words/joining/en.ts";
import { words as inbox } from "../../../src/lib/words/inbox/en.ts";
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
  const { db, id } = person,
    where = { userId: id };
  async function pressWithKeys(name: string) {
    const control = button(page, name);
    for (let i = 0; i < 12 && !(await control.evaluate(el => el === document.activeElement)); i++)
      await page.keyboard.press(tabKey(page));
    await expect(control).toBeFocused();
    await page.keyboard.press("Enter");
  }
  try {
    expect(
      (await page.request.post("/api/membership/checkout", { headers: { origin: baseURL! }, data: {} })).status(),
    ).toBe(200);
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

    await pressWithKeys(words.common.tryAgain);
    await shows(page, "none");
    await expect(page.getByRole("status")).toBeFocused();
    expect(await db.premiumMembership.findUnique({ where })).toMatchObject({ state: "ended" });

    await pressWithKeys(w.again);
    await expect(page).toHaveURL("/join");
    const join = page.locator("[data-join]");
    await waitForState(join, "pick");
    await join.getByRole("button", { name: joining.free, exact: true }).click();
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
  const { db, id } = person,
    where = { userId: id };
  const now = new Date(),
    until = new Date(+now + 20 * 86400000);
  try {
    await db.premiumMembership.create({
      data: {
        userId: id,
        provider: "fake",
        providerSubscriptionId: id,
        plan: "monthly",
        state: "active",
        currentPeriodEnd: until,
      },
    });
    await db.membershipCharge.create({
      data: {
        userId: id,
        provider: "fake",
        providerPaymentId: id,
        cents: 999,
        periodStart: now,
        periodEnd: until,
        paidAt: now,
      },
    });
    await plugInPad(page);
    await openApp(page, "/settings/membership");
    await shows(page, "paid");
    const day = await page.evaluate(
      at => new Intl.DateTimeFormat("en", { dateStyle: "long" }).format(new Date(at)),
      until.toISOString(),
    );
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
    expect(await db.premiumMembership.findUnique({ where })).toMatchObject({
      state: "canceling",
      currentPeriodEnd: until,
      cancelAt: until,
    });

    await walkTo(page, button(page, w.cancel.keep));
    await pressPad(page, PAD.a);
    await shows(page, "paid");
    expect(await db.premiumMembership.findUnique({ where })).toMatchObject({
      state: "active",
      currentPeriodEnd: until,
      cancelAt: null,
    });
    expect(await db.membershipCharge.count({ where })).toBe(1);
  } finally {
    await release(person);
  }
});

test("a membership payment is refunded and extras stay", async ({ page }, info) => {
  const person = await settingsFixture(page, info, "349");
  const { db, id } = person,
    where = { userId: id };
  const now = new Date(),
    until = new Date(+now + 20 * 86400000),
    price = "$9.99";
  try {
    await db.premiumMembership.create({
      data: {
        userId: id,
        provider: "fake",
        providerSubscriptionId: id,
        plan: "monthly",
        state: "active",
        currentPeriodEnd: until,
      },
    });
    await db.membershipCharge.create({
      data: {
        userId: id,
        provider: "fake",
        providerPaymentId: id,
        cents: 999,
        periodStart: now,
        periodEnd: until,
        paidAt: now,
      },
    });
    const extra = await db.gameExtra.findFirstOrThrow({
      where: { code: "frog-island" },
      include: { game: { select: { makerUserId: true } } },
    });
    const sold = { userId: id, extraId: extra.id, provider: "fake", priceCents: extra.priceCents };
    const { id: checkoutId } = await db.extraCheckout.create({
      data: { ...sold, extraVersion: extra.version, providerSessionId: id, state: "paid", openedAt: now, paidAt: now },
    });
    await db.extraPurchase.create({
      data: {
        ...sold,
        checkoutId,
        gameId: extra.gameId,
        makerUserId: extra.game.makerUserId,
        providerPaymentId: id,
        boughtAt: now,
      },
    });

    await plugInPad(page);
    await openApp(page, "/settings/membership");
    await shows(page, "paid");
    await expect(screen(page)).toContainText(w.refund.only);
    await walkTo(page, button(page, w.refund.go));
    await pressPad(page, PAD.a);
    await shows(page, "asking-refund");
    await expect(page.getByRole("dialog", { name: w.refund.ask(price) })).toContainText(w.refund.line);
    // Going back asks for nothing, and lands where they were.
    await pressPad(page, PAD.b);
    await waitForState(screen(page), "paid");
    await expect(button(page, w.refund.go)).toBeFocused();
    expect(await db.membershipRefundIntent.count({ where: { charge: where } })).toBe(0);

    // The money goes back and the answer is lost: trying again says so, and it is still one refund.
    await page.route(
      "**/api/membership/refund",
      async route => {
        await route.fetch();
        await route.abort();
      },
      { times: 1 },
    );
    await pressPad(page, PAD.a);
    await waitForState(screen(page), "asking-refund");
    await walkTo(page, button(page, w.refund.yes(price)));
    await pressPad(page, PAD.a);
    await shows(page, "failed");
    await expect(page.getByRole("alert")).toHaveText(w.refund.unsure);
    await walkTo(page, button(page, words.common.tryAgain));
    await pressPad(page, PAD.a);
    await shows(page, "refunded");
    await expect(page.getByRole("status")).toBeFocused();
    await expect(screen(page)).toContainText(w.refund.done(price));
    await expect(button(page, w.again)).toBeVisible();
    expect(await db.premiumMembership.findUnique({ where })).toMatchObject({ state: "ended" });
    expect(await db.membershipRefund.findMany({ where })).toMatchObject([{ cents: 999 }]);
    expect(await db.extraPurchase.count({ where })).toBe(1);

    await openApp(page, "/inbox");
    await expect(page.getByRole("listitem").filter({ hasText: inbox.refund(price) })).toHaveCount(1);
    await openApp(page, "/settings/membership");
    await waitForState(screen(page), "none");
    await expect(page.getByRole("status")).toContainText(w.not);
  } finally {
    await release(person);
  }
});
