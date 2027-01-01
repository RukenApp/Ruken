import { expect, test } from "@playwright/test";
import { layoutProblems } from "../../support/layout.ts";
import { waitForState } from "../../support/wait.ts";
import { actor, beforeRelease, gameId, member } from "./member.ts";

test("a member sees what happened, new first", async ({ page }, info) => {
  const { db, userId, talk, posted, open, screen, finish } = await member(page, info, "831");
  try {
    const talkId = await talk();
    const { madeAt } = posted;
    const { id: reviewId } = await db.playerReview.create({
      data: { gameId, userId, stars: 4, playedSeconds: 900, ...posted },
    });
    await db.reviewAnswer.create({ data: { reviewId, userId: "seed-maker-pixel", words: "Thanks!", ...posted } });
    await db.reviewVote.create({ data: { reviewId, userId: actor, helpful: true, votedAt: madeAt } });
    await db.talkLike.create({ data: { talkId, userId: actor, likedAt: madeAt } });
    await db.makerFollow.create({ data: { followerId: actor, makerId: userId, followedAt: madeAt } });
    await db.playtester.create({
      data: { gameId: "seed-game-soon", userId, state: "in", via: "invite", decidedAt: madeAt },
    });
    await db.wishlist.create({ data: { gameId, userId, addedAt: beforeRelease } });
    await db.gameFollow.create({ data: { userId, gameId, followedAt: beforeRelease } });
    await db.parentAsk.create({
      data: {
        teenUserId: userId,
        askedAt: beforeRelease,
        answeredAt: madeAt,
        answer: "yes",
        phoneHash: "c".repeat(64),
        tokenHash: userId.replaceAll("-", "").repeat(2),
      },
    });
    await db.inboxState.create({ data: { userId, seenAt: new Date(+madeAt - 1), changedAt: madeAt } });
    const marks: string[] = [];
    page.on("request", request => {
      if (request.url().endsWith("/api/inbox/seen")) marks.push(request.postDataJSON().asOf);
    });
    const preload = await page.request.get("/inbox");
    expect(preload.headers()["cache-control"]).toContain("private, no-store");
    expect((await db.inboxState.findUniqueOrThrow({ where: { userId } })).seenAt).toEqual(new Date(+madeAt - 1));
    await open();
    await expect(screen.locator("h2")).toHaveText(["New", "Earlier"]);
    await expect(page.locator("[data-pad-menubar] [aria-current]")).toHaveAttribute("aria-label", "Inbox");
    expect(await layoutProblems(page)).toEqual([]);
    // Each group's heading starts where its rows do.
    for (const group of await screen
      .locator("section")
      .filter({ has: page.locator("ul") })
      .all())
      expect((await group.locator("h2").boundingBox())!.x).toBeCloseTo(
        (await group.locator("li").first().boundingBox())!.x,
        0,
      );
    const groups = screen.locator("ul");
    for (const text of [
      "answered you in a talk",
      "answered your review",
      "liked your review",
      "liked your talk",
      "started following you",
      "You can playtest",
      "Your parent said yes",
    ])
      await expect(groups.first()).toContainText(text);
    await expect(groups.last()).toContainText("is out now");
    await expect(groups.last()).toContainText("has an update");
    expect(marks).toHaveLength(1);
    expect((await db.inboxState.findUniqueOrThrow({ where: { userId } })).seenAt.toISOString()).toBe(marks[0]);
    await open();
    await expect(screen.locator("h2")).toHaveText(["Earlier"]);
  } finally {
    await finish();
  }
});

test("Answers and Games show only their rows", async ({ page }, info) => {
  const { db, userId, talk, open, screen, finish } = await member(page, info, "832");
  try {
    await talk();
    await db.wishlist.create({ data: { gameId, userId, addedAt: beforeRelease } });
    await open();
    for (const name of ["Answers", "Games"]) {
      const chip = screen.getByRole("button", { name, exact: true });
      await chip.click();
      await expect(page).toHaveURL("/inbox?show=" + name.toLowerCase());
      await waitForState(screen, "ready");
      await expect(chip).toBeFocused();
      await expect(chip).toHaveAttribute("aria-pressed", "true");
      await expect(screen.locator("li")).toHaveText([name === "Answers" ? /answered you/ : /is out now/]);
      await expect(screen.locator("[aria-live]")).toHaveText("1 notice shown");
    }
    await page.goBack();
    await expect(screen.locator("li")).toHaveText([/answered you/]);
    await page.reload();
    await expect(screen.locator("li")).toHaveText([/answered you/]);
    await screen.getByRole("button", { name: "Everything" }).click();
    await expect(page).toHaveURL("/inbox");
    await expect(screen.locator("li")).toHaveCount(2);
    await db.talk.deleteMany({ where: { userId } });
    await db.wishlist.deleteMany({ where: { userId } });
    const followerId = crypto.randomUUID();
    await db.user.create({
      data: { id: followerId, name: "Sam", email: followerId + "@test.ruken.invalid", adultOn: new Date("2035-01-01") },
    });
    try {
      await db.makerFollow.create({ data: { followerId, makerId: userId, followedAt: new Date() } });
      for (const [name, message] of [
        ["Answers", "No answers yet"],
        ["Games", "No game news yet"],
      ] as const) {
        await screen.getByRole("button", { name }).click();
        await waitForState(screen, "nomatch");
        await expect(screen).toContainText(message);
      }
      await screen.getByRole("button", { name: "Everything" }).click();
      await waitForState(screen, "ready");
      await expect(screen.locator("li")).toContainText("Sam started following you");
      await expect(screen.locator("li :is(a, button, .line, [role=button])")).toHaveCount(0);
    } finally {
      await db.makerFollow.deleteMany({ where: { followerId } });
      await db.user.delete({ where: { id: followerId } });
    }
  } finally {
    await finish();
  }
});

test("Show more adds the next rows", async ({ page }, info) => {
  const { db, talk, open, screen, finish } = await member(page, info, "833");
  try {
    const talkId = await talk(41);
    await open();
    await expect(screen.locator("li")).toHaveCount(20);
    const now = new Date();
    await db.talkReply.create({ data: { talkId, userId: actor, words: "Later", madeAt: now, changedAt: now } });
    await page.route("**/api/inbox?*", route => route.fulfill({ status: 503 }), { times: 1 });
    const more = screen.getByRole("button", { name: "Show more" });
    await more.click();
    const retry = screen.getByRole("button", { name: "Try again" });
    await waitForState(retry, "failed");
    await expect(screen.locator("li")).toHaveCount(20);
    await retry.click();
    await expect(screen.locator("li a").nth(20)).toBeFocused();
    await waitForState(more, "idle");
    await more.click();
    await expect(screen.locator("li a").nth(40)).toBeFocused();
    await expect(screen.locator(".below")).toHaveText(Array.from({ length: 41 }, (_, i) => "Answer " + i));
    await expect(more).toHaveCount(0);
  } finally {
    await finish();
  }
});
