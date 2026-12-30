import { expect, test } from "@playwright/test";
import { openApp, pageRoot } from "../../support/phone.ts";
import { waitForState } from "../../support/wait.ts";
import { checkPage } from "../inbox/check-page.ts";
import { question } from "./help.ts";

test("a maker adds an achievement, sends it for a check, and retires one that is live", async ({ page }, info) => {
  const {
    db,
    base: { gameId },
    finish,
  } = await question(page, info, undefined, ["909"]);
  const button = (name: string) => page.getByRole("button", { name, exact: true }),
    room = page.locator("[data-achievements-room]"),
    one = page.locator("[data-achievement-screen]");
  const next = async (step: string) => {
    await button("Next").click();
    await expect(page.locator(`[data-achievement-question="${step}"]`)).toBeVisible();
    await waitForState(pageRoot(page), "ready");
    await checkPage(page);
  };
  try {
    const { slug } = await db.game.findUniqueOrThrow({ where: { id: gameId } });
    await openApp(page, "/make/" + slug);
    await page.getByRole("link", { name: /^Achievements/ }).click();
    await waitForState(room, "empty");
    await checkPage(page);
    await button("Add an achievement").click();
    await waitForState(page.locator('[data-achievement-question="name"]'), "blank");
    await waitForState(pageRoot(page), "ready");
    await page.getByRole("textbox").fill("Golden Leaf");
    await expect(page.locator("[data-code]")).toContainText("golden-leaf");
    await checkPage(page);
    await next("how");
    await page.getByRole("textbox").fill("Find every golden leaf in world 2");
    // What they said is kept, and the room says where to go on.
    await button("Finish later").click();
    await waitForState(room, "ready");
    await waitForState(pageRoot(page), "ready");
    await expect(room.locator("[data-listing=draft]")).toContainText("go on from question 3");
    await room.getByRole("link", { name: /Golden Leaf/ }).click();
    await expect(
      page.getByRole("heading", { name: 'Keep "Golden Leaf" secret until a player earns it?' }),
    ).toBeVisible();
    await waitForState(pageRoot(page), "ready");
    await page.getByRole("radio", { name: /Yes, keep it secret/ }).click();
    await checkPage(page);
    await button("Send for a check").click();
    await expect(one.getByRole("heading", { name: "Golden Leaf is waiting for a check" })).toBeVisible();
    await checkPage(page);
    // The code the page gives to copy is the one the server keeps for it.
    const kept = await db.achievementDraft.findFirstOrThrow({ where: { gameId } });
    expect(kept).toMatchObject({
      state: "waiting",
      version: 1,
      code: "golden-leaf",
      description: "Find every golden leaf in world 2",
      hidden: true,
    });
    await expect(one.locator("[data-part=code] .hint")).toHaveText(kept.code);
    await button("Back to Achievements").click();
    await waitForState(room, "ready");
    await expect(room.locator("[data-listing]")).toHaveAttribute("data-listing", "waiting");

    await db.gameAchievement.create({
      data: { gameId, code: "coin-keeper", title: "Coin Keeper", description: "Grab 100 coins", position: 0 },
    });
    await page.reload();
    await waitForState(pageRoot(page), "ready");
    // The line the kit page gives to copy has the code that players can earn now.
    await room.getByRole("link", { name: "How your game tells Ruken" }).click();
    await waitForState(page.locator("[data-kit]"), "ready");
    await waitForState(pageRoot(page), "ready");
    await expect(page.locator("[data-guide=achievements]")).toContainText("1 set up.");
    await expect(page.locator("[data-call=earn] code")).toHaveText('window.ruken?.earn("coin-keeper");');
    await checkPage(page);
    await page.getByRole("link", { name: "Achievements", exact: true }).click();
    await waitForState(room, "ready");
    await waitForState(pageRoot(page), "ready");
    await room.getByRole("link", { name: /Coin Keeper/ }).click();
    await waitForState(one, "ready");
    await waitForState(pageRoot(page), "ready");
    await button("Retire this achievement").click();
    await expect(page.getByRole("dialog")).toContainText("You can't bring it back.");
    await button("Retire it").click();
    await expect(one).toHaveAttribute("data-listing", "retired");
    await expect(one).toContainText("Players who have it keep it");
    await checkPage(page);
    expect(await db.gameAchievement.findFirstOrThrow({ where: { gameId } })).toMatchObject({ retired: true });
    await page.locator("[data-room-top]").getByRole("link", { name: "Achievements", exact: true }).click();
    await waitForState(room, "ready");
    await expect(room.locator("[data-listing=retired]")).toContainText("Coin Keeper");
  } finally {
    await db.achievementDraft.deleteMany({ where: { gameId } });
    await db.gameAchievement.deleteMany({ where: { gameId } });
    await finish();
  }
});
