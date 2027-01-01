import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { PAD, padReachesEverything, plugInPad, pressPad } from "../../support/pad.ts";
import { openApp } from "../../support/phone.ts";
import { settingsFixture } from "../../support/settings.ts";
import { cardGivesFocusBack, endOwner, passAsOwner, passStaffDoor, takeOffStaff } from "../../support/staff.ts";
import { inTurn, pageHasSettled, waitForState } from "../../support/wait.ts";
import { checkPage } from "../inbox/check-page.ts";

const room = (page: Page) => page.locator('[data-staff-room="how"]');
const press = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const card = (page: Page) => page.getByRole("dialog");
const ready = (page: Page) => waitForState(room(page), "ready");

/** Runs a journey on one page of How we do it. Everyone shares the pages, so the journeys beside this one wait their turn. */
async function onPage(
  page: Page,
  info: TestInfo,
  area: string,
  slug: string,
  run: (staff: Awaited<ReturnType<typeof settingsFixture>>) => Promise<void>,
) {
  const staff = await settingsFixture(page, info, area),
    { db } = staff;
  try {
    await inTurn(db, "how " + slug, async () => {
      const { id, body, changedAt, changedById } = await db.staffHowTo.findUniqueOrThrow({ where: { slug } });
      try {
        await run(staff);
      } finally {
        await db.staffHowToSuggestion.deleteMany({ where: { pageId: id } });
        await db.staffHowTo.update({ where: { slug }, data: { body, changedAt, changedById } });
      }
    });
  } finally {
    await takeOffStaff(db, staff.id);
    await db.commandReceipt.deleteMany({ where: { userId: staff.id } });
    await staff.finish();
  }
}

test("a suggested handbook change is taken", async ({ page }, info) => {
  await onPage(page, info, "888", "reports", async ({ db }) => {
    const { id: pageId, body } = await db.staffHowTo.findUniqueOrThrow({ where: { slug: "reports" } });
    const suggest = async (step: string) =>
      db.staffHowToSuggestion.create({
        data: { pageId, body: body + "\n" + step, aiCallId: "call", state: "open", at: new Date() },
      });
    const { id } = await suggest("Not sure? Ask a Lead."),
      session = crypto.randomUUID();
    await page.context().clearCookies({ name: "rk_session" });
    await passAsOwner(db, page.context(), session);
    try {
      await plugInPad(page);
      await openApp(page, "/staff/how");
      await ready(page);
      await press(page, "Reports")
        .or(page.getByRole("radio", { name: "Reports", exact: true }))
        .click();
      await expect(room(page)).toContainText("Suggested change");
      await pageHasSettled(page);
      await checkPage(page);
      await padReachesEverything(page);
      // The first answer is lost on its way back, so the same press is made again and counts once.
      await page.route(
        "**/api/staff/how/*",
        async route => {
          await route.fetch();
          await route.abort();
        },
        { times: 1 },
      );
      await press(page, "Yes, change it").focus();
      await pressPad(page, PAD.a);
      await expect(room(page).getByText("We couldn’t confirm your decision. Try again.")).toBeVisible();
      await expect(press(page, "Yes, change it")).toBeFocused();
      await pressPad(page, PAD.a);
      await expect(page.getByText("Changed. Everyone on staff sees it. It's in the record.")).toBeVisible();
      await expect(page.locator('[data-how="reports"]')).toBeFocused();
      await expect(page.locator('[data-how="reports"]')).toContainText("Not sure? Ask a Lead.");
      await expect(room(page)).not.toContainText("Suggested change");
      expect(await db.staffHowToSuggestion.findUniqueOrThrow({ where: { id } })).toMatchObject({
        state: "taken",
        decidedById: "seed-staff-owner",
      });
      expect(await db.staffHowTo.findUniqueOrThrow({ where: { slug: "reports" } })).toMatchObject({
        body: body + "\nNot sure? Ask a Lead.",
        changedById: "seed-staff-owner",
      });
      // Saying no leaves the page as it is.
      const no = await suggest("Never ask.");
      await openApp(page, "/staff/how/reports");
      await ready(page);
      await press(page, "No, leave it").click();
      await expect(page.getByText("Left as it is. It's in the record.")).toBeVisible();
      await expect(page.locator('[data-how="reports"]')).not.toContainText("Never ask.");
      await openApp(page, "/staff/how/reports");
      await ready(page);
      await expect(room(page)).not.toContainText("Suggested change");
      expect(await db.staffHowToSuggestion.findUniqueOrThrow({ where: { id: no.id } })).toMatchObject({
        state: "left",
      });
    } finally {
      await endOwner(db, session);
    }
  });
});

test("a Lead changes a page by hand, and a Checker only reads it", async ({ page }, info) => {
  await onPage(page, info, "889", "set-up", async ({ db, id, sessionId }) => {
    const { id: pageId } = await db.staffHowTo.findUniqueOrThrow({ where: { slug: "set-up" } });
    await db.staffHowToSuggestion.create({
      data: { pageId, body: "Something else.", aiCallId: "call", state: "open", at: new Date() },
    });
    await passStaffDoor(db, page.context(), id, { id: sessionId }, "lead");
    await plugInPad(page);
    await openApp(page, "/staff/how/set-up");
    await ready(page);
    // Only the owner answers a suggestion.
    await expect(room(page)).toContainText("The owner says yes or no.");
    await expect(press(page, "Yes, change it")).toHaveCount(0);
    await cardGivesFocusBack(page, "Change");
    await press(page, "Change").focus();
    await pressPad(page, PAD.a);
    await pageHasSettled(page, "dialog[open]");
    await checkPage(page);
    await padReachesEverything(page);
    const box = card(page).getByRole("textbox");
    await box.fill(" ");
    await press(page, "Save").click();
    await expect(card(page)).toContainText("Write something first.");
    // Someone else changes the page meanwhile. What was typed stays, and the next press is about the page as it is now.
    await box.fill("Say why.\n\nTell the owner.");
    await db.staffHowTo.update({ where: { slug: "set-up" }, data: { body: "Ask first.", changedAt: new Date() } });
    await press(page, "Save").click();
    await expect(card(page)).toContainText("Someone changed this page meanwhile.");
    await expect(card(page).getByRole("listitem")).toHaveText(["Ask first."]);
    await expect(box).toHaveValue("Say why.\n\nTell the owner.");
    await press(page, "Save").click();
    await expect(card(page)).toHaveCount(0);
    await expect(press(page, "Change")).toBeFocused();
    await expect(page.locator('[data-how="set-up"] li')).toHaveText(["Say why.", "Tell the owner."]);
    expect(
      (await db.staffRecord.findMany({ where: { actorId: id, room: "how" } })).map(({ action, subjectId }) => [
        action,
        subjectId,
      ]),
    ).toEqual([["how.edit", "set-up"]]);

    await db.staffMember.update({ where: { userId: id }, data: { job: "checker" } });
    await openApp(page, "/staff/how/set-up");
    await ready(page);
    await expect(page.locator('[data-how="set-up"] li')).toHaveText(["Say why.", "Tell the owner."]);
    await expect(room(page)).toContainText("If something here is wrong, tell a Lead.");
    await expect(press(page, "Change")).toHaveCount(0);
    await expect(room(page)).not.toContainText("Suggested change");
    await checkPage(page);
  });
});
