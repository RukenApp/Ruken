import { expect, test, type Page } from "@playwright/test";
import { layoutProblems } from "../../support/layout.ts";
import { openApp, pageRoot } from "../../support/phone.ts";
import { pageHasSettled, waitForState } from "../../support/wait.ts";
import { actor, member } from "./member.ts";

async function checkPage(page: Page) {
  expect(await layoutProblems(page)).toEqual([]);
  // Run the local axe bundle when supplied, without loading third-party scripts from the network.
  if (process.env.AXE_PATH) {
    await page.addScriptTag({ path: process.env.AXE_PATH });
    const violations = await page.evaluate(async () => {
      const { axe } = window as unknown as { axe: { run(options: { runOnly: string[] }): Promise<{ violations: unknown[] }> } };
      return (await axe.run({ runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] })).violations;
    });
    expect(violations).toEqual([]);
  }
}

test("a switch decides what lights the bell", async ({ page }, info) => {
  await openApp(page, "/inbox/alerts");
  await expect(page).toHaveURL("/sign-in?next=%2Finbox%2Falerts");
  const { db, talk, open, screen, posted, finish } = await member(page, info, "841");
  try {
    const talkId = await talk(0);
    await db.talkLike.create({ data: { talkId, userId: actor, likedAt: posted.madeAt } });
    await openApp(page, "/me");
    await expect(page.getByRole("button", { name: "Inbox", exact: true })).toBeVisible();
    // Let the seen command refresh the menu before navigating away on WebKit.
    const refreshed = page.waitForResponse(response => response.url().includes("/inbox/__data.json"));
    await open();
    await (await refreshed).finished();
    await pageHasSettled(page);
    await expect(screen.locator("li")).toHaveText([/liked your talk/]);
    await screen.getByRole("button", { name: "Alerts" }).click();
    await expect(page).toHaveURL("/inbox/alerts");
    await waitForState(pageRoot(page), "ready");
    const likes = page.getByRole("switch", { name: "Likes and new followers" });
    await expect(likes).not.toBeChecked();
    await checkPage(page);
    // Opening the inbox marked the first like seen. Another like refreshes that same grouped row.
    await db.talkLike.create({ data: { talkId, userId: "seed-member-three", likedAt: new Date() } });
    const bell = page.getByRole("button", { name: "Inbox, 1 new", exact: true });
    const saved = page.waitForResponse("**/api/inbox/alerts");
    await likes.press("Space");
    expect((await saved).status()).toBe(200);
    await expect(likes).toBeFocused();
    await expect(bell.locator("[data-state=inbox]")).toBeVisible();
    await page.reload();
    await waitForState(pageRoot(page), "ready");
    await expect(likes).toBeChecked();
    await expect(bell).toBeVisible();

    const answers = page.getByRole("switch", { name: /Answers to you/ });
    const row = page.locator("[data-alert=answers]");
    const pending = Promise.withResolvers<void>();
    let calls = 0;
    await page.route("**/api/inbox/alerts", async route => {
      calls++;
      await pending.promise;
      await route.fulfill({ status: 503 });
    });
    await answers.press("Space");
    await waitForState(row, "saving");
    await expect(answers).toBeFocused();
    await answers.press("Space");
    await expect(answers).not.toBeChecked();
    await checkPage(page);
    pending.resolve();
    await waitForState(row, "failed");
    await expect(answers).toBeChecked();
    await expect(answers).toBeFocused();
    expect(calls).toBe(1);
    await expect(row.getByRole("status")).toHaveText("That didn't save. Try again.");
    await checkPage(page);
    const seen = page.waitForResponse("**/api/inbox/seen");
    await page.getByRole("button", { name: "Back", exact: true }).click();
    await waitForState(screen, "ready");
    expect((await seen).status()).toBe(204);
    await expect(screen.locator("li")).toHaveText([/2 people liked your talk/]);
  } finally { await finish(); }
});
