import { expect, test } from "@playwright/test";
import { player } from "../../support/feed-actions.ts";
import { openApp } from "../../support/phone.ts";
import { waitForState } from "../../support/wait.ts";
import { button, remove, target, top } from "./person.ts";

test("a member reports a page and mutes them too", async ({ page }, info) => {
  const account = await player(page, info, "757");
  try {
    await openApp(page, "/@" + target);
    await button(page, "More").click();
    await page.getByRole("dialog").getByRole("button", { name: "Report this page" }).click();
    await waitForState(page.locator("[data-report]"), "rest");
    await page.getByRole("radio", { name: "It's mean or hateful" }).click();
    await page.getByRole("switch", { name: /Mute Test Player One too/ }).click();
    await button(page, "Send report").click();
    await waitForState(page.locator("[data-report]"), "thanks");
    await expect(page.getByRole("dialog")).toContainText("Test Player One is muted too.");
    await button(page, "Done").click();
    await expect(top(page)).toHaveAttribute("data-relation", "muted");
    expect(await account.db.pageReport.count({ where: { userId: account.id } })).toBe(1);
  } finally {
    await account.db.pageReport.deleteMany({ where: { userId: account.id } });
    await remove(page, "mute");
    await account.finish();
  }
});
