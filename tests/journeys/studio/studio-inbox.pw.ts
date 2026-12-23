import { expect, test, type Page } from "@playwright/test";
import { openApp } from "../../support/phone.ts";
import { waitForState } from "../../support/wait.ts";
import { checkPage } from "../inbox/check-page.ts";
import { member } from "../inbox/member.ts";
import { question } from "./help.ts";

/** Opens the inbox and waits until what was seen is saved: a save still on its way would outlive the account. */
async function seen(page: Page, open: () => Promise<unknown>, state = "ready") {
  const mark = page.waitForResponse(r => r.url().endsWith("/api/inbox/seen") && r.request().postDataJSON().studio);
  await open();
  await waitForState(page.locator("[data-studio-inbox]"), state);
  expect((await mark).status()).toBe(204);
}

test("a maker finds what needs them", async ({ page }, info) => {
  const { db, base, finish } = await question(page, info);
  try {
    await db.helpThread.createMany({ data: Array.from({ length: 21 }, () => ({ ...base, state: "fixed" as const, fixedAt: base.madeAt })) });
    await openApp(page, "/studio");
    await waitForState(page.locator("#home"), "ready");
    const inbox = page.locator("[data-studio-inbox]");
    await seen(page, () => page.getByRole("link", { name: "22 new in your Studio inbox" }).click());
    await checkPage(page);
    await seen(page, () => inbox.getByText("News", { exact: true }).click());
    await expect(page).toHaveURL("/make/inbox?show=news");
    await inbox.getByText("Show more").click();
    await expect(inbox.getByRole("link")).toHaveCount(21);
    await inbox.getByRole("link").first().click();
    await waitForState(page.locator("[data-help-answer]"), "closed");
    await expect(page.getByRole("textbox")).toHaveCount(0);
    await seen(page, () => page.getByText("Back to Studio inbox").click());
    await seen(page, () => inbox.getByText("Needs you").click());
    await expect(page).toHaveURL("/make/inbox?show=needs");
    await expect(inbox.getByRole("link")).toHaveCount(1);
    await inbox.getByText("Answer", { exact: true }).click();
    await waitForState(page.locator("[data-help-answer]"), "ready");
    await expect(page.getByText("My last level is missing.")).toBeVisible();
    await checkPage(page);
    await openApp(page, "/studio");
    await expect(page.getByText("1 new in your Studio inbox")).toBeVisible();
  } finally { await finish(); }
});

test("a maker reads what Ruken decided in the Studio inbox", async ({ page }, info) => {
  const { db, userId, finish } = await member(page, info, "891"), at = new Date(Date.now() - 60_000);
  try {
    await db.moderationNotice.createMany({ data: [
      { userId, kind: "message_report_taken_down", studio: true, at }, { userId, kind: "appeal_kept", studio: true, at },
      { userId, kind: "strike", reason: "scam", at },
    ] });
    await openApp(page, "/studio");
    const inbox = page.locator("[data-studio-inbox]");
    await seen(page, () => page.getByRole("link", { name: "2 new in your Studio inbox" }).click());
    for (const text of ["We looked at a message you reported. It's down.", "We looked again. Our call stands."])
      await expect(inbox.getByText(text, { exact: true })).toBeVisible();
    await expect(inbox).toContainText("1 minute ago");
    // Their own warning is for their own inbox.
    await expect(inbox).not.toContainText("warning");
    await expect(inbox.locator("[data-state=new]")).toHaveCount(2);
    await checkPage(page);
    await seen(page, () => inbox.getByText("Needs you").click(), "nomatch");
    await expect(inbox).not.toContainText("We looked");
    await expect.poll(async () => (await db.inboxState.findUnique({ where: { userId } }))?.studioSeenAt.getTime()).toBeGreaterThan(+at);
    await seen(page, () => openApp(page, "/make/inbox"));
    await expect(inbox.locator("[data-state=rest]")).toHaveCount(2);
  } finally {
    await db.moderationNotice.deleteMany({ where: { userId } });
    await finish();
  }
});
