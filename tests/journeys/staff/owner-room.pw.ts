// What the Owner decides alone, from their own two rooms (staff spec, sections 6.2 and 7.3).
import { expect, test } from "@playwright/test";
import { openApp } from "../../support/phone.ts";
import { settingsFixture } from "../../support/settings.ts";
import { endOwner, passAsOwner, passStaffDoor, putOnStaff, takeOffStaff, typeNumbers } from "../../support/staff.ts";
import { inTurn, pageHasSettled, waitForState } from "../../support/wait.ts";
import { checkPage } from "../inbox/check-page.ts";

test("the owner gives someone a room, who then finds it, and takes it back", async ({ page, browser }, info) => {
  // Real accounts have ids of this shape.
  const account = await settingsFixture(page, info, "250", "r" + crypto.randomUUID().replaceAll("-", "").slice(0, 23)),
    { db, id } = account,
    session = crypto.randomUUID(),
    name = "Rosa " + id.slice(0, 8);
  const room = page.locator('[data-staff-room="owner"]'),
    card = page.getByRole("dialog"),
    setUp = room.locator('[data-room="set_up"]');
  const theirs = await browser.newContext({ ...info.project.use }),
    desk = await theirs.newPage();
  try {
    await db.user.update({ where: { id }, data: { name } });
    await putOnStaff(db, id, "checker");
    await theirs.addCookies(await page.context().cookies());
    await passStaffDoor(db, theirs, id, { id: account.sessionId });
    // Set up isn't one of a Checker's rooms.
    const opens = async () => (await desk.request.get("/staff/set-up")).status();
    expect(await opens()).toBe(404);

    await page.context().clearCookies({ name: "rk_session" });
    await passAsOwner(db, page.context(), session);
    await openApp(page, "/staff/owner");
    await waitForState(room, "ready");
    await expect(setUp).not.toContainText(name);
    await setUp.getByRole("button", { name: "Change" }).click();
    await expect(card.getByRole("button", { name: "Change" })).toBeDisabled();
    await card.getByRole("radio", { name }).click();
    await pageHasSettled(page);
    await checkPage(page);
    const give = card.getByRole("button", { name: "Give it to " + name });
    await expect(give).toBeDisabled();
    // Every screen size presses as the same owner, and numbers count once.
    await inTurn(db, "owner-numbers", async () => {
      await typeNumbers(db, page, "seed-staff-owner");
      await give.click();
      await expect(card).toHaveCount(0);
    });
    await expect(page.locator(".toast")).toContainText(`${name} has Set up now. It's in the record.`);
    await expect(setUp).toContainText(name);
    await expect(setUp.getByRole("button", { name: "Change" })).toBeFocused();

    await openApp(desk, "/staff/desk");
    await openApp(desk, "/staff/set-up");
    await waitForState(desk.locator('[data-staff-room="set_up"]'), "ready");

    await setUp.getByRole("button", { name: "Change" }).click();
    await card.getByRole("radio", { name }).click();
    await card.getByRole("button", { name: "Take it back from " + name }).click();
    await expect(page.locator(".toast")).toContainText(`${name} doesn't have Set up any more.`);
    await expect(setUp).not.toContainText(name);
    expect(await opens()).toBe(404);
    expect(
      (
        await db.staffRecord.findMany({ where: { subjectId: id, actorId: "seed-staff-owner" }, orderBy: { at: "asc" } })
      ).map(({ action }) => action),
    ).toEqual(["staff.tick", "staff.untick"]);
  } finally {
    await theirs.close();
    await endOwner(db, session);
    await db.staffTick.deleteMany({ where: { userId: id } });
    await takeOffStaff(db, id);
    await account.finish();
  }
});

test("the owner changes what our AI may cost in a month, and a Lead can't", async ({ page }, info) => {
  const account = await settingsFixture(page, info, "251"),
    { db, id, sessionId } = account,
    session = crypto.randomUUID(),
    headers = { origin: info.project.use.baseURL! };
  const room = page.locator('[data-staff-room="ai"]'),
    card = page.getByRole("dialog"),
    change = room.getByRole("button", { name: "Change the limit" });
  try {
    // The whole site has one limit, so two browsers take turns and it goes back to what it was.
    await inTurn(db, "ai-limit", async () => {
      await passStaffDoor(db, page.context(), id, { id: sessionId }, "lead");
      await openApp(page, "/staff/ai");
      await waitForState(room, "ready");
      await expect(room).toContainText("Only the owner can change the limit.");
      await expect(change).toHaveCount(0);
      const [, limit] = (await room.innerText()).match(/of a \$([\d,.]+) limit/)!,
        was = Math.round(Number(limit!.replaceAll(",", "")) * 100),
        more = was + 100;
      const spent = (cents: number) =>
        new RegExp(` of a \\$${(cents / 100).toFixed(2).replace(".", "\\.").replace("\\.00", "(\\.00)?")} limit`);
      expect((await page.request.put("/api/staff/ai/limit", { headers, data: { cents: more, was } })).status()).toBe(
        404,
      );

      await page.context().clearCookies({ name: "rk_session" });
      await passAsOwner(db, page.context(), session);
      const set = async (typed: number) => {
        await change.click();
        await card.getByRole("textbox", { name: "Monthly limit, in US dollars" }).fill(String(typed / 100));
        await card.getByRole("button", { name: "Save the limit" }).click();
        await expect(card).toHaveCount(0);
        await expect(page.locator(".toast")).toContainText("Saved. It's in the record.");
        await expect(room).toContainText(spent(typed));
      };
      await openApp(page, "/staff/ai");
      await waitForState(room, "ready");
      await change.click();
      await card.getByRole("textbox").fill("lots");
      await card.getByRole("button", { name: "Save the limit" }).click();
      await expect(card).toContainText("Type an amount of money, like 50.");
      await pageHasSettled(page);
      await checkPage(page);
      await page.keyboard.press("Escape");
      await expect(card).toHaveCount(0);
      try {
        await set(more);
        await expect(change).toBeFocused();
        // The Owner's own room says the same.
        await openApp(page, "/staff/owner");
        await expect(page.locator('[data-staff-room="owner"]')).toContainText(spent(more));
        await openApp(page, "/staff/ai");
      } finally {
        await set(was);
      }
      expect(
        await db.staffRecord.count({ where: { action: "ai.limit", actorId: "seed-staff-owner" } }),
      ).toBeGreaterThanOrEqual(2);
    });
  } finally {
    await endOwner(db, session);
    await takeOffStaff(db, id);
    await account.finish();
  }
});
