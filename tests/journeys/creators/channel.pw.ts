import { expect, test } from "@playwright/test";
import { openApp, pageRoot } from "../../support/phone.ts";
import { studio } from "../../support/studio.ts";
import { inTurn, waitForState } from "../../support/wait.ts";
import { checkPage } from "../inbox/check-page.ts";

test("a creator links their Twitch, keeps it, and unlinks it", async ({ page }, info) => {
  const { db, id: userId, button, finish } = await studio(page, info, "761"),
    streams = page.locator("section[data-channel]");
  try {
    // The pretend Twitch has a few channels for every layout, and one channel belongs to one person at a time.
    await inTurn(db, "fake-channel", async () => {
      try {
        await openApp(page, "/studio/creator/streams");
        await waitForState(streams, "ready");
        await expect(streams).toHaveAttribute("data-channel", "none");
        await checkPage(page);
        await page.getByRole("button", { name: /Link Twitch/ }).click();
        // This one isn't live, so nothing of it reaches the feed that other journeys read.
        await button("rosa_ended").click();
        await waitForState(pageRoot(page), "ready");
        await waitForState(streams, "ready");
        await expect(streams).toHaveAttribute("data-channel", "linked");
        await expect(streams.getByRole("status")).toHaveText("Twitch linked");
        const row = streams.locator('[data-place="twitch"]');
        await expect(row).toContainText("rosa_ended");
        await checkPage(page);
        expect(await db.creatorChannel.findMany({ where: { userId } })).toMatchObject([
          { place: "twitch", name: "rosa_ended", unlinkedAt: null },
        ]);

        await button("Unlink Twitch?").click();
        await waitForState(streams, "confirm");
        await expect(streams.getByRole("heading", { name: "Unlink Twitch?" })).toBeFocused();
        await checkPage(page);
        await button("Keep it linked").click();
        await waitForState(streams, "ready");
        await expect(row).toContainText("rosa_ended");

        // The first try is lost on its way. The channel stays until Ruken has heard.
        await button("Unlink Twitch?").click();
        await page.route("**/api/creators/streams/twitch", route => route.abort("internetdisconnected"), { times: 1 });
        await button("Unlink").click();
        await expect(streams.getByRole("alert")).toHaveText(
          "Twitch didn't unlink. Check your Wi-Fi or data, then try again.",
        );
        expect(await db.creatorChannel.count({ where: { userId, unlinkedAt: null } })).toBe(1);
        await button("Unlink").click();
        await waitForState(streams, "ready");
        await expect(streams).toHaveAttribute("data-channel", "none");
        await expect(streams.getByRole("status")).toHaveText("Twitch unlinked");
        await expect(streams.getByRole("status")).toBeFocused();
        expect(await db.creatorChannel.count({ where: { userId, unlinkedAt: null } })).toBe(0);
      } finally {
        await db.creatorChannel.updateMany({ where: { userId, unlinkedAt: null }, data: { unlinkedAt: new Date() } });
        await db.creatorChannel.deleteMany({ where: { userId } });
      }
    });
  } finally {
    await finish();
  }
});
