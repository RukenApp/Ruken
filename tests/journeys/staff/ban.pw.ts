import { createHmac } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { secret } from "../../support/accounts.ts";
import { PAD, padReachesEverything, plugInPad, pressPad, walkTo } from "../../support/pad.ts";
import { openApp } from "../../support/phone.ts";
import { settingsFixture } from "../../support/settings.ts";
import { cardGivesFocusBack, passStaffDoor, takeOffStaff } from "../../support/staff.ts";
import { pageHasSettled, waitForState } from "../../support/wait.ts";
import { checkPage } from "../inbox/check-page.ts";

const call = (page: Page) => page.locator("[data-account-call]");

test("gone for good waits for a second person", async ({ page }, info) => {
  const checker = await settingsFixture(page, info, "803"),
    { db, id } = checker,
    base = info.project.use.baseURL!;
  const mark = crypto.randomUUID().replaceAll("-", "").slice(0, 23),
    member = "b" + mark,
    lead = "l" + mark;
  const contexts: Awaited<ReturnType<Page["context"]>>[] = [];
  /** Someone else, signed in, with a browser of their own. */
  const other = async (userId: string, name: string) => {
    const token = crypto.randomUUID();
    await db.user.create({
      data: {
        id: userId,
        name,
        email: userId + "@test.ruken.invalid",
        adultOn: new Date("2020-01-01"),
        sessions: { create: { token, expiresAt: new Date(Date.now() + 3600_000) } },
      },
    });
    const context = await page.context().browser()!.newContext({ baseURL: base, viewport: page.viewportSize() });
    contexts.push(context);
    await context.addCookies([
      {
        name: "rk_session",
        url: base,
        value: encodeURIComponent(token + "." + createHmac("sha256", secret).update(token).digest("base64")),
      },
    ]);
    return { token, context };
  };
  try {
    await passStaffDoor(db, page.context(), id, { id: checker.sessionId }, "checker");
    await other(member, "Robin");
    const sam = await other(lead, "Sam");
    await passStaffDoor(db, sam.context, lead, { token: sam.token }, "lead");

    // A Checker asks, with keys alone. It wants a reason and what happened.
    await openApp(page, "/staff/accounts/" + member);
    await pageHasSettled(page);
    await cardGivesFocusBack(page, "Gone for good");
    await page.keyboard.press("Enter");
    const asking = page.getByRole("dialog", { name: "Close Robin's account for good?" }),
      ask = asking.getByRole("button", { name: "Ask for a second yes" });
    await pageHasSettled(page, "dialog[open]");
    await checkPage(page);
    await ask.focus();
    await page.keyboard.press("Enter");
    await expect(asking.getByRole("alert")).toHaveText("Pick a reason first.");
    await asking.getByRole("radio", { name: "Fraud" }).focus();
    await page.keyboard.press("Space");
    await ask.focus();
    await page.keyboard.press("Enter");
    await expect(asking.getByRole("alert")).toHaveText("Say why first.");
    await asking.getByRole("textbox").fill("Three stolen cards.");
    await ask.focus();
    await page.keyboard.press("Enter");
    await waitForState(call(page), "done");
    await expect(page.getByText("We asked for a second yes. Nothing changes until then.")).toBeVisible();
    // Their own ask can be taken back, and not answered.
    const { id: askId } = await db.staffAsk.findFirstOrThrow({ where: { subjectId: member } });
    const mine = page.locator(`[data-ask="${askId}"]`);
    await expect(mine).toContainText("You asked for this, so someone else has to answer.");
    await expect(mine.getByRole("button")).toHaveText(["Take it back"]);
    await page.evaluate(() => scrollTo(0, 0));
    await checkPage(page);
    expect([
      await db.accountHold.count({ where: { userId: member } }),
      await db.session.count({ where: { userId: member } }),
    ]).toEqual([0, 1]);

    // A Lead finds it in Safety and says yes with the pad alone.
    const second = await sam.context.newPage(),
      room = second.locator('[data-staff-room="safety"]'),
      theirs = second.locator(`[data-ask="${askId}"]`);
    await plugInPad(second);
    await openApp(second, "/staff/safety");
    await waitForState(room, "ready");
    await expect(theirs).toContainText("Three stolen cards.");
    await pageHasSettled(second);
    await checkPage(second);
    await padReachesEverything(second);
    await walkTo(second, theirs.getByRole("button", { name: "Yes, close it" }));
    await pressPad(second, PAD.a);
    const sure = second.getByRole("dialog", { name: /^Close .*account for good\?$/ });
    await pageHasSettled(second, "dialog[open]");
    await checkPage(second);
    await walkTo(second, sure.getByRole("button", { name: "Yes, close it" }));
    await pressPad(second, PAD.a);
    await expect(theirs).toHaveCount(0);
    await expect(second.getByRole("status")).toHaveText("Gone for good.");
    await expect(
      room.locator(".tile", { hasText: "Gone for good" }).getByRole("link", { name: /Robin/ }),
    ).toContainText("said yes");
    expect(
      await db.accountHold.findMany({
        where: { userId: member },
        select: { kind: true, reason: true, madeById: true },
      }),
    ).toEqual([{ kind: "for_good", reason: "fraud", madeById: id }]);
    expect(await db.session.count({ where: { userId: member } })).toBe(0);

    // Both people see it on the account, and nothing is left to press there.
    await openApp(page, "/staff/accounts/" + member);
    await expect(call(page)).toContainText("This account is gone for good.");
    await expect(call(page).getByRole("button")).toHaveCount(0);
    await expect(page.locator(".tile", { hasText: "What happened" })).toContainText("asked for a second yes");
  } finally {
    for (const context of contexts) await context.close();
    await db.staffAsk.deleteMany({ where: { subjectId: member } });
    await db.moderationNotice.deleteMany({ where: { userId: member } });
    await db.accountHold.deleteMany({ where: { userId: member } });
    await takeOffStaff(db, lead);
    await db.user.deleteMany({ where: { id: { in: [member, lead] } } });
    await takeOffStaff(db, id);
    await checker.finish();
  }
});

