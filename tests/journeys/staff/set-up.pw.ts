// What the Owner and a Lead set for everyone (staff spec, sections 7.3 and 7.4). All journeys share one site, so each puts back what it changed.
import { expect, test } from "@playwright/test";
import { openApp } from "../../support/phone.ts";
import { settingsFixture } from "../../support/settings.ts";
import { endOwner, passAsOwner, passStaffDoor, takeOffStaff } from "../../support/staff.ts";
import { inTurn, pageHasSettled, waitForState } from "../../support/wait.ts";
import { checkPage } from "../inbox/check-page.ts";

test("the owner sets away mode", async ({ page }, info) => {
  const account = await settingsFixture(page, info, "809"),
    { db } = account,
    session = crypto.randomUUID();
  const room = page.locator('[data-staff-room="owner"]'),
    card = page.getByRole("dialog"),
    userId = "seed-staff-owner";
  const { name } = await db.user.findUniqueOrThrow({ where: { id: "seed-staff-lead" } });
  // There is one Owner, so two browsers take turns.
  try {
    await inTurn(db, "owner-away", async () => {
      try {
        await db.staffAway.deleteMany({ where: { userId } });
        await passAsOwner(db, page.context(), session);
        await openApp(page, "/staff/owner");
        await waitForState(room, "ready");
        await expect(room).toContainText("What Ruken uses");
        await pageHasSettled(page);
        await checkPage(page);
        await room.getByRole("button", { name: "I'm away", exact: true }).click();
        await expect(card.getByRole("button", { name: "Start my time away" })).toBeDisabled();
        await expect(card.getByRole("status")).toHaveText("Tap the first day, then the day you're back.");
        await card.getByRole("group", { name: "I'm away" }).locator("button:enabled").first().click();
        await card.getByRole("button", { name: "Month after" }).click();
        await card.getByRole("group", { name: "I'm away" }).locator("button:enabled").first().click();
        await card.getByRole("radio", { name }).first().click();
        await checkPage(page);
        await card.getByRole("button", { name: "Start my time away" }).click();
        await expect(card).toHaveCount(0);
        await expect(page.locator(".toast")).toContainText("Away is on. It shows on the Desk.");
        await expect(room.locator('[data-away="on"]')).toContainText(`${name} covers`);
        expect(await db.staffAway.findUniqueOrThrow({ where: { userId } })).toMatchObject({
          coverId: "seed-staff-lead",
        });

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
      }
    });
  } finally {
    await account.finish();
  }
});

// The only switch a journey turns off: the others would stop the journeys beside it.
test("a Lead turns the AI game checker off and on again", async ({ page }, info) => {
  const account = await settingsFixture(page, info, "810"),
    { db, id, sessionId } = account,
    name = "ai_game_check";
  const room = page.locator('[data-staff-room="set_up"]'),
    row = room.locator(`[data-switch="${name}"]`),
    press = row.getByRole("switch"),
    card = page.getByRole("dialog");
  const isOff = async () => !!(await db.staffSwitch.findUnique({ where: { name } }))?.off;
  try {
    await inTurn(db, "ai-game-check", async () => {
      try {
        await passStaffDoor(db, page.context(), id, { id: sessionId }, "lead");
        await openApp(page, "/staff/set-up");
        await waitForState(room, "ready");
        await waitForState(row, "on");
        await pageHasSettled(page);
        await checkPage(page);
        // The switches for new posts are the owner's.
        await expect(room).toContainText("Only the owner can turn these on or off.");
        expect(
          (
            await page.request.put("/api/staff/ai/switches/ai_looks", {
              headers: { origin: info.project.use.baseURL! },
              data: { off: false },
            })
          ).status(),
        ).toBe(404);
        await press.click();
        await waitForState(row, "off-asking");
        await card.getByRole("radio", { name: "Something is broken" }).click();
        await checkPage(page);
        await card.getByRole("button", { name: "Turn it off" }).click();
        await waitForState(row, "off");
        await expect(page.locator(".toast")).toContainText("Off: The AI game checker.");
        await expect(row).toContainText("Something is broken");
        await expect(press).toBeFocused();
        expect(await isOff()).toBe(true);
        // Still off the next time it opens.
        await openApp(page, "/staff/set-up");
        await waitForState(row, "off");
        await press.click();
        await expect(card).toContainText("This one needs only your yes.");
        await card.getByRole("button", { name: "Turn it on" }).click();
        await waitForState(row, "on");
        expect(await isOff()).toBe(false);
        expect(
          (
            await db.staffRecord.findMany({ where: { actorId: id, subjectKind: "switch" }, orderBy: { at: "asc" } })
          ).map(({ action, why }) => [action, why]),
        ).toEqual([
          ["switch.off", "Something is broken"],
          ["switch.on", null],
        ]);
      } finally {
        await db.staffSwitch.updateMany({ where: { name }, data: { off: false } });
        await takeOffStaff(db, id);
      }
    });
  } finally {
    await account.finish();
  }
});
