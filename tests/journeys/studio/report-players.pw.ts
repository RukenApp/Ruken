import { expect, test } from "@playwright/test";
import { openApp } from "../../support/phone.ts";
import { waitForState } from "../../support/wait.ts";
import { checkPage } from "../inbox/check-page.ts";
import { question } from "./help.ts";

test("a maker reports a review and a talk on their game from the Studio", async ({ page }, info) => {
  const {
    db,
    base: { gameId, userId: writer },
    finish,
  } = await question(page, info, undefined, ["752"]);
  const at = new Date(Date.now() - 60_000),
    post = { userId: writer, gameId, madeAt: at, changedAt: at };
  try {
    const { slug, makerUserId: userId } = await db.game.findUniqueOrThrow({ where: { id: gameId } });
    const review = await db.playerReview.create({
      data: { ...post, stars: 1, playedSeconds: 900, words: "Send me your password." },
    });
    const talk = await db.talk.create({ data: { ...post, title: "Free coins, only today" } });
    const mine = await db.talk.create({ data: { ...post, userId, title: "What should I add next?" } });
    const room = page.locator("[data-social]"),
      panel = page.locator("[data-post-report]"),
      button = (name: string) => page.getByRole("button", { name, exact: true });
    for (const [kind, id] of [
      ["review", review.id],
      ["talk", talk.id],
    ] as const) {
      await openApp(page, `/make/${slug}/${kind}s`);
      await waitForState(room, "ready");
      const flag = page.locator(`[data-${kind}="${id}"]`).getByRole("button", { name: "Report", exact: true });
      await flag.press("Enter");
      await waitForState(panel, "rest");
      await checkPage(page);
      await page.getByRole("radio", { name: "It's a scam or asks for passwords" }).click();
      await button("Send report").click();
      await waitForState(panel, "thanks");
      await button("Done").click();
      await expect(panel).toHaveCount(0);
      await expect(flag).toBeFocused();
    }
    // Nobody reports what they wrote themselves.
    await expect(page.locator(`[data-talk="${mine.id}"]`)).toBeVisible();
    await expect(
      page.locator(`[data-talk="${mine.id}"]`).getByRole("button", { name: "Report", exact: true }),
    ).toHaveCount(0);
    expect(await db.reviewReport.findMany({ where: { userId } })).toMatchObject([
      { reviewId: review.id, reason: "scam" },
    ]);
    expect(await db.talkReport.findMany({ where: { userId } })).toMatchObject([{ talkId: talk.id, reason: "scam" }]);
  } finally {
    await db.reviewReport.deleteMany({ where: { review: { gameId } } });
    await db.talkReport.deleteMany({ where: { talk: { gameId } } });
    await db.playerReview.deleteMany({ where: { gameId } });
    await db.talk.deleteMany({ where: { gameId } });
    await finish();
  }
});
