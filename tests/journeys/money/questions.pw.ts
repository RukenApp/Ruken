import { createHmac } from "node:crypto";
import { expect, test, type Browser, type Page, type TestInfo } from "@playwright/test";
import { accountFixture, secret } from "../../support/accounts.ts";
import { padReachesEverything, plugInPad } from "../../support/pad.ts";
import { openApp } from "../../support/phone.ts";
import { passStaffDoor, takeOffStaff } from "../../support/staff.ts";
import { aStatement } from "../../support/statement.ts";
import { pageHasSettled, waitForState } from "../../support/wait.ts";
import { checkPage } from "../inbox/check-page.ts";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

/** A maker with a statement that is final today, and someone on Money. A statement is never deleted, so the maker stays, with an id of this run. */
async function aMonth(browser: Browser, page: Page, info: TestInfo) {
  const { db, cleanup } = accountFixture(page, info, "817"),
    base = info.project.use.baseURL!,
    newId = () => "q" + crypto.randomUUID().replaceAll("-", "").slice(0, 23);
  const [maker, noor] = [newId(), newId()],
    contexts: Awaited<ReturnType<Browser["newContext"]>>[] = [];
  for (const [id, name] of [
    [maker, "Pixel Fern"],
    [noor, "Noor"],
  ] as const)
    await db.user.create({ data: { id, name, email: id + "@test.ruken.invalid", adultOn: new Date("2020-01-01") } });
  // The seed's months stay as they are: this one is long before anybody paid.
  const period = `${1800 + Math.floor(Math.random() * 100)}-${String(1 + Math.floor(Math.random() * 12)).padStart(2, "0")}`,
    statement = await aStatement(db, { maker, period });
  return {
    db,
    maker,
    statement,
    async on(userId: string, staff = false) {
      const token = crypto.randomUUID(),
        context = await browser.newContext({ ...info.project.use });
      contexts.push(context);
      await db.session.create({ data: { userId, token, expiresAt: new Date(Date.now() + 3600_000) } });
      await context.addCookies([
        {
          name: "rk_session",
          url: base,
          value: encodeURIComponent(token + "." + createHmac("sha256", secret).update(token).digest("base64")),
        },
      ]);
      if (staff) await passStaffDoor(db, context, userId, { token }, "money");
      return context.newPage();
    },
    noor,
    async finish() {
      for (const context of contexts) await context.close();
      await db.statementQuestion.deleteMany({ where: { userId: maker } });
      await db.commandReceipt.deleteMany({ where: { userId: { in: [maker, noor] } } });
      await takeOffStaff(db, noor);
      await db.session.deleteMany({ where: { userId: { in: [maker, noor] } } });
      await db.user.deleteMany({ where: { id: noor } });
      await cleanup();
    },
  };
}

test("a maker asks about a line and reads Ruken's answer", async ({ page, browser }, info) => {
  const { db, maker, noor, statement, on, finish } = await aMonth(browser, page, info),
    path = "/studio/money/statements/" + statement;
  try {
    const [phone, desk] = [await on(maker), await on(noor, true)],
      card = phone.getByRole("dialog", { name: "Ask about this line" });
    await openApp(phone, path);
    await waitForState(phone.locator('[data-statement="ready"]'), "ready");
    await checkPage(phone);
    await button(phone, "Ask about Bring a fan · 4 fans").click();
    await card.getByRole("textbox", { name: "Your question" }).fill("Which month did they pay for?");
    await checkPage(phone);
    await button(phone, "Send").click();
    await expect(card).toHaveCount(0);
    await expect(
      phone.getByRole("status").filter({ hasText: "Sent. A person answers in your Studio inbox." }),
    ).toBeVisible();
    await expect(phone.locator('[data-asked="waiting"]')).toHaveText(
      /You asked: Which month did they pay for\?\s*Asked · waiting for an answer/,
    );
    await expect(button(phone, "Ask about Bring a fan · 4 fans")).toHaveCount(0);
    const { id } = await db.statementQuestion.findFirstOrThrow({ where: { userId: maker } });

    // Someone on Money finds it from their room, reads the statement and answers.
    await plugInPad(desk);
    await openApp(desk, "/staff/money");
    await desk.getByRole("link", { name: /Money questions/ }).click();
    await expect(desk).toHaveURL("/staff/money/questions");
    const asked = desk.locator(`[data-question="${id}"]`);
    await expect(asked).toContainText("Bring a fan · 4 fans");
    await expect(asked).toContainText("Which month did they pay for?");
    await asked.getByText("Open the statement").click();
    await expect(asked).toContainText("$8.80");
    await pageHasSettled(desk);
    await checkPage(desk);
    await padReachesEverything(desk);
    await asked.getByRole("textbox", { name: "Your answer" }).fill("It was their first month.");
    await asked.getByRole("button", { name: "Send the answer" }).click();
    await expect(asked).toHaveCount(0);
    await expect(desk.getByRole("status").filter({ hasText: "Sent." })).toBeVisible();

    // The Studio's home counts the statement and the answer, and the answer's row leads to it.
    await openApp(phone, "/studio");
    await phone.getByRole("link", { name: "2 new in your Studio inbox" }).click();
    const inbox = phone.locator("[data-studio-inbox]");
    await waitForState(inbox, "ready");
    await expect(inbox.getByRole("link", { name: /statement is final/ })).toContainText("Pixel Fern · $7.80");
    await checkPage(phone);
    await inbox.getByRole("link", { name: /Ruken answered your money question/ }).click();
    await expect(phone).toHaveURL(path);
    await expect(phone.locator('[data-asked="answered"]')).toContainText("It was their first month.");
    // They may ask about it again.
    await expect(button(phone, "Ask about Bring a fan · 4 fans")).toBeVisible();
    await checkPage(phone);
    // It is nobody else's.
    expect((await desk.request.get(path)).status()).toBe(404);
    expect(
      await db.staffRecord.findMany({ where: { subjectId: maker }, select: { action: true, actorId: true } }),
    ).toEqual([{ action: "question.answer", actorId: noor }]);
  } finally {
    await finish();
  }
});
