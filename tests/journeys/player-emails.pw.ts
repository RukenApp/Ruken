// "Emails we send" in Settings: every kind starts on, each switch saves by itself and says when it didn't, and the hourly job tells someone once.
import { expect, test } from "@playwright/test";
import { PAD, padTo, plugInPad, pressPad } from "../support/pad.ts";
import { openApp } from "../support/phone.ts";
import { settingsFixture } from "../support/settings.ts";
import { waitForState } from "../support/wait.ts";
import { checkAxe } from "./inbox/check-page.ts";
import { stopToken } from "../../src/features/notices/stop.ts";
import { stopEmailsKey } from "../../src/lib/server/keys.ts";
import { words } from "../../src/lib/words/playernews/en.ts";

test("a player picks what Ruken emails them, is told when it didn't save, and hears once that they got into a playtest", async ({
  page,
  request,
}, info) => {
  const account = await settingsFixture(page, info, "920"),
    { db, id } = account;
  const card = page.locator("[data-player-emails]"),
    one = (kind: keyof typeof words.kinds) => page.getByRole("switch", { name: words.kinds[kind].title });
  const kept = () =>
    db.playerNotices.findUnique({ where: { userId: id }, select: { playtest: true, wishlist: true, follow: true } });
  const run = async () =>
    expect(
      (
        await request.post("/jobs/notices", {
          headers: { authorization: "Bearer local-journeys-only", "content-type": "application/json" },
        })
      ).status(),
    ).toBe(200);
  const toldAt = async () => (await db.playerNotices.findUnique({ where: { userId: id } }))?.toldAt ?? null;
  try {
    await plugInPad(page);
    // No proved address yet, so there is nothing to pick.
    await openApp(page, "/settings");
    const row = page.locator("button.row").filter({ hasText: words.title });
    await expect(page.locator("button.row").first()).toBeVisible();
    await expect(row).toHaveCount(0);
    await openApp(page, "/settings/emails");
    await expect(page).toHaveURL("/settings");

    await db.user.update({ where: { id }, data: { emailVerified: true } });
    await openApp(page, "/settings");
    await expect(row).toContainText(words.count(3));
    await row.click();
    await expect(page).toHaveURL("/settings/emails");
    await waitForState(card, "rest");
    await expect(card).toContainText("•••@test.ruken.invalid");
    await expect(one("playtest")).toBeChecked();
    await expect(one("wishlist")).toBeChecked();
    await expect(one("follow")).toBeChecked();
    await checkAxe(page);

    // With keys. No answer: the switch goes back to what is kept, says so, and the next press tries again.
    await page.route("**/api/notices/player", route => route.abort());
    await one("wishlist").focus();
    await page.keyboard.press("Space");
    await waitForState(card, "failed");
    await expect(page.getByText(words.failed)).toBeVisible();
    await expect(one("wishlist")).toBeChecked();
    await expect(one("wishlist")).toBeFocused();
    expect(await kept()).toBeNull();
    await page.unroute("**/api/notices/player");
    // With a gamepad.
    await padTo(page, one("wishlist"));
    await pressPad(page, PAD.a);
    await waitForState(card, "rest");
    await expect(one("wishlist")).not.toBeChecked();
    expect(await kept()).toEqual({ playtest: true, wishlist: false, follow: true });
    await one("follow").click();
    await waitForState(card, "rest");
    await expect.poll(kept).toEqual({ playtest: true, wishlist: false, follow: false });
    await openApp(page, "/settings");
    await expect(row).toContainText(words.count(1));

    await db.playtester.create({
      data: {
        gameId: "seed-game-soon",
        userId: id,
        state: "in",
        via: "invite",
        decidedAt: new Date(Date.now() - 3600_000),
      },
    });
    await run();
    await expect.poll(toldAt).not.toBeNull();
    const first = await toldAt();
    await run();
    expect(await toldAt()).toEqual(first);

    // Not for anyone under 18.
    await db.user.update({ where: { id }, data: { adultOn: new Date(Date.now() + 86_400_000 * 400) } });
    await openApp(page, "/settings/emails");
    await expect(page).toHaveURL("/settings");
    await expect(row).toHaveCount(0);
  } finally {
    await db.playtester.deleteMany({ where: { userId: id } });
    await db.playerNotices.deleteMany({ where: { userId: id } });
    await db.commandReceipt.deleteMany({ where: { userId: id } });
    await account.finish();
  }
});

test("someone who isn't signed in stops a kind of email from its link, with one press", async ({
  page,
  request,
}, info) => {
  const account = await settingsFixture(page, info, "921"),
    { db, id } = account;
  const link = (side: "player" | "maker") =>
    "/stop-emails/" + stopToken({ userId: id, side }, stopEmailsKey("ruken-synthetic-preview-accounts-only"));
  const box = page.locator("[data-stop-emails]");
  try {
    await page.context().clearCookies();
    await openApp(page, link("player"));
    await waitForState(box, "rest");
    await expect(page.getByRole("heading", { level: 1, name: words.stop.title })).toBeVisible();
    expect(await db.playerNotices.count({ where: { userId: id } })).toBe(0);
    await checkAxe(page);

    // It didn't save, and says so. The next press tries again.
    const press = page.getByRole("button", { name: words.stop.press });
    await page.route("**/api/notices/stop", route => route.abort());
    await press.click();
    await waitForState(box, "failed");
    await expect(page.getByText(words.failed)).toBeVisible();
    await page.unroute("**/api/notices/stop");
    await press.press("Enter");
    await waitForState(box, "done");
    await expect(page.getByRole("heading", { level: 1, name: words.stop.done })).toBeVisible();
    await checkAxe(page);
    expect(
      await db.playerNotices.findUnique({ where: { userId: id }, select: { playtest: true, wishlist: true } }),
    ).toEqual({ playtest: false, wishlist: false });

    // As a mail app does it: a form with no origin and no cookies.
    const call = "/webhooks" + link("maker");
    const answered = await request.post(call, { form: { "List-Unsubscribe": "One-Click" } });
    expect(answered.status()).toBe(200);
    expect((await db.makerNotices.findUnique({ where: { userId: id } }))?.reviews).toBe(false);
    expect((await request.post(call + "x", { form: { "List-Unsubscribe": "One-Click" } })).status()).toBe(404);
    expect((await page.goto(link("player") + "x"))?.status()).toBe(404);
  } finally {
    await db.playerNotices.deleteMany({ where: { userId: id } });
    await db.makerNotices.deleteMany({ where: { userId: id } });
    await account.finish();
  }
});
