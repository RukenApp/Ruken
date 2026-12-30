import { expect, test } from "@playwright/test";
import { player } from "../../support/feed-actions.ts";
import { waitForState } from "../../support/wait.ts";
import { button, choose, remove, target, top } from "./person.ts";

test("blocking hides each from the other", async ({ page }, info) => {
  const account = await player(page, info, "754");
  const keys: string[] = [];
  await page.route("**/api/people/*/block", route => {
    keys.push(route.request().headers()["idempotency-key"]!);
    return keys.length === 1 ? route.abort() : route.continue();
  });
  try {
    await choose(page, "Block");
    await button(page, "Block").click();
    await waitForState(page.locator("#pmenu"), "failed");
    await expect(top(page)).toHaveAttribute("data-relation", "none");
    await button(page, "Try again").click();
    await expect(top(page)).toHaveAttribute("data-relation", "blocked");
    expect(keys).toEqual([expect.any(String), keys[0]]);
    await expect(page.getByRole("tab")).toHaveCount(0);
    expect((await page.request.get("/api/pages/" + target + "/items?tab=reviews")).status()).toBe(404);
    await button(page, "Report this page").click();
    await waitForState(page.locator("[data-report]"), "rest");
    await page.keyboard.press("Escape");
    await button(page, "Unblock").click();
    await expect(top(page)).toHaveAttribute("data-relation", "none");
    await button(page, "Undo").click();
    await expect(top(page)).toHaveAttribute("data-relation", "blocked");
  } finally {
    await remove(page, "block");
    await account.finish();
  }
});

test("a blocked visitor finds nothing there", async ({ page, browser }, info) => {
  const account = await player(page, info, "755");
  const visitor = await browser.newPage();
  const guest = await player(visitor, info, "756");
  const handle = "fern-" + account.id.slice(0, 8);
  const other = "moss-" + guest.id.slice(0, 8);
  try {
    await account.db.makerPage.createMany({
      data: [
        { userId: account.id, name: "Fern", handle, listed: true },
        { userId: guest.id, name: "Moss", handle: other, listed: true },
      ],
    });
    await choose(page, "Block", other);
    await button(page, "Block").click();
    await expect(top(page)).toHaveAttribute("data-relation", "blocked");
    expect((await visitor.goto("/@" + handle))?.status()).toBe(404);
    await waitForState(top(visitor), "gone");
  } finally {
    await remove(page, "block", other);
    await guest.finish();
    await visitor.close();
    await account.finish();
  }
});
