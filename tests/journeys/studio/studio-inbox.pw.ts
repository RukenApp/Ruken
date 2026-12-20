import { expect, test } from "@playwright/test";
import { openApp } from "../../support/phone.ts";
import { waitForState } from "../../support/wait.ts";
import { checkPage } from "../inbox/check-page.ts";
import { question } from "./help.ts";

test("a maker finds what needs them", async ({ page }, info) => {
  const { db, base, finish } = await question(page, info);
  try {
    await db.helpThread.createMany({ data: Array.from({ length: 21 }, () => ({ ...base, state: "fixed" as const, fixedAt: base.madeAt })) });
    await openApp(page, "/studio");
    await waitForState(page.locator("#home"), "ready");
    const mark = page.waitForResponse(r => r.url().endsWith("/api/inbox/seen") && r.request().postDataJSON().studio);
    await page.getByRole("link", { name: "22 new in your Studio inbox" }).click();
    const inbox = page.locator("[data-studio-inbox]");
    await waitForState(inbox, "ready");
    expect((await mark).status()).toBe(204);
    await checkPage(page);
    await inbox.getByText("News", { exact: true }).click();
    await expect(page).toHaveURL("/make/inbox?show=news");
    await inbox.getByText("Show more").click();
    await expect(inbox.getByRole("link")).toHaveCount(21);
    await inbox.getByRole("link").first().click();
    await waitForState(page.locator("[data-help-answer]"), "closed");
    await expect(page.getByRole("textbox")).toHaveCount(0);
    await page.getByText("Back to Studio inbox").click();
    await inbox.getByText("Needs you").click();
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
