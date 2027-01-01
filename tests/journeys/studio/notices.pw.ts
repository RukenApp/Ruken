// "What we tell you about" in the Studio: each switch saves by itself, says when it didn't, and works with keys and a gamepad.
import { expect, test } from "@playwright/test";
import { PAD, padTo, plugInPad, pressPad } from "../../support/pad.ts";
import { openApp } from "../../support/phone.ts";
import { settingsFixture } from "../../support/settings.ts";
import { waitForState } from "../../support/wait.ts";
import { checkClear, checkPage } from "../inbox/check-page.ts";

test("a maker picks what Ruken emails them, is told when it didn't save, and finds it as they left it", async ({
  page,
}, info) => {
  const fixture = await settingsFixture(page, info, "910"),
    { db, id } = fixture;
  try {
    const key = Array.from(
      crypto.getRandomValues(new Uint8Array(10)),
      byte => "abcdefghijklmnopqrstuvwxyz"[byte % 26],
    ).join("");
    await db.game.create({ data: { publicId: key, slug: "told-" + key, makerUserId: id, name: "Moss Runner" } });
    await plugInPad(page);
    // No proved address yet, so there is nowhere to send it.
    await openApp(page, "/studio/notices");
    await waitForState(page.locator("section[data-notices]"), "none");
    await checkPage(page);
    await page.getByRole("button", { name: "Add my email" }).click();
    await expect(page).toHaveURL("/settings/email");
    await db.user.update({ where: { id }, data: { emailVerified: true } });
    await openApp(page, "/studio");
    await page.locator("[data-notices=row]").click();
    await expect(page).toHaveURL("/studio/notices");
    const room = page.locator("section[data-notices]"),
      one = (name: string) => page.getByRole("switch", { name });
    await waitForState(room, "ready");
    await expect(room).toContainText(id.slice(0, 2) + "•••@test.ruken.invalid");
    await expect(room.getByRole("switch")).toHaveCount(7);
    await expect(one("New talks")).not.toBeChecked();
    await checkPage(page);
    const kept = () => db.makerNotices.findUnique({ where: { userId: id }, select: { talks: true, reviews: true } });

    // With keys.
    await one("New talks").focus();
    await page.keyboard.press("Space");
    await waitForState(room, "ready");
    await expect(one("New talks")).toBeChecked();
    await expect(one("New talks")).toBeFocused();
    expect(await kept()).toEqual({ talks: true, reviews: true });

    // No answer: the switch goes back to what is kept, says so, and the next press tries again.
    await page.route("**/api/notices", route => route.abort());
    await one("New reviews").press("Enter");
    await waitForState(room, "failed");
    await expect(one("New reviews")).toBeChecked();
    await expect(one("New reviews")).toBeFocused();
    await expect(room.locator("[data-notice=reviews]").getByRole("alert")).toContainText("didn't save");
    await checkPage(page);
    expect(await kept()).toEqual({ talks: true, reviews: true });
    await page.unroute("**/api/notices");
    // With a gamepad.
    await padTo(page, one("New reviews"));
    await pressPad(page, PAD.a);
    await waitForState(room, "ready");
    await expect(one("New reviews")).not.toBeChecked();
    expect(await kept()).toEqual({ talks: true, reviews: false });
    await openApp(page, "/studio/notices");
    await expect(one("New reviews")).not.toBeChecked();
    await expect(one("New talks")).toBeChecked();
    await checkClear(page);

    // Not for anyone under 18.
    await db.user.update({ where: { id }, data: { adultOn: new Date(Date.now() + 86_400_000 * 400) } });
    await openApp(page, "/studio/notices");
    await expect(page).toHaveURL("/studio");
    await expect(page.locator("[data-notices=row]")).toHaveCount(0);
  } finally {
    await db.game.deleteMany({ where: { makerUserId: id } });
    await db.makerNotices.deleteMany({ where: { userId: id } });
    await db.commandReceipt.deleteMany({ where: { userId: id } });
    await fixture.finish();
  }
});
