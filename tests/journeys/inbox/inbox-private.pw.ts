import { expect, test } from "@playwright/test";
import { openApp } from "../../support/phone.ts";
import { member } from "./member.ts";

test("a younger member never sees an 18+ game in the inbox or the bell", async ({ page }, info) => {
  const { db, userId, talk, screen, open, finish } = await member(page, info, "769");
  try {
    const id = await talk();
    await db.talk.update({ where: { id }, data: { gameId: "seed-game-night" } });
    await openApp(page);
    await expect(page.getByRole("button", { name: "Inbox, 1 new" })).toBeVisible();
    await db.user.update({ where: { id: userId }, data: { adultOn: new Date(Date.now() + 365 * 86400000) } });
    await openApp(page);
    const bell = page.getByRole("button", { name: "Inbox", exact: true });
    await expect(bell).toBeVisible();
    await expect(bell.locator("[data-state=inbox]")).toHaveCount(0);
    await open("empty");
    await expect(screen.locator("li")).toHaveCount(0);
    await expect(screen).not.toContainText("Test Night");
  } finally {
    await finish();
  }
});
