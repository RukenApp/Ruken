import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { accountFixture } from "../support/accounts.ts";
import { openApp } from "../support/phone.ts";
import { player, playing } from "../support/playing.ts";
import { PAD, plugInPad, pressPad } from "../support/pad.ts";
import { waitForState } from "../support/wait.ts";

const game = "/g/test-orbit-hop";
const tide = "/g/test-tide-racer/reviews";
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

async function played(page: Page, info: TestInfo, minutes: number) {
  const member = await player(page);
  const { db } = accountFixture(page, info, "685");
  try {
    const cookie = (await page.context().cookies()).find(c => c.name === "rk_session")!;
    const token = decodeURIComponent(cookie.value).split(".")[0]!;
    const { userId } = await db.session.findUniqueOrThrow({ where: { token } });
    const id = crypto.randomUUID().replaceAll("-", "").slice(0, 22);
    const owner = { userId, gameId: "seed-game-tide", pullId: "seed-pull-tide" };
    const startedAt = new Date(Date.now() - minutes * 60000);
    await db.playPass.create({ data: { ...owner, id, madeAt: startedAt, expiresAt: new Date() } });
    await db.playSession.create({
      data: {
        ...owner,
        id,
        passId: id,
        startedAt,
        basis: "member",
        tokenHash: "a".repeat(64),
        beats: {
          create: Array.from({ length: minutes * 2 }, (_, i) => ({
            receivedAt: new Date(+startedAt + (i + 1) * 30000),
            attentive: true,
          })),
        },
      },
    });
    return { ...member, userId };
  } finally {
    await db.$disconnect();
  }
}

test("a player who played 15 minutes writes a review with stars, changes it, and deletes it at once", async ({
  page,
  browser,
}, info) => {
  const member = await played(page, info, 15);
  const form = page.locator("[data-review-form]");
  const mine = page.locator(".review[data-state=own]");
  try {
    await openApp(page, tide + "/write");
    await waitForState(form, "blank");
    await button(page, "Post my review").click();
    await waitForState(form, "no-stars");
    await page.getByRole("radio", { name: "4 stars" }).press("Space");
    await waitForState(form, "starred");
    const keys: string[] = [];
    await page.route("**/api/games/*/review", route => {
      keys.push(route.request().headers()["idempotency-key"]!);
      return keys.length === 1 ? route.abort() : route.continue();
    });
    await button(page, "Post my review").click();
    await waitForState(form, "failed");
    await button(page, "Try again").click();
    await waitForState(mine, "own");
    expect(keys[0]).toBeTruthy();
    expect(keys[1]).toBe(keys[0]);
    await expect(mine.getByRole("img", { name: "4 of 5 stars" })).toBeVisible();
    await mine.getByRole("button", { name: "Change", exact: true }).click();
    await waitForState(form, "changing");
    const reviewText = "A great finish. " + crypto.randomUUID();
    await page.getByRole("textbox").fill(reviewText);
    await button(page, "Save changes").click();
    await expect(mine).toContainText(reviewText);
    await expect(mine).toContainText("changed");
    const hide = async (hiddenById: string | null) => {
      const { db } = accountFixture(page, info, "685");
      try {
        await db.playerReview.update({
          where: { gameId_userId: { gameId: "seed-game-tide", userId: member.userId } },
          data: { hiddenAt: new Date(), hiddenById, hiddenReason: "other" },
        });
      } finally {
        await db.$disconnect();
      }
      await openApp(page, tide);
    };
    // Our AI hid it and nobody has decided, so it says no more than that.
    await hide(null);
    await expect(mine).toContainText("We're checking this post");
    await expect(page.getByText(reviewText)).toHaveCount(0);
    await expect(page.getByText("Ask us to look again")).toHaveCount(0);
    await hide("seed-staff-one");
    await expect(mine).toContainText("Ruken took this down.");
    await expect(mine).toContainText(reviewText);
    await expect(mine.getByRole("button", { name: "Change", exact: true })).toHaveCount(0);
    const guest = await browser.newPage({ baseURL: info.project.use.baseURL });
    try {
      await openApp(guest, tide);
      await expect(guest.locator("[data-review-list]")).toBeVisible();
      await expect(guest.getByText("Ruken took this down.")).toHaveCount(0);
      await expect(guest.getByText(reviewText)).toHaveCount(0);
    } finally {
      await guest.close();
    }
    await mine.getByText("Delete").click();
    await expect(mine).toHaveCount(0);
    await expect(page.getByText("Your review is deleted")).toBeVisible();
    await openApp(page, tide);
    await expect(mine).toHaveCount(0);
  } finally {
    await member.cleanup();
  }
});

