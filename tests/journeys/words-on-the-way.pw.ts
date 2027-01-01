import { expect, test } from "@playwright/test";
import { words as spanish } from "../../src/lib/words/es.ts";
import { words as help } from "../../src/lib/words/help/es.ts";
import { words as inbox } from "../../src/lib/words/inbox/es.ts";
import { player } from "../support/feed-actions.ts";
import { hold } from "../support/hold.ts";
import { openApp } from "../support/phone.ts";

test.use({ locale: "es-ES" });

test("a second place pressed before the first opens is in the person's language too", async ({ page }, info) => {
  const { finish, id, db } = await player(page, info, "725");
  try {
    await openApp(page, "/me");
    const place = (name: string) => page.locator("nav.menu").getByRole("link", { name, exact: true });
    const studio = await hold(page, "**/studio/__data.json*");
    await place(spanish.menu.studio).click();
    await studio.asked;
    await place(spanish.menu.inbox).click();
    await expect(page).toHaveURL(/\/inbox$/);
    await expect(page.locator("main")).toContainText(inbox.emptyHint);
    // The inbox writes down that it was opened, which mustn't happen while the account is taken away.
    await expect.poll(() => db.inboxState.count({ where: { userId: id } })).toBe(1);
  } finally {
    await finish();
  }
});

test("Help opened from another page is named in the person's language", async ({ page }) => {
  await openApp(page, "/about");
  await page.locator("footer a[href='/help']").first().click();
  await expect(page).toHaveURL(/\/help$/);
  await expect(page).toHaveTitle(help.title + " - Ruken");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(help.title);
});
