// Ask us to look again (staff spec, sections 4.3 and 7.8): a paused person asks once, and someone else looks.
import { createHmac } from "node:crypto";
import { expect, test } from "@playwright/test";
import { secret } from "../../support/accounts.ts";
import { PAD, padReachesEverything, plugInPad, pressPad, walkTo } from "../../support/pad.ts";
import { openApp } from "../../support/phone.ts";
import { settingsFixture } from "../../support/settings.ts";
import { passStaffDoor, takeOffStaff } from "../../support/staff.ts";
import { pageHasSettled, waitForState } from "../../support/wait.ts";
import { checkPage } from "../inbox/check-page.ts";

test("a different person looks again", async ({ page }, info) => {
  const staff = await settingsFixture(page, info, "914"), { db, id } = staff, base = info.project.use.baseURL!;
  const member = "b" + crypto.randomUUID().replaceAll("-", "").slice(0, 23), token = crypto.randomUUID(), fromAt = new Date();
  const until = new Date(fromAt.getTime() + 7 * 86400_000), context = await page.context().browser()!.newContext({ baseURL: base, viewport: page.viewportSize() });
  try {
    await passStaffDoor(db, page.context(), id, { id: staff.sessionId }, "lead");
    await db.user.create({ data: { id: member, name: "Robin", email: member + "@test.ruken.invalid", adultOn: new Date("2020-01-01"),
      sessions: { create: { token, expiresAt: new Date(Date.now() + 3600_000) } } } });
    await db.accountHold.create({ data: { userId: member, kind: "days", reason: "scam", fromAt, until, madeById: "seed-staff-one" } });
    await context.addCookies([{ name: "rk_session", url: base, value: encodeURIComponent(token + "." + createHmac("sha256", secret).update(token).digest("base64")) }]);

    // The paused page says until when, and the pad alone opens the ask.
    const them = await context.newPage(), held = them.locator("[data-held]"), ask = held.getByRole("button", { name: "Ask us to look again" });
    await plugInPad(them);
    await openApp(them, "/held");
    await expect(held).toContainText(`Until ${new Intl.DateTimeFormat("en", { timeZone: "America/Chicago", dateStyle: "long" }).format(until)}.`);
    await expect(ask).toBeVisible();
    await pageHasSettled(them);
    await checkPage(them);
    await padReachesEverything(them);
    await walkTo(them, ask);
    await pressPad(them, PAD.a);
    const asking = them.getByRole("dialog", { name: "Ask us to look again" }), send = asking.getByRole("button", { name: "Send" });
    await waitForState(held, "asking");
    await pageHasSettled(them, "dialog[open]");
    await checkPage(them);
    await expect(send).toBeDisabled();
    await asking.getByRole("textbox").fill("I shared my own shop, not a scam.");
    await send.focus();
    await them.keyboard.press("Enter");
    await waitForState(held, "asked");
    await expect(held.getByRole("status")).toHaveText("We'll look again. We'll tell you soon.");
    await expect(held.getByRole("status")).toBeFocused();
    // Once, however often they open the page or send it.
    await openApp(them, "/held");
    await waitForState(held, "asked");
    await expect(ask).toHaveCount(0);
    const again = await them.request.post("/api/appeals", { headers: { origin: base }, data: { kind: "hold", words: "Please." } });
    expect([again.status(), await db.appeal.count({ where: { userId: member } })]).toEqual([409, 1]);

    // A Lead who didn't make the first call finds it from Reports, with keys.
    const { id: appeal } = await db.appeal.findFirstOrThrow({ where: { userId: member } }), one = page.locator(`[data-look="${appeal}"]`);
    await openApp(page, "/staff/reports");
    await page.getByRole("link", { name: "Asks to look again" }).focus();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL("/staff/reports/look-again");
    await expect(one).toContainText("I shared my own shop, not a scam.");
    await expect(one).toContainText("so your answer is the last one.");
    await pageHasSettled(page);
    await checkPage(page);
    const opener = one.getByRole("button", { name: "Change the call" }), card = page.getByRole("dialog", { name: "Change the first call?" });
    await opener.focus();
    await expect(opener).toBeInViewport({ ratio: 1 });
    await page.keyboard.press("Enter");
    await pageHasSettled(page, "dialog[open]");
    await checkPage(page);
    const change = card.getByRole("button", { name: "Change the call" });
    await change.focus();
    await page.keyboard.press("Enter");
    await expect(card.getByRole("alert")).toHaveText("Say why first.");
    await card.getByRole("textbox").fill("The shop is their own.");
    await change.focus();
    await page.keyboard.press("Enter");
    await expect(one).toHaveCount(0);
    await expect(page.getByRole("status")).toHaveText("Changed. We told them.");
    await expect(page.getByRole("status")).toBeFocused();
    expect(await db.staffRecord.findMany({ where: { subjectId: member }, select: { action: true, actorId: true, why: true, doneAlone: true } }))
      .toEqual([{ action: "appeal.change", actorId: id, why: "The shop is their own.", doneAlone: false }]);

    // Their account is back without signing in again, and their inbox says so.
    await openApp(them, "/inbox");
    await expect(them).toHaveURL("/inbox");
    await expect(them.getByText("We looked again and changed our call")).toBeVisible();
    // The page writes down that they saw it a moment later, and their account can't go before that.
    await expect.poll(() => db.inboxState.count({ where: { userId: member } })).toBe(1);
  } finally {
    await context.close();
    // Each of these holds on to its account, so it goes first.
    for (const rows of [db.appeal, db.accountHold, db.moderationNotice, db.inboxState]) await (rows as typeof db.appeal).deleteMany({ where: { userId: member } });
    await db.user.deleteMany({ where: { id: member } });
    await takeOffStaff(db, id);
    await staff.finish();
  }
});
