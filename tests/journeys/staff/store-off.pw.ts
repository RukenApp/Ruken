// One game's store off and on (store spec, section 8). The game is one that left Ruken, which no other journey buys from.
import { expect, test } from "@playwright/test";
import { openApp } from "../../support/phone.ts";
import { settingsFixture } from "../../support/settings.ts";
import { passStaffDoor, takeOffStaff } from "../../support/staff.ts";
import { inTurn, pageHasSettled } from "../../support/wait.ts";
import { checkPage } from "../inbox/check-page.ts";

test("one game's store is turned off and on", async ({ page }, info) => {
  const account = await settingsFixture(page, info, "811"),
    { db, id, sessionId } = account,
    gameId = "seed-store-lap";
  const store = page.locator("[data-game-store]"),
    card = page.getByRole("dialog"),
    why = "Two people say it never unlocks.";
  try {
    await inTurn(db, "store-off", async () => {
      try {
        await db.gameStoreOff.deleteMany({ where: { gameId } });
        await passStaffDoor(db, page.context(), id, { id: sessionId }, "checker");
        await openApp(page, "/staff/games/test-store-lap");
        await expect(store).toHaveAttribute("data-game-store", "on");
        await pageHasSettled(page);
        await checkPage(page);

        await store.getByRole("button", { name: "Turn its store off" }).click();
        await expect(card).toContainText("Players keep what they bought");
        await checkPage(page);
        await card.getByRole("button", { name: "Turn its store off" }).click();
        await expect(card.getByRole("alert")).toHaveText("Say why first.");
        await expect(card.getByRole("textbox", { name: "Why?" })).toBeFocused();
        await card.getByRole("textbox", { name: "Why?" }).fill(why);
        await card.getByRole("button", { name: "Turn its store off" }).click();
        await expect(card).toHaveCount(0);
        await expect(store).toHaveAttribute("data-game-store", "off");
        await expect(store.getByRole("status")).toContainText(why);
        await expect(store.getByRole("button", { name: "Turn its store on" })).toBeFocused();

        // Still off the next time it opens.
        await openApp(page, "/staff/games/test-store-lap");
        await expect(store).toHaveAttribute("data-game-store", "off");
        await store.getByRole("button", { name: "Turn its store on" }).click();
        await expect(store).toHaveAttribute("data-game-store", "on");
        await expect(store.getByRole("button", { name: "Turn its store off" })).toBeFocused();
        expect(await db.gameStoreOff.count({ where: { gameId } })).toBe(0);
        expect(
          await db.staffRecord.findMany({
            where: { actorId: id, subjectId: gameId },
            orderBy: { at: "asc" },
            select: { action: true, why: true },
          }),
        ).toEqual([
          { action: "game.store_off", why },
          { action: "game.store_on", why: null },
        ]);
      } finally {
        await db.gameStoreOff.deleteMany({ where: { gameId } });
        await takeOffStaff(db, id);
      }
    });
  } finally {
    await account.finish();
  }
});
