import { expect, test } from "@playwright/test";
import { player } from "../../support/feed-actions.ts";
import { openApp } from "../../support/phone.ts";
import { passStaffDoor, takeOffStaff } from "../../support/staff.ts";
import { pageHasSettled, waitForState } from "../../support/wait.ts";
import { checkPage } from "./check-page.ts";
import { member } from "./member.ts";

test("a member reads what Ruken decided about them", async ({ page, browser, baseURL }, info) => {
  const { db, userId, screen, finish } = await member(page, info, "890"),
    tag = crypto.randomUUID().slice(0, 8);
  const moderator = await browser.newPage({ baseURL }),
    staff = await player(moderator, info, "892");
  // The database's own id: the record refuses one that looks like a phone number.
  const reported = await db.user.create({
    data: {
      name: "Moss " + tag,
      email: "moss-" + tag + "@test.ruken.invalid",
      makerPage: { create: { name: "Moss " + tag, handle: "moss-" + tag, listed: true } },
    },
  });
  const handle = "reader-" + tag;
  await db.makerPage.create({ data: { userId, name: "Reader", handle, listed: false } });
  await db.pageTakedown.create({
    data: { pageUserId: userId, reason: "copied", byId: "seed-staff-one", at: new Date() },
  });
  try {
    const at = new Date(),
      changedAt = new Date(+at - 1000);
    await db.pageReport.create({
      data: { userId, pageUserId: reported.id, reason: "scam", madeAt: changedAt, changedAt },
    });
    const strike = await db.accountStrike.create({
      data: {
        userId,
        reason: "scam",
        givenById: "seed-staff-one",
        givenAt: changedAt,
        fadesAt: new Date(+at + 86400_000),
      },
    });
    await db.moderationNotice.createMany({
      data: [
        { userId, kind: "strike", reason: "scam", at: changedAt },
        { userId, kind: "page_taken_down", reason: "copied", at: changedAt },
        { userId, kind: "post_hidden", at: changedAt },
        { userId, kind: "message_taken_down", reason: "private_info", at: changedAt },
        // The Studio inbox has this one.
        { userId, kind: "message_report_left_up", studio: true, at: changedAt },
      ],
    });
    await db.staffAssignment.create({ data: { userId: staff.id, role: "moderator" } });
    await passStaffDoor(db, moderator.context(), staff.id, { id: staff.sessionId });
    await openApp(moderator, "/staff/reports/page/moss-" + tag);
    await moderator.getByRole("button", { name: "Leave it up", exact: true }).click();
    await moderator.getByRole("dialog").getByRole("button", { name: "Leave it up", exact: true }).click();
    await waitForState(moderator.locator('[data-staff-room="reports"]'), "done");

    await openApp(page, "/me");
    await page.getByRole("button", { name: "Inbox, 5 new", exact: true }).click();
    await waitForState(screen, "ready");
    const rows = screen.getByRole("listitem");
    await expect(rows).toHaveCount(5);
    const heard = rows.filter({ hasText: "We looked at a page you reported" });
    await expect(heard).toContainText("It doesn't break our rules. Thank you for telling us.");
    // It leads nowhere, and never says which page.
    await expect(heard.locator("a,button")).toHaveCount(0);
    for (const secret of [reported.id, reported.name!, "moss-" + tag])
      expect(await page.content()).not.toContain(secret);
    // The reason comes with a person's decision.
    await expect(rows.filter({ hasText: "We hid something of yours until a person looks" })).not.toContainText("Why");
    await expect(rows.filter({ hasText: "We took down something you wrote" })).toContainText(
      "Why: someone's private info.",
    );
    await expect(screen).not.toContainText("message you reported");
    // A strike is asked about right where they read of it.
    const struck = rows.filter({ has: page.locator('[data-look-again="open"]') }),
      ask = struck.getByRole("button", { name: "Ask us to look again" });
    await expect(struck).toHaveCount(1);
    await expect(ask).toBeVisible();
    await checkPage(page);
    await ask.focus();
    await page.keyboard.press("Enter");
    const card = page.getByRole("dialog", { name: "Ask us to look again" });
    await pageHasSettled(page, "dialog[open]");
    await card.getByRole("textbox").fill("The shop is my own.");
    await card.getByRole("button", { name: "Send" }).focus();
    await page.keyboard.press("Enter");
    await expect(rows.locator('[data-look-again="asked"]')).toContainText("We'll look again.");
    expect(
      await db.appeal.findMany({ where: { userId }, select: { subjectKind: true, subjectId: true, words: true } }),
    ).toEqual([{ subjectKind: "strike", subjectId: strike.id, words: "The shop is my own." }]);

    const mine = rows.filter({ hasText: "Ruken took your page down" }).getByRole("link");
    await expect(mine).toContainText("Why: It pretended to be someone else.");
    await mine.focus();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL("/make/page");
    await expect(page.locator("[data-page-down]")).toContainText("It pretended to be someone else.");
  } finally {
    const both = { in: [userId, reported.id] };
    await db.moderationNotice.deleteMany({ where: { userId: both } });
    await db.appeal.deleteMany({ where: { userId } });
    await db.accountStrike.deleteMany({ where: { userId } });
    await db.pageTakedown.deleteMany({ where: { pageUserId: both } });
    await db.pageReport.deleteMany({ where: { pageUserId: reported.id } });
    await db.makerPage.deleteMany({ where: { userId: both } });
    await db.user.delete({ where: { id: reported.id } });
    await takeOffStaff(db, staff.id);
    await staff.finish();
    await moderator.close();
    await finish();
  }
});
