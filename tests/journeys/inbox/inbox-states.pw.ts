import { expect, test } from "@playwright/test";
import { openApp } from "../../support/phone.ts";
import { pageHasSettled, waitForState } from "../../support/wait.ts";
import { member } from "./member.ts";

test("an empty inbox says so", async ({ page }, info) => {
  const { screen, finish } = await member(page, info, "834");
  try {
    const marks: string[] = [];
    page.on("request", request => {
      if (request.url().endsWith("/api/inbox/seen")) marks.push(request.postDataJSON().asOf);
    });
    await page.addInitScript(() =>
      Object.defineProperty(document, "visibilityState", { configurable: true, value: "hidden" }),
    );
    await openApp(page, "/inbox");
    await waitForState(screen, "empty");
    await pageHasSettled(page);
    expect(marks).toHaveLength(0);
    const mark = page.waitForResponse(response => response.url().endsWith("/api/inbox/seen"));
    await page.evaluate(() => {
      Object.defineProperty(document, "visibilityState", { value: "visible" });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    expect((await mark).status()).toBe(204);
    await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    await pageHasSettled(page);
    expect(marks).toHaveLength(1);
    await expect(screen).toContainText("Nothing here yet");
    await expect(screen.locator("[aria-pressed]")).toHaveCount(0);
  } finally {
    await finish();
  }
});

test("a failed inbox offers Try again", async ({ page }, info) => {
  const { db, userId, screen, finish } = await member(page, info, "835");
  try {
    // Only this viewer's read fails. Postgres can store a date beyond the JS Date range.
    await db.$executeRaw`INSERT INTO "InboxState" ("userId", "seenAt", "changedAt")
      VALUES (${userId}, '290000-01-01'::timestamptz, now())`;
    await openApp(page, "/inbox");
    await waitForState(screen, "failed");
    await expect(screen).toContainText("Your inbox didn't load");
    await db.inboxState.deleteMany({ where: { userId } });
    const mark = page.waitForResponse(response => response.url().endsWith("/api/inbox/seen"));
    await screen.getByRole("button", { name: "Try again" }).click();
    await waitForState(screen, "empty");
    expect((await mark).status()).toBe(204);
  } finally {
    await finish();
  }
});

test("a visitor is asked to sign in", async ({ page }) => {
  expect((await page.request.get("/inbox", { maxRedirects: 0 })).status()).toBe(200);
  for (const [name, path] of [
    ["Sign in", "sign-in"],
    ["Make an account", "sign-up"],
  ] as const) {
    await openApp(page, "/inbox");
    const screen = page.locator("[data-inbox]");
    await waitForState(screen, "signedout");
    await screen.getByRole("button", { name, exact: true }).click();
    await expect(page).toHaveURL("/" + path + "?next=/inbox");
  }
});
