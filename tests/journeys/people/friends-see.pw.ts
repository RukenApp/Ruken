import { expect, test } from "@playwright/test";
import { played } from "../../support/activity.ts";
import { player } from "../../support/feed-actions.ts";
import { PAD, plugInPad, pressPad } from "../../support/pad.ts";
import { LAYOUTS, type Layout, openApp, tabKey } from "../../support/phone.ts";
import { pageHasSettled, waitForState } from "../../support/wait.ts";
import { checkAxe, checkPage } from "../inbox/check-page.ts";

test("a friend sees what you are playing and each switch hides its line", async ({ page, browser }, info) => {
  const owner = await player(page, info, "773");
  const layout = info.project.name.split(" ")[1] as Layout;
  const reader = await browser.newPage({ baseURL: info.project.use.baseURL, ...LAYOUTS[layout] });
  const friend = await player(reader, info, "774");
  const { id, db } = owner;
  const handle = "fern-" + id.slice(0, 8);
  const activity = reader.getByRole("region", { name: "What friends see" });
  const card = page.locator("[data-friends-see]");
  const switches = card.getByRole("switch");
  async function checkCard() {
    // The native modal makes the menu behind it inert. Check each switch on the active layer.
    await expect(page.locator("dialog:modal [data-friends-see]")).toBeVisible();
    await pageHasSettled(page, "[data-friends-see]");
    await checkAxe(page);
    for (const control of await switches.all()) await control.click({ trial: true });
  }
  const now = new Date();
  try {
    await db.makerPage.create({ data: { userId: id, name: "Fern", handle, listed: true } });
    await db.makerFollow.createMany({
      data: [
        { followerId: id, makerId: friend.id, followedAt: now },
        { followerId: friend.id, makerId: id, followedAt: now },
      ],
    });
    await played(db, id, "seed-game-orbit", now, now);
    await played(db, id, "seed-game-moss", new Date(+now - 3600000));
    await db.playerAchievement.create({
      data: { userId: id, earnedAt: now, achievementId: "seed-achievement-testorbit2-first" },
    });
    const visit = async () => {
      await openApp(reader, "/@" + handle);
      await waitForState(reader.locator("[data-maker-page]"), "ready");
    };
    await visit();
    await expect(activity.getByRole("link")).toHaveText([
      /Playing now\s*Test Orbit Hop/,
      /Played this week\s*Test Mossy Maze/,
      /Just earned\s*First light, in Test Orbit Hop/,
    ]);
    await checkPage(reader);
    await plugInPad(page);
    // Set before the page opens: a busy Chromium page can send a request past a route set just before it.
    const gate = Promise.withResolvers<void>();
    await page.route(
      "**/api/people/friends-see",
      async route => {
        await gate.promise;
        await route.fulfill({ status: 429 });
      },
      { times: 1 },
    );
    await openApp(page, "/settings");
    await page.getByRole("button", { name: "What friends see" }).click();
    await waitForState(card, "rest");
    await checkCard();
    const first = switches.first();
    for (let i = 0; i < 7 && !(await first.evaluate(el => el === document.activeElement)); i++)
      await page.keyboard.press(tabKey(page));
    await expect(first).toBeFocused();
    await page.keyboard.press("Space");
    await waitForState(card, "saving");
    await expect(first).not.toBeChecked();
    gate.resolve();
    await waitForState(card, "failed");
    await expect(first).toBeChecked();
    await expect(card.getByRole("alert")).toHaveText("That didn't save. Check your Wi‑Fi or data, then try again.");
    await checkCard();
    for (const [index, label] of ["Playing now", "Played this week", "Just earned"].entries()) {
      if (index) {
        await openApp(page, "/settings/friends");
        await waitForState(card, "rest");
      }
      const control = switches.nth(index);
      if (index === 1) {
        for (let i = 0; i < 8 && !(await control.evaluate(el => el === document.activeElement)); i++)
          await pressPad(page, PAD.down);
        await expect(control).toBeFocused();
        await pressPad(page, PAD.a);
      } else await control.click();
      await expect(control).not.toBeChecked();
      await waitForState(card, "rest");
      await visit();
      await expect(activity.getByText(label, { exact: true })).toHaveCount(0);
      if (index < 2) await expect(activity.getByText("Just earned")).toBeVisible();
    }
    await expect(activity).toHaveCount(0);
  } finally {
    await db.makerFollow.deleteMany({ where: { followerId: id } });
    await reader.close();
    await friend.finish();
    // Play history is append-only. Revoke the session and release the phone until the database is dropped.
    await db.session.deleteMany({ where: { userId: id } });
    await db.user.update({ where: { id }, data: { phoneNumber: null, phoneNumberVerified: false } });
    await db.$disconnect();
  }
});
