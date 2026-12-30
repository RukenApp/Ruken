import { expect, test, type Browser, type Page, type TestInfo } from "@playwright/test";
import { player } from "../../support/feed-actions.ts";
import { openApp } from "../../support/phone.ts";
import { passStaffDoor, takeOffStaff } from "../../support/staff.ts";
import { waitForState } from "../../support/wait.ts";
import { checkPage } from "../inbox/check-page.ts";
import { question } from "./help.ts";

/** A question on a maker's game, its player, and someone on staff, each with a page of their own. */
async function meet(page: Page, browser: Browser, info: TestInfo, areas: [string, string, string]) {
  const baseURL = info.project.use.baseURL!,
    reader = await browser.newPage({ baseURL }),
    moderator = await browser.newPage({ baseURL });
  const asked = await question(page, info, reader, [areas[0], areas[1]]),
    { db, base, thread } = asked,
    writer = asked.player!.userId;
  const staff = await player(moderator, info, areas[2]);
  await passStaffDoor(db, moderator.context(), staff.id, { id: staff.sessionId });
  const { id: message } = await db.helpMessage.findFirstOrThrow({ where: { threadId: thread.id } });
  const { makerUserId: maker } = await db.game.findUniqueOrThrow({ where: { id: base.gameId } });
  return {
    db,
    base,
    thread,
    message,
    maker,
    writer,
    reader,
    moderator,
    async finish() {
      await db.moderationNotice.deleteMany({ where: { userId: { in: [maker, writer] } } });
      // The inbox may still be saving what was seen, so nothing is left open.
      await reader.close();
      await asked.finish();
      await takeOffStaff(db, staff.id);
      await staff.finish();
      await moderator.close();
    },
  };
}

test("a maker reports a player's message", async ({ page, browser }, info) => {
  const { db, thread, message, maker, writer, reader, moderator, finish } = await meet(page, browser, info, [
    "893",
    "894",
    "895",
  ]);
  const dialog = page.getByRole("dialog"),
    answer = page.locator("[data-help-answer]");
  try {
    await openApp(page, "/make/inbox/help/" + thread.id);
    await waitForState(answer, "ready");
    const opener = answer.getByRole("button", { name: "Report this message", exact: true });
    await opener.click();
    await waitForState(answer, "report");
    // Closing it gives the focus back.
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect(opener).toBeFocused();
    await opener.click();
    await dialog.getByRole("radio", { name: "It asks for my password or money" }).click();
    await dialog.getByRole("textbox").fill("Please look");
    // The answer to the first try is lost, so it is sent again, and it is one report.
    const keys: string[] = [];
    await page.route("**/messages/*/report", async route => {
      keys.push(route.request().headers()["idempotency-key"]!);
      if (keys.length > 1) return route.continue();
      expect((await route.fetch()).status()).toBe(200);
      return route.abort();
    });
    await dialog.getByRole("button", { name: "Send report", exact: true }).click();
    await expect(dialog.getByRole("alert")).toBeInViewport({ ratio: 1 });
    await dialog.getByRole("button", { name: "Try again", exact: true }).click();
    await waitForState(answer, "reported");
    expect(keys).toEqual([keys[0], keys[0]]);
    await expect(dialog.getByRole("status")).toHaveText(
      "Someone at Ruken will look at it. We'll tell you in your Studio inbox.",
    );
    await dialog.getByRole("button", { name: "Done", exact: true }).click();
    await waitForState(answer, "ready");
    expect(await db.helpReport.count({ where: { messageId: message, userId: maker } })).toBe(1);

    await openApp(moderator, "/staff/reports/help/" + message);
    const staffCase = moderator.locator("[data-help-case]");
    await waitForState(staffCase, "ready");
    await expect(staffCase.getByRole("heading", { level: 1 })).toHaveText("A player's message · Moon Jump");
    await expect(staffCase).toContainText("Please look");
    // It never says who reported it.
    for (const secret of ["Moon Studio", maker]) expect(await moderator.content()).not.toContain(secret);
    await checkPage(moderator);
    await staffCase.getByRole("button", { name: "Take it down", exact: true }).click();
    const picker = moderator.getByRole("dialog");
    await picker.getByRole("radio", { name: "It asks for my password or money" }).click();
    await picker.getByRole("button", { name: "Take it down", exact: true }).click();
    await waitForState(staffCase, "decided");
    await expect(staffCase.getByRole("status")).toBeFocused();
    await expect(staffCase.getByRole("status")).toHaveText(
      "Taken down. We told the player why, and the maker, who reported it.",
    );

    // The maker can't read it any more. Its writer can, and hears why.
    await openApp(page, "/make/inbox/help/" + thread.id);
    await expect(answer).toContainText("This message was taken down.");
    await expect(answer).not.toContainText("My last level is missing.");
    await expect(opener).toHaveCount(0);
    await openApp(reader, "/inbox/help/" + thread.id);
    const asked = reader.locator("[data-help-thread]");
    await waitForState(asked, "sent");
    await expect(asked).toContainText("This message was taken down.");
    await expect(asked).toContainText("My last level is missing.");
    // It was all they wrote, so nothing says the maker will answer. They can still add more.
    await expect(asked).not.toContainText("We'll tell you in your inbox when they answer.");
    await expect(asked.getByRole("button", { name: "Add more", exact: true })).toBeVisible();
    const mark = reader.waitForResponse(response => response.url().endsWith("/api/inbox/seen"));
    await openApp(reader, "/inbox");
    await expect(
      reader.locator("[data-inbox] li").filter({ hasText: "We took down something you wrote" }),
    ).toContainText("Why: a scam or a bad link.");
    expect((await mark).status()).toBe(204);
    expect(await db.reportOutcome.count({ where: { userId: { in: [maker, writer] } } })).toBe(0);
  } finally {
    await finish();
  }
});

test("the maker hears in the Studio inbox", async ({ page, browser }, info) => {
  const { db, message, maker, reader, moderator, finish } = await meet(page, browser, info, ["896", "897", "898"]);
  try {
    const at = new Date();
    await db.helpReport.create({
      data: { userId: maker, messageId: message, reason: "spam", madeAt: at, changedAt: at },
    });
    await openApp(moderator, "/staff/reports/help/" + message);
    const staffCase = moderator.locator("[data-help-case]");
    await waitForState(staffCase, "ready");
    await staffCase.getByRole("button", { name: "Leave it up", exact: true }).click();
    await waitForState(staffCase, "decided");
    await expect(staffCase.getByRole("status")).toHaveText("Left up. We told the maker, who reported it.");

    const mark = page.waitForResponse(response => response.url().endsWith("/api/inbox/seen"));
    await openApp(page, "/make/inbox");
    const inbox = page.locator("[data-studio-inbox]");
    await waitForState(inbox, "ready");
    expect((await mark).status()).toBe(204);
    await expect(inbox.locator("[data-news]")).toContainText(
      "We looked at a message you reported. It doesn't break our rules. Thank you for telling us.",
    );
    // The question still needs an answer, and comes first.
    await expect(inbox.getByRole("link")).toContainText("My last level is missing.");
    await checkPage(page);
    // It isn't in the maker's own inbox, and the player hears nothing.
    for (const who of [page, reader]) {
      const seen = who.waitForResponse(response => response.url().endsWith("/api/inbox/seen"));
      await openApp(who, "/inbox");
      await waitForState(who.locator("[data-inbox]"), "empty");
      expect((await seen).status()).toBe(204);
    }
  } finally {
    await finish();
  }
});
