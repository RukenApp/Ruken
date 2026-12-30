import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { padReachesEverything, plugInPad } from "../../support/pad.ts";
import { openApp, pageRoot } from "../../support/phone.ts";
import { signInAs } from "../../support/seeded.ts";
import { settingsFixture } from "../../support/settings.ts";
import { passStaffDoor, takeOffStaff } from "../../support/staff.ts";
import { waitForState } from "../../support/wait.ts";
import { checkPage } from "../inbox/check-page.ts";

// Staff in the money rooms, over the seed's money (scripts/seed-money.ts), which every journey shares: these only read it. What two
// people agree on (closing a month, a hold's end, payday, a fix, a cash-out, the switch) would change it for all, so money-presses.pw.ts has books of its own.

async function atWork(page: Page, info: TestInfo, area: string, job: "money" | "checker" | "help") {
  const account = await settingsFixture(page, info, area),
    { db, id, sessionId } = account;
  await passStaffDoor(db, page.context(), id, { id: sessionId }, job);
  return {
    ...account,
    async finish() {
      await takeOffStaff(db, id);
      await account.finish();
    },
  };
}
const room = (page: Page, id: "money" | "money_held") => page.locator(`[data-staff-room="${id}"]`);

test("a Money person sees what came in and one payment", async ({ page }, info) => {
  const { finish } = await atWork(page, info, "814", "money");
  try {
    await plugInPad(page);
    await openApp(page, "/staff/money");
    const money = room(page, "money"),
      stat = (label: string) => money.locator(".stat", { hasText: label });
    await waitForState(money, "ready");
    // Which months these are depends on today, so the amounts are the tests' of the books.
    for (const label of ["Money in", "Ruken keeps", "Owed to makers"])
      await expect(stat(label).locator("b")).toHaveText(/^[−-]?\$[\d,]+\.\d\d$/);
    await expect(money.getByRole("heading", { name: "Where the money went" })).toBeVisible();
    await expect(money.locator("[data-part]")).not.toHaveCount(0);
    await checkPage(page);
    await padReachesEverything(page);

    // A payment opens from the dispute about it. The bank's answer to the seed's one is due in 2099.
    await money.getByRole("link", { name: /Refunds and disputes/ }).click();
    await expect(page).toHaveURL("/staff/money/disputes");
    await page.getByRole("link", { name: /\$19\.99 · Kite tails/ }).click();
    await expect(page.locator('[data-dispute="open"]')).toContainText("Answer by");
    await checkPage(page);
    await page.getByRole("link", { name: "Open the payment" }).click();
    await expect(page).toHaveURL(/\/staff\/money\/payments\/[\w-]+$/);
    await waitForState(pageRoot(page), "ready");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("$19.99 · Kite tails");
    await expect(page.locator("header.top .title")).toHaveText("Refunds and disputes");
    await expect(page.locator('[data-part="studio"]')).toHaveText(
      /Test Kite Loft gets\s*\$\d+\.\d\d · waits on the dispute/,
    );
    await expect(page.locator('[data-part="ruken"]')).toHaveText(/Ruken keeps\s*\$\d+\.\d\d · waits on the dispute/);
    await expect(money).toContainText("Extras and season passes are never refunded. Only membership is.");
    await checkPage(page);
    await padReachesEverything(page);
    await page.getByRole("link", { name: "Open the dispute" }).click();
    await expect(page.locator('[data-dispute="open"]')).toBeVisible();
  } finally {
    await finish();
  }
});

test("a Checker opens held money and its maker reads why", async ({ page }, info) => {
  const { finish } = await atWork(page, info, "815", "checker");
  try {
    await openApp(page, "/staff/money-held");
    await waitForState(room(page, "money_held"), "ready");
    const held = page.locator("[data-held]", { hasText: "Test Comet Trail · Test Lantern Workshop" });
    await expect(held).toContainText("September 2026");
    await expect(held).toContainText(`They read: "We're checking this month's plays."`);
    // A Checker can hold money. Letting it go is for Money people, Leads and the owner.
    await expect(held.getByRole("button")).toHaveCount(0);
    await expect(room(page, "money_held")).toContainText(
      "Only Money people, Leads and the owner can let held money go.",
    );
    await checkPage(page);
    // Holding is all they can do with money.
    for (const path of ["/staff/money", "/staff/money/disputes", "/staff/money/payday"])
      expect((await page.request.get(path)).status(), path).toBe(404);
    await page.getByRole("link", { name: "Pick a studio, a month and a game" }).click();
    await expect(page).toHaveURL(/\/staff\/money-held\/plays/);
    await waitForState(room(page, "money_held"), "ready");
    await checkPage(page);

    await page.context().clearCookies();
    const lantern = await signInAs(page, "lantern");
    try {
      await openApp(page, "/studio/money");
      const told = page.locator("[data-held]");
      await expect(told).toContainText("$2.71 waits while we look");
      await expect(told).toContainText("Why: We're checking this month's plays.");
      // Who looks at it is for staff alone.
      await expect(told).not.toContainText("Held by");
      await checkPage(page);
    } finally {
      await lantern.out();
    }
  } finally {
    await finish();
  }
});

test("Help can't open the money rooms", async ({ page }, info) => {
  const { finish } = await atWork(page, info, "816", "help");
  try {
    // Addresses that are there for whoever may open them: the ids are the seed's.
    const dispute = "seedmoneydispute".padEnd(24, "x");
    for (const path of ["", "/close", "/disputes", "/disputes/" + dispute, "/fix", "/payday", "/people", "/questions"])
      expect((await page.request.get("/staff/money" + path)).status(), path).toBe(404);
    for (const path of ["", "/plays"])
      expect((await page.request.get("/staff/money-held" + path)).status(), path).toBe(404);
    await openApp(page, "/staff/desk");
    await expect(page.locator('a[href^="/staff/money"]')).toHaveCount(0);
    // They get the page of an address that never was.
    expect((await page.goto("/staff/money"))!.status()).toBe(404);
    await waitForState(pageRoot(page), "ready");
    await expect(page.locator(".staff")).toHaveAttribute("data-state", "failed");
    await expect(page.locator(".stat")).toHaveCount(0);
    await checkPage(page);
  } finally {
    await finish();
  }
});
