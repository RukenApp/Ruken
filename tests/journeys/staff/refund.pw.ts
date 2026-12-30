import { createHmac } from "node:crypto";
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { secret } from "../../support/accounts.ts";
import { PAD, padReachesEverything, plugInPad, pressPad, walkTo } from "../../support/pad.ts";
import { openApp } from "../../support/phone.ts";
import { twoPayments } from "../../support/charges.ts";
import { settingsFixture } from "../../support/settings.ts";
import { cardGivesFocusBack, passStaffDoor, takeOffStaff } from "../../support/staff.ts";
import { pageHasSettled, waitForState } from "../../support/wait.ts";
import { checkPage } from "../inbox/check-page.ts";

const tile = (page: Page) => page.locator("[data-refund]");
const opener = (page: Page) => tile(page).getByRole("button", { name: "Refund last payment" });

/** Someone on Help, and a member with two payments. Payments are only ever added, so the member stays, with an id of this run. */
async function helper(page: Page, info: TestInfo, area: string) {
  const staff = await settingsFixture(page, info, area),
    { db, id } = staff;
  await passStaffDoor(db, page.context(), id, { id: staff.sessionId }, "help");
  const mark = crypto.randomUUID().replaceAll("-", "").slice(0, 23),
    member = "r" + mark,
    money = "m" + mark,
    base = info.project.use.baseURL!;
  const contexts: ReturnType<Page["context"]>[] = [];
  await db.user.create({ data: { id: member, name: "Robin", email: member + "@test.ruken.invalid" } });
  await db.membershipCharge.createMany({ data: twoPayments(member) });
  return {
    db,
    id,
    member,
    money,
    /** Someone on Money, with a browser of their own. */
    async onMoney() {
      const token = crypto.randomUUID();
      await db.user.create({
        data: {
          id: money,
          name: "Noor",
          email: money + "@test.ruken.invalid",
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
      await passStaffDoor(db, context, money, { token }, "money");
      return context.newPage();
    },
    lines: () =>
      db.staffRecord.findMany({
        where: { subjectId: member, action: { startsWith: "refund." } },
        orderBy: { at: "asc" },
        select: { action: true, why: true, doneAlone: true },
      }),
    async finish() {
      for (const context of contexts) await context.close();
      await db.staffAsk.deleteMany({ where: { subjectId: member } });
      await db.commandReceipt.deleteMany({ where: { userId: { in: [id, member, money] } } });
      await takeOffStaff(db, money);
      await db.user.deleteMany({ where: { id: money } });
      await takeOffStaff(db, id);
      await staff.finish();
    },
  };
}

test("Help refunds one payment alone", async ({ page }, info) => {
  const { db, member, lines, finish } = await helper(page, info, "842");
  const card = page.getByRole("dialog", { name: "Refund $9.99 to Robin?" }),
    refund = card.getByRole("button", { name: "Refund $9.99" });
  try {
    await plugInPad(page);
    await openApp(page, "/staff/accounts/" + member);
    await expect(tile(page)).toContainText("$9.99");
    await pageHasSettled(page);
    await checkPage(page);
    await padReachesEverything(page);
    await cardGivesFocusBack(page, "Refund last payment");

    // Keys alone, and it asks for a reason first.
    await page.keyboard.press("Enter");
    await waitForState(tile(page), "asking");
    await pageHasSettled(page, "dialog[open]");
    await checkPage(page);
    await refund.focus();
    await page.keyboard.press("Enter");
    await expect(card.getByRole("alert")).toHaveText("Pick a reason first.");
    await expect(card.getByRole("radio", { name: "Charged twice" })).toBeInViewport();
    await card.getByRole("radio", { name: "Charged twice" }).focus();
    await page.keyboard.press("Space");
    await expect(card.getByRole("alert")).toHaveCount(0);
    // The refund arrives and its answer is lost: pressing again is still one refund.
    await page.route(
      "**/refund",
      async route => {
        await route.fetch();
        await route.abort();
      },
      { times: 1 },
    );
    await refund.focus();
    await page.keyboard.press("Enter");
    await waitForState(tile(page), "failed");
    await page.keyboard.press("Enter");
    await waitForState(tile(page), "done");
    await expect(page.getByText("Refunded $9.99.")).toBeVisible();
    await expect(opener(page)).toBeFocused();
    await expect(tile(page)).toContainText("Last refund:");
    expect(await lines()).toEqual([{ action: "refund.done", why: "Charged twice", doneAlone: false }]);
    expect(await db.staffAsk.count({ where: { subjectId: member } })).toBe(0);
    await checkPage(page);
  } finally {
    await finish();
  }
});

test("a second refund asks Money", async ({ page }, info) => {
  const { db, id, member, money, onMoney, lines, finish } = await helper(page, info, "843");
  const card = page.getByRole("dialog", { name: "Ask Money to refund Robin?" });
  try {
    await db.staffRecord.create({
      data: {
        at: new Date(),
        actor: "person",
        actorId: id,
        job: "help",
        action: "refund.done",
        room: "find",
        subjectKind: "account",
        subjectId: member,
      },
    });
    await plugInPad(page);
    await openApp(page, "/staff/accounts/" + member);
    await pageHasSettled(page);
    // The pad alone.
    await walkTo(page, opener(page));
    await pressPad(page, PAD.a);
    await waitForState(tile(page), "asking");
    await pageHasSettled(page, "dialog[open]");
    await expect(card).toContainText("Nothing is refunded until Money says yes.");
    await checkPage(page);
    await walkTo(page, card.getByRole("radio", { name: "They asked in a help chat" }));
    await pressPad(page, PAD.a);
    await walkTo(page, card.getByRole("button", { name: "Ask Money" }));
    await pressPad(page, PAD.a);
    await waitForState(tile(page), "done");
    // The button went while the ask waits, so the focus is on the tile it was in.
    await expect(opener(page)).toHaveCount(0);
    await expect(tile(page)).toBeFocused();
    await expect(tile(page)).toContainText("We asked Money. The answer shows here.");
    expect(
      await db.staffAsk.findMany({
        where: { subjectId: member },
        select: { kind: true, why: true, askedById: true, answer: true },
      }),
    ).toEqual([{ kind: "refund", why: "They asked in a help chat", askedById: id, answer: null }]);
    expect((await lines()).map(({ action }) => action)).toEqual(["refund.done", "refund.ask"]);

    // It still waits for whoever opens the account next.
    await openApp(page, "/staff/accounts/" + member);
    await expect(tile(page)).toContainText("We asked Money. The answer shows here.");
    await expect(page.locator(".tile", { hasText: "What happened" })).toContainText(
      "asked for a second yes: refund Robin",
    );
    const { id: askId } = await db.staffAsk.findFirstOrThrow({ where: { subjectId: member } }),
      mine = page.locator(`[data-ask="${askId}"]`);
    await expect(mine).toContainText("You asked for this, so someone else has to answer.");
    await expect(mine.getByRole("button")).toHaveText(["Take it back"]);
    await checkPage(page);

    // Money has no Safety room, so it waits on their Desk.
    const second = await onMoney(),
      theirs = second.locator(`[data-ask="${askId}"]`);
    await plugInPad(second);
    await openApp(second, "/staff/desk");
    await waitForState(second.locator('[data-staff-room="desk"]'), "ready");
    await expect(theirs).toContainText("refund $9.99 to Robin?");
    await expect(theirs).toContainText("They asked in a help chat");
    await pageHasSettled(second);
    await checkPage(second);
    await walkTo(second, theirs.getByRole("button", { name: "Yes, refund it" }));
    await pressPad(second, PAD.a);
    const sure = second.getByRole("dialog", { name: "Sure?" });
    await pageHasSettled(second, "dialog[open]");
    await checkPage(second);
    await walkTo(second, sure.getByRole("button", { name: "Yes, refund it" }));
    await pressPad(second, PAD.a);
    await expect(theirs).toHaveCount(0);
    await expect(second.getByRole("status")).toHaveText("Refunded $9.99.");
    expect(
      await db.staffAsk.findMany({ where: { subjectId: member }, select: { answer: true, answeredById: true } }),
    ).toEqual([{ answer: "yes", answeredById: money }]);
    expect((await lines()).at(-1)).toEqual({
      action: "refund.done",
      why: "They asked in a help chat",
      doneAlone: false,
    });

    // The ask is gone from the account, which can be refunded again.
    await openApp(page, "/staff/accounts/" + member);
    await expect(mine).toHaveCount(0);
    await expect(opener(page)).toBeVisible();
  } finally {
    await finish();
  }
});
