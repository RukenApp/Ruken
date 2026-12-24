import { expect, test } from "@playwright/test";
import { openApp } from "../../support/phone.ts";
import { waitForState } from "../../support/wait.ts";
import { checkPage } from "../inbox/check-page.ts";
import { question } from "./help.ts";

test("a maker takes an extra out and puts it back", async ({ page }, info) => {
  const { db, base: { gameId }, finish } = await question(page, info, undefined, ["904"]);
  const button = (name: string) => page.getByRole("button", { name, exact: true }), one = page.locator("[data-extra-screen]"), at = new Date(Date.now() - 60_000);
  try {
    const { slug } = await db.game.findUniqueOrThrow({ where: { id: gameId } });
    await db.gameExtra.create({ data: { gameId, code: "moon-island", kind: "keep", name: "Moon Island", says: "Ten levels on the far side.", priceCents: 299, version: 1, position: 0, acceptedAt: at } });
    await openApp(page, `/make/${slug}/store`);
    const room = page.locator("[data-store-room]");
    await waitForState(room, "ready");
    await expect(room.locator("[data-listing]")).toHaveAttribute("data-listing", "live");
    await checkPage(page);
    await room.getByRole("link", { name: /Moon Island/ }).click();
    await waitForState(one, "ready");
    await expect(one).toContainText("$2.99 · You get about $1.82");
    await checkPage(page);

    const takeOut = async () => {
      await button("Take it out of the store").click();
      await expect(page.getByRole("dialog")).toContainText("Nobody new can buy it. You can put it back any time.");
      await button("Take it out").click();
      await expect(one).toHaveAttribute("data-listing", "out");
      expect((await db.gameExtra.findFirstOrThrow({ where: { gameId } })).offAt).not.toBeNull();
    };
    await takeOut();
    await expect(page.getByRole("status").filter({ hasText: "Moon Island is out of the store." })).toBeVisible();
    await button("Undo").click();
    await expect(one).toHaveAttribute("data-listing", "live");
    await takeOut();
    await button("Put it back in the store").click();
    await expect(one).toHaveAttribute("data-listing", "live");
    // Back goes to the room, which says the same.
    await one.getByRole("link", { name: "Store", exact: true }).click();
    await waitForState(room, "ready");
    await expect(room.locator("[data-listing]")).toHaveAttribute("data-listing", "live");
    expect((await db.gameExtra.findFirstOrThrow({ where: { gameId } })).offAt).toBeNull();
  } finally {
    await db.extraDraft.deleteMany({ where: { gameId } });
    await db.gameExtra.deleteMany({ where: { gameId } });
    await finish();
  }
});