test("an ask to close an account is taken back, and nobody can say yes to it any more", async ({ page }, info) => {
  const checker = await settingsFixture(page, info, "247"),
    { db, id } = checker,
    member = "t" + crypto.randomUUID().replaceAll("-", "").slice(0, 23);
  try {
    await passStaffDoor(db, page.context(), id, { id: checker.sessionId }, "checker");
    await db.user.create({
      data: { id: member, name: "Robin", email: member + "@test.ruken.invalid", adultOn: new Date("2020-01-01") },
    });
    await openApp(page, "/staff/accounts/" + member);
    await page.getByRole("button", { name: "Gone for good", exact: true }).click();
    const asking = page.getByRole("dialog", { name: "Close Robin's account for good?" });
    await asking.getByRole("radio", { name: "Fraud" }).click();
    await asking.getByRole("textbox").fill("Three stolen cards.");
    await asking.getByRole("button", { name: "Ask for a second yes" }).click();
    await waitForState(call(page), "done");
    const { id: askId } = await db.staffAsk.findFirstOrThrow({ where: { subjectId: member } }),
      mine = page.locator(`[data-ask="${askId}"]`);
    await mine.getByRole("button", { name: "Take it back" }).click();
    const sure = page.getByRole("dialog");
    await pageHasSettled(page, "dialog[open]");
    await checkPage(page);
    await sure.getByRole("button", { name: "Take it back" }).click();
    await expect(mine).toHaveCount(0);
    await expect(page.getByText("Taken back. Nothing changed.")).toBeVisible();

    // It is gone for good from the page and from Safety, and it can be asked again.
    await openApp(page, "/staff/accounts/" + member);
    await expect(mine).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Gone for good", exact: true })).toBeVisible();
    await openApp(page, "/staff/safety");
    await expect(page.locator('[data-staff-room="safety"]')).toHaveAttribute("data-state", /^(ready|empty)$/);
    await expect(mine).toHaveCount(0);
    expect(await db.accountHold.count({ where: { userId: member } })).toBe(0);
  } finally {
    await db.staffAsk.deleteMany({ where: { subjectId: member } });
    await db.user.deleteMany({ where: { id: member } });
    await takeOffStaff(db, id);
    await checker.finish();
  }
});
