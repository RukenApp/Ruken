// No connection (spec slice 1, edge case "slow or failed network"): with the network gone the frame shows the No
// connection card, Try again while it is still gone says so, and Try again with the network back returns to ready.
import { expect, test } from "@playwright/test";
import { words } from "../../src/lib/words/en.ts";
import { openApp, pageRoot } from "../support/phone.ts";
import { waitForState } from "../support/wait.ts";

test("with the network gone the frame says No connection, and Try again brings it back", async ({ page, context }) => {
  await openApp(page);
  await context.setOffline(true);
  await waitForState(pageRoot(page), "offline");
  const card = page.getByRole("alert");
  await expect(card.getByRole("heading", { name: words.noConnection.title })).toBeVisible();

  await card.getByRole("button", { name: words.common.tryAgain }).click();
  await waitForState(card, "still");
  await expect(card.getByText(words.noConnection.still)).toBeVisible();

  await context.setOffline(false);
  await card.getByRole("button", { name: words.common.tryAgain }).click();
  await waitForState(pageRoot(page), "ready");
  await expect(page.getByRole("alert")).toHaveCount(0);
});
