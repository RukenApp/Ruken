// What the Owner and a Lead set for everyone (staff spec, sections 7.3 and 7.4). All journeys share one site, so each puts back what it changed.
import { expect, test } from "@playwright/test";
import { openApp } from "../../support/phone.ts";
import { settingsFixture } from "../../support/settings.ts";
import { endOwner, passAsOwner } from "../../support/staff.ts";
import { pageHasSettled, waitForState } from "../../support/wait.ts";
import { checkPage } from "../inbox/check-page.ts";

test("the owner sets away mode", async ({ page }, info) => {
  const account = await settingsFixture(page, info, "809"), { db } = account, session = crypto.randomUUID();
  const room = page.locator('[data-staff-room="owner"]'), card = page.getByRole("dialog"), userId = "seed-staff-owner";
  const { name } = await db.user.findUniqueOrThrow({ where: { id: "seed-staff-lead" } });
  // There is one Owner, so two browsers take turns.
  await db.$transaction(async turn => {
    await turn.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended('journey:owner-away', 0))`;
    try {
      await db.staffAway.deleteMany({ where: { userId } });
      await passAsOwner(db, page.context(), session);
      await openApp(page, "/staff/owner");
      await waitForState(room, "ready");
      await expect(room).toContainText("What Ruken uses");
      await pageHasSettled(page);
      await checkPage(page);
      await room.getByRole("button", { name: "I'm away", exact: true }).click();
      await card.getByRole("button", { name: "Turn away on" }).click();
      await expect(card.getByRole("alert")).toHaveText("Tap the first day, then the day you're back.");
      await card.getByRole("group", { name: "I'm away" }).locator("button:enabled").first().click();
      await card.getByRole("button", { name: "Month after" }).click();
      await card.getByRole("group", { name: "I'm away" }).locator("button:enabled").first().click();
      await card.getByRole("radio", { name }).first().click();
      await checkPage(page);
      await card.getByRole("button", { name: "Turn away on" }).click();
      await expect(card).toHaveCount(0);
      await expect(page.locator(".toast")).toContainText("Away is on. It shows on the Desk.");
      await expect(room.locator('[data-away="on"]')).toContainText(`${name} covers`);
      expect(await db.staffAway.findUniqueOrThrow({ where: { userId } })).toMatchObject({ coverId: "seed-staff-lead" });

      await openApp(page, "/staff/desk");
      await expect(page.locator('[data-away="own"]')).toContainText("You're away until ");
      await openApp(page, "/staff/owner");
      await waitForState(room, "ready");
      await room.getByRole("button", { name: "I'm back" }).click();
      await expect(room.locator('[data-away="off"]')).toBeVisible();
      await expect(room.getByRole("button", { name: "I'm away", exact: true })).toBeFocused();
      expect(await db.staffAway.count({ where: { userId } })).toBe(0);
    } finally {
      await db.staffAway.deleteMany({ where: { userId } });
      await endOwner(db, session);
      await account.finish();
    }
  }, { maxWait: 60_000, timeout: 180_000 });
});
