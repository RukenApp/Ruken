import { expect, test } from "@playwright/test";
import { openApp } from "../../support/phone.ts";
import { waitForState } from "../../support/wait.ts";
import { checkPage } from "./check-page.ts";
import { member } from "./member.ts";

test("a talk sent to a friend lands in their inbox", async ({ page, browser }, info) => {
  const friend = await member(page, info, "873");
  const author = await browser.newPage({
    baseURL: info.project.use.baseURL,
    viewport: page.viewportSize(),
    hasTouch: info.project.use.hasTouch,
    isMobile: info.project.use.isMobile,
  });
  const sender = await member(author, info, "874");
  const { db, userId, posted } = sender;
  try {
    await db.makerPage.createMany({
      data: [userId, friend.userId].map((id, i) => ({
        userId: id,
        name: i ? "Lee" : "Dana",
        handle: "pal-" + id.slice(0, 8),
        listed: true,
      })),
    });
    await db.makerFollow.createMany({
      data: [
        { followerId: userId, makerId: friend.userId, followedAt: posted.madeAt },
        { followerId: friend.userId, makerId: userId, followedAt: posted.madeAt },
      ],
    });
    const path = "/g/test-orbit-hop/talks/" + (await sender.talk(0));
    const thread = author.locator("[data-talk-thread]");
    await openApp(author, path);
    await waitForState(thread, "no-replies");
    const button = (name: string) => author.getByRole("button", { name, exact: true });
    await button("Share").click();
    const card = author.locator("dialog .share");
    await waitForState(card, "nobody");
    await expect(
      card.getByText("Pick one friend or more. They'll see it in their inbox.", { exact: true }),
    ).toBeVisible();
    await expect(card).not.toContainText("Your turn");
    await button("Lee").click();
    await button("Send to Lee").click();
    await waitForState(card, "sent");
    await button("Undo").click();
    await waitForState(card, "undone");
    expect(await db.talkSend.count({ where: { fromId: userId } })).toBe(0);
    await button("Send to Lee").click();
    await waitForState(card, "sent");

    await openApp(page, "/feed");
    const bell = page.getByRole("button", { name: "Inbox, 1 new", exact: true });
    await expect(bell.locator("[data-state=inbox]")).toBeVisible();
    await bell.click();
    await expect(page).toHaveURL("/inbox");
    await waitForState(friend.screen, "ready");
    const row = friend.screen.getByRole("link", { name: /Dana sent you a talk/ });
    await expect(row).toContainText('Test Orbit Hop · "The last jump"');
    await checkPage(page);
    await row.click();
    await expect(page).toHaveURL(path);
    await waitForState(page.locator("[data-talk-thread]"), "no-replies");
    await openApp(page, "/feed");
    const tab = page.getByRole("tab", { name: "Your turn" });
    await expect(tab).not.toHaveAttribute("data-new");
    await tab.click();
    await waitForState(page.locator('[data-tab="your-turn"]'), "empty");
    await expect(page.locator("[data-slug]")).toHaveCount(0);
  } finally {
    await author.close();
    await sender.finish();
    await friend.finish();
  }
});
