import { expect, test } from "@playwright/test";
import { words } from "../../../src/lib/words/inbox/en.ts";
import { waitForState } from "../../support/wait.ts";
import { actor, beforeRelease, gameId, member } from "./member.ts";

test("each notice leads to what it is about, and Back returns to the inbox", async ({ page }, info) => {
  const { db, userId, talk, posted, open, screen, finish } = await member(page, info, "846");
  const { madeAt } = posted;
  try {
    const talkId = await talk();
    const { id: reviewId } = await db.playerReview.create({
      data: { gameId, userId, stars: 4, playedSeconds: 900, ...posted },
    });
    await db.reviewAnswer.create({ data: { reviewId, userId: "seed-maker-pixel", words: "Thanks!", ...posted } });
    await db.makerFollow.create({ data: { followerId: actor, makerId: userId, followedAt: madeAt } });
    await db.playtester.create({
      data: { gameId: "seed-game-soon", userId, state: "in", via: "invite", decidedAt: madeAt },
    });
    await db.gameFollow.create({ data: { userId, gameId, followedAt: beforeRelease } });
    await db.parentAsk.create({
      data: {
        teenUserId: userId,
        askedAt: beforeRelease,
        answeredAt: madeAt,
        answer: "yes",
        phoneHash: "e".repeat(64),
        tokenHash: userId.replaceAll("-", "").repeat(2),
      },
    });
    await open();
    for (const [title, to] of [
      [words.talkReply("Test Player Two"), "/g/test-orbit-hop/talks/" + talkId],
      [words.reviewAnswer("Test Maker Pixel"), "/g/test-orbit-hop/reviews"],
      [words.follower("Test Player Two"), "/@test-player-two"],
      [words.playtest("Test Solar Hop"), "/g/test-soon"],
      [words.update("Test Orbit Hop"), "/g/test-orbit-hop/updates"],
      [words.parentAgreed, "/me/feed"],
    ] as const) {
      const there = page.waitForResponse(response => new URL(response.url()).pathname.startsWith(to));
      await screen.locator("li a").filter({ hasText: title }).first().click();
      expect((await there).status()).toBe(200);
      await expect(page).toHaveURL(to);
      await expect(screen).toHaveCount(0);
      await expect(page.getByRole("heading").first()).toBeVisible();
      // Coming back marks it read. That is waited for, so none is on its way when the account goes.
      const mark = page.waitForResponse(response => response.url().endsWith("/api/inbox/seen"));
      await page.goBack();
      await waitForState(screen, "ready");
      expect((await mark).status()).toBe(204);
    }
  } finally {
    await db.parentAsk.deleteMany({ where: { teenUserId: userId } });
    await finish();
  }
});
