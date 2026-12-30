import { expect, test } from "@playwright/test";
import { makeSignature } from "better-auth/crypto";
import { storeId } from "../../../scripts/seed-store.ts";
import { accountFixture, secret } from "../../support/accounts.ts";
import { PAD, plugInPad, pressPad, walkTo } from "../../support/pad.ts";
import { openApp } from "../../support/phone.ts";
import { waitForState } from "../../support/wait.ts";
import { checkPage } from "../inbox/check-page.ts";

test("what you own lists each extra, also of a game that left", async ({ page }, info) => {
  const { db, cleanup } = accountFixture(page, info, "844"),
    token = crypto.randomUUID();
  try {
    await db.session.create({ data: { userId: storeId("buyer"), token, expiresAt: new Date("2099-01-01") } });
    await page.context().addCookies([
      {
        name: "rk_session",
        value: encodeURIComponent(token + "." + (await makeSignature(token, secret))),
        url: info.project.use.baseURL!,
        httpOnly: true,
      },
    ]);
    await plugInPad(page);
    await openApp(page, "/me");
    // They own extras and have played no game.
    await waitForState(page.locator('[data-you="home"]'), "empty");
    const row = page.getByRole("button", { name: "What you own" });
    await expect(row).toContainText("2 extras");
    await walkTo(page, row);
    await pressPad(page, PAD.a);
    const owned = page.locator('[data-you="owned"]'),
      rows = owned.locator(".game");
    await waitForState(owned, "ready");
    await expect(page).toHaveURL("/me/owned");
    await expect(rows).toHaveCount(2);
    await expect(rows.nth(0)).toContainText("Frog Island");
    await expect(rows.nth(0)).toContainText("Extra · Test Frog Hop");
    await expect(rows.nth(0)).toContainText("Bought December 6");
    await expect(rows.nth(1)).toContainText("Test Night Lap, not on Ruken any more");
    await expect(rows.nth(1).getByRole("button")).toHaveCount(0);
    await expect(owned).toContainText("Yours on every phone, tablet and computer you sign in on.");
    await checkPage(page);
    await expect(page.getByRole("button", { name: "Play Test Frog Hop" })).toBeVisible();
    await rows
      .nth(0)
      .getByRole("button", { name: /Frog Island/ })
      .press("Enter");
    await expect(page).toHaveURL("/g/test-store-frog");
  } finally {
    await db.session.deleteMany({ where: { token } });
    await cleanup();
  }
});