test("a player with nine minutes sees how long is left and cannot write a review", async ({ page }, info) => {
  const member = await played(page, info, 9);
  try {
    await openApp(page, tide + "/write");
    await waitForState(page.locator("[data-review-form]"), "cant-yet");
    await expect(page.getByText(/6 more minutes to go/)).toBeVisible();
    await expect(page.getByRole("radio")).toHaveCount(0);
    await expect(button(page, "Post my review")).toHaveCount(0);
  } finally {
    await member.cleanup();
  }
});

test("the game page shows the score with star bars, sorts all reviews four ways, and counts a Helpful vote once", async ({
  page,
}) => {
  const member = await player(page);
  try {
    await openApp(page, game);
    const tile = page.locator("[data-reviews-tile]");
    await waitForState(tile, "scored");
    await expect(page.locator(".numbers").getByText("3.7")).toBeVisible();
    await expect(tile.locator(".bar")).toHaveText(["5★33%", "4★33%", "3★0%", "2★33%", "1★0%"]);
    await button(page, "All 3 reviews").click();
    await expect(page).toHaveURL(game + "/reviews");
    const list = page.locator("[data-review-list]").filter({ hasText: "Most helpful" });
    await waitForState(list, "ready");
    const foot = list.locator(".foot").first();
    for (const vote of ["yes", "no", "none"]) {
      await foot.getByRole("button", { name: vote === "yes" ? /^Yes/ : /^No/ }).click();
      await waitForState(foot, vote);
      await expect(foot.locator(".chip.on")).toHaveCount(vote === "none" ? 0 : 1);
    }
    for (const [sort, label] of Object.entries({
      newest: "Newest",
      lowest: "Lowest first",
      playtest: "From playtesters",
      helpful: "Most helpful",
    })) {
      await list.getByText(label, { exact: true }).click();
      await expect(list).toHaveAttribute("data-sort", sort);
      await waitForState(list, sort === "playtest" ? "empty" : "ready");
      if (sort === "lowest")
        await expect(list.locator(".review").first().locator(".stars")).toHaveAttribute("data-state", "2");
    }
  } finally {
    await member.cleanup();
  }
});

test("the Play card shows a glance of reviews with Keep playing and opens all reviews", async ({ page }) => {
  await plugInPad(page);
  const member = await player(page);
  try {
    await openApp(page, "/play/test-orbit-hop");
    await playing(page);
    await pressPad(page, PAD.menu);
    await waitForState(page.locator("[data-play-card]"), "open");
    await button(page, "3.7 · 3 reviews").press("Enter");
    const glance = page.locator("[data-reviews-glance]");
    await waitForState(glance, "scored");
    await expect(glance.locator(".review")).toHaveCount(3);
    await expect(glance.locator(".foot, .report")).toHaveCount(0);
    await expect(button(page, "Keep playing")).toBeInViewport();
    await button(page, "All reviews").click();
    await expect(page).toHaveURL(game + "/reviews");
    await expect(glance).toHaveCount(0);
    await waitForState(page.locator("[data-review-list]").filter({ hasText: "Most helpful" }), "ready");
    await button(page, "Keep playing").click();
    await expect(page).toHaveURL("/play/test-orbit-hop");
    await playing(page);
  } finally {
    await member.cleanup();
  }
});

test("a player reports a review and its maker answer separately", async ({ page }) => {
  const member = await player(page);
  try {
    await openApp(page, game + "/reviews");
    const row = page.locator(".review").filter({ hasText: "Thanks for playing!" });
    for (const kind of ["review", "answer"]) {
      await row.locator(kind === "review" ? ".foot .report" : ".answer .report").click();
      const report = page.locator("[data-post-report]");
      await waitForState(report, "rest");
      await page.getByRole("radio", { name: "It's mean or hateful" }).click();
      const path = "/api/reviews/seedrevieworbitone000000/" + (kind === "review" ? "" : "answer/") + "report";
      const sent = page.waitForResponse(response => new URL(response.url()).pathname === path);
      await button(page, "Send report").click();
      expect((await sent).ok()).toBe(true);
      await waitForState(report, "thanks");
      await button(page, "Done").click();
      await expect(report).toHaveCount(0);
    }
  } finally {
    await member.cleanup();
  }
});

test("leaving a slow review sort keeps the late response off the game page", async ({ page }) => {
  await openApp(page, game + "/reviews");
  const held = Promise.withResolvers<void>();
  await page.route("**/reviews?sort=newest", async route => {
    await held.promise;
    await route.continue();
  });
  try {
    await page.getByText("Newest", { exact: true }).click();
    await waitForState(page.locator("[data-review-list]"), "loading");
    await button(page, "Back").click();
    await expect(page).toHaveURL(game);
  } finally {
    held.resolve();
  }
  await waitForState(page.locator("[data-reviews-tile]"), "scored");
  await expect(page.locator("[data-review-list]")).toHaveAttribute("data-sort", "helpful");
});
