// The Help room's other presses (staff.html #chat1): a chat is taken, handed to Money, closed without an answer and opened again, and
// the person who asked reads each of them. tests/journeys/ask-ruken.pw.ts has the answer itself.
import { expect, test, type Page } from "@playwright/test";
import { words } from "../../../src/lib/words/helpchat/en.ts";
import { words as desk } from "../../../src/lib/words/helpdesk/en.ts";
import { openApp } from "../../support/phone.ts";
import { settingsFixture } from "../../support/settings.ts";
import { passStaffDoor, takeOffStaff } from "../../support/staff.ts";
import { pageHasSettled, waitForState } from "../../support/wait.ts";
import { checkPage } from "../inbox/check-page.ts";

const press = (page: Page, name: string) => page.getByRole("button", { name, exact: true }).click();

test("a chat is taken, handed to Money, closed and opened again, and the person who asked can tell", async ({
  page,
  browser,
}, info) => {
  const member = await settingsFixture(page, info, "234"),
    { db } = member;
  /** Someone else on staff, in a browser of their own. */
  const onStaff = async (area: string, name: string, job: "help" | "money") => {
    const context = await browser.newContext(info.project.use),
      screen = await context.newPage(),
      account = await settingsFixture(screen, info, area);
    await db.user.update({ where: { id: account.id }, data: { name: name + " Field" } });
    await passStaffDoor(db, context, account.id, { id: account.sessionId }, job);
    return {
      id: account.id,
      screen,
      room: screen.locator('[data-staff-room="help"]'),
      /** The chat's row in one of the room's lists. */
      row: async (list: "nobody" | "mine", id: string) => {
        await openApp(screen, "/staff/help" + (list === "mine" ? "?show=mine" : ""));
        await expect(screen.locator('[data-staff-room="help"]')).toHaveAttribute("data-state", /^(ready|empty)$/);
        return screen.locator(`a[href="/staff/help/${id}"]`);
      },
      async finish() {
        await db.commandReceipt.deleteMany({ where: { userId: account.id } });
        await takeOffStaff(db, account.id);
        await account.finish();
        await context.close();
      },
    };
  };
  const jo = await onStaff("235", "Jo", "help"),
    // A name of their own in each run, as every Money person has a button on the chat.
    called = "Pat" + crypto.randomUUID().replace(/[^a-f]/g, ""),
    pat = await onStaff("236", called, "money");
  const chat = page.locator("[data-ruken-chat]");
  try {
    await openApp(page, "/inbox/ruken");
    await waitForState(chat, "writing");
    await page.getByRole("textbox", { name: words.write }).fill("Where is my payout?");
    await press(page, words.send);
    await waitForState(chat, "waiting");
    const { id } = await db.rukenChat.findFirstOrThrow({ where: { userId: member.id } });

    // Taken, it is under Mine and not under Nobody's, and the person who asked reads who has it.
    await (await jo.row("nobody", id)).click();
    await waitForState(jo.room, "waiting");
    await press(jo.screen, desk.take);
    await expect(jo.screen.getByText(desk.took)).toBeVisible();
    await expect(jo.screen.getByRole("button", { name: desk.take, exact: true })).toHaveCount(0);
    await expect(await jo.row("nobody", id)).toHaveCount(0);
    await expect(await jo.row("mine", id)).toContainText(desk.takenYou);
    await openApp(page, "/inbox/ruken/" + id);
    await expect(page.getByText(words.has("Jo"))).toBeVisible();

    // Handed on, it leaves one person's list for the other's.
    await (await jo.row("mine", id)).click();
    await waitForState(jo.room, "waiting");
    await press(jo.screen, desk.money(called));
    await expect(jo.screen.getByText(desk.handed(called))).toBeVisible();
    await expect(await jo.row("mine", id)).toHaveCount(0);
    await (await pat.row("mine", id)).click();
    await waitForState(pat.room, "waiting");

    // Closed without an answer, which asks first.
    await press(pat.screen, desk.close);
    const sure = pat.screen.getByRole("dialog", { name: desk.closeSure });
    await expect(sure).toContainText(desk.closeLine);
    await pageHasSettled(pat.screen, "dialog[open]");
    await checkPage(pat.screen);
    await sure.getByRole("button", { name: desk.close, exact: true }).click();
    await waitForState(pat.room, "closed");
    await openApp(page, "/inbox/ruken/" + id);
    await waitForState(chat, "done");
    await expect(page.getByText(words.closed)).toBeVisible();

    // And opened again, it waits for the one who opened it.
    await openApp(pat.screen, "/staff/help/" + id);
    await waitForState(pat.room, "closed");
    await press(pat.screen, desk.again);
    await waitForState(pat.room, "waiting");
    await expect(await pat.row("mine", id)).toContainText(desk.takenYou);
    await openApp(page, "/inbox/ruken/" + id);
    await waitForState(chat, "waiting");
    await expect(page.getByText(words.has(called))).toBeVisible();
  } finally {
    await db.rukenChat.deleteMany({ where: { userId: member.id } });
    await db.inboxState.deleteMany({ where: { userId: member.id } });
    await jo.finish();
    await pat.finish();
    await member.finish();
  }
});
