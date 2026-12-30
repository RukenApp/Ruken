import { expect, test } from "@playwright/test";
import { player } from "../../support/feed-actions.ts";
import { openApp } from "../../support/phone.ts";
import { waitForState } from "../../support/wait.ts";
import { button, choose, remove, target, top } from "./person.ts";

test("muting hides their posts and can be undone", async ({ page }, info) => {
  const account = await player(page, info, "751");
  const review = "I loved the last jump.";
  const list = page.locator("[data-review-list]").filter({ hasText: "Most helpful" });
  try {
    await choose(page, "Mute");
    await expect(top(page)).toHaveAttribute("data-relation", "muted");
    await expect(page.getByRole("tab", { name: "Reviews" })).toBeVisible();
    await openApp(page, "/g/test-orbit-hop/reviews");
    await waitForState(list, "ready");
    await expect(list).not.toContainText(review);
    await openApp(page, "/@" + target);
    await button(page, "Unmute").click();
    await expect(top(page)).toHaveAttribute("data-relation", "none");
    await openApp(page, "/g/test-orbit-hop/reviews");
    await waitForState(list, "ready");
    await expect(list).toContainText(review);
  } finally {
    await remove(page, "mute");
    await account.finish();
  }
});
