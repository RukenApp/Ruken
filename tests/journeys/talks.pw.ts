import { expect, test, type Page } from "@playwright/test";
import { player } from "../support/feed-actions.ts";
import { PAD, plugInPad, pressPad } from "../support/pad.ts";
import { openApp } from "../support/phone.ts";
import { waitForState } from "../support/wait.ts";

const game = "/g/test-orbit-hop";
const list = game + "/talks";
const thread = list + "/seedtalkorbitjumps000000";
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const box = (page: Page) => page.locator("[data-reply-box]");

test("a player starts a talk, replies, replies to a reply, likes one, and deletes their own", async ({
  page,
}, info) => {
  const { db, id } = await player(page, info, "681");
  try {
    const startedAt = new Date(Date.now() - 60000);
    const play = { gameId: "seed-game-orbit", pullId: "seed-pull-orbit", userId: id };
    const passId = id.replaceAll("-", "").slice(0, 22);
    await db.playPass.create({
      data: { ...play, id: passId, madeAt: startedAt, expiresAt: new Date(Date.now() + 60000) },
    });
    await db.playSession.create({
      data: {
        ...play,
        passId,
        id: passId,
        basis: "member",
        startedAt,
        tokenHash: id.replaceAll("-", "").repeat(2),
        beats: { create: { attentive: true, receivedAt: new Date() } },
      },
    });
    await openApp(page, game);
    await waitForState(page.locator("[data-talks-tile]"), "ready");
    await button(page, "Start a talk").press("Enter");
    const form = page.locator("[data-talk-form]");
    await waitForState(form, "blank");
    await button(page, "Post my talk").click();
    await waitForState(form, "no-title");
    await form.locator("input").fill("Where is the comet?");
    await page.route("**/api/games/test-orbit-hop/talks", route => route.abort(), { times: 1 });
    await button(page, "Post my talk").click();
    await waitForState(form, "failed");
    await button(page, "Try again").click();
    await waitForState(page.locator("[data-talk-thread]"), "no-replies");
    await button(page, "Change").click();
    await waitForState(form, "changing");
    await form.locator("textarea").fill("I found it!");
    await button(page, "Save changes").click();
    await expect(page.locator("[data-talk-thread]")).toContainText("I found it!");
    await box(page).locator("textarea").focus();
    for (const [index, text] of ["Look up", "Which way?", "To the left"].entries()) {
      if (index) await page.getByRole("article").last().getByRole("button", { name: "Reply", exact: true }).click();
      await waitForState(box(page), "replying");
      await box(page).locator("textarea").fill(text);
      await button(page, "Post reply").click();
      await waitForState(box(page), "rest");
      await expect(page.getByRole("article").last()).toContainText(text);
    }
    await expect(page.getByText("Replying to Dana", { exact: true })).toHaveCount(2);
    const first = page.getByRole("article").first();
    await first.getByRole("button", { name: "Change" }).click();
    await waitForState(box(page), "changing");
    await box(page).locator("textarea").fill("Look up high");
    await button(page, "Save changes").click();
    await expect(first).toContainText("Look up high");
    const like = first.getByRole("button", { name: /Like/ });
    await like.click();
    await expect(like).toHaveAttribute("aria-pressed", "true");
    await first.getByRole("button", { name: "Delete" }).click();
    await waitForState(page.locator("[data-talk-thread]"), "no-replies");
    await button(page, "Delete").click();
    await waitForState(page.locator("[data-talk-list]"), "ready");
    expect(await db.talk.count({ where: { userId: id } })).toBe(0);
  } finally {
    // Play history is append-only. Revoke the session and free the fixture number.
    await db.talk.deleteMany({ where: { userId: id } });
    await db.session.deleteMany({ where: { userId: id } });
    await db.user.update({ where: { id }, data: { phoneNumber: null } });
    await db.$disconnect();
  }
});

test("a pinned talk leads the list and a closed talk takes no new reply", async ({ page }) => {
  await plugInPad(page);
  await openApp(page, list);
  const talks = page.locator("[data-talk-list]");
  await waitForState(talks, "ready");
  await expect(talks.locator(".talk").first()).toContainText("Welcome to Orbit Hop");
  await talks.getByRole("radio", { name: "From the maker" }).press("Enter");
  await expect(talks).toHaveAttribute("data-sort", "maker");
  await expect(talks.locator(".talk")).toHaveCount(1);
  await talks.getByRole("radio", { name: "Newest" }).click();
  await expect(talks).toHaveAttribute("data-sort", "newest");
  await talks.getByRole("button", { name: /First week scores/ }).focus();
  await pressPad(page, PAD.a);
  await waitForState(page.locator("[data-talk-thread]"), "closed");
  await waitForState(box(page), "closed");
  await expect(box(page)).toContainText("No new replies.");
  await expect(page.locator("textarea")).toHaveCount(0);
  await openApp(page, thread);
  await waitForState(box(page), "signed-out");
});

test("a player reports a reply and a talk with the reasons for a post", async ({ page }, info) => {
  const account = await player(page, info, "682");
  try {
    await openApp(page, thread);
    await waitForState(box(page), "cant-yet");
    for (const [selector, reason] of [
      ["article", "It's mean or hateful"],
      ["header", "It shares someone's private info"],
    ] as const) {
      await page
        .locator("[data-talk-thread] " + selector)
        .first()
        .getByRole("button", { name: "Report" })
        .click();
      const panel = page.locator("[data-post-report]");
      await waitForState(panel, "rest");
      await page.getByRole("radio", { name: reason }).click();
      await button(page, "Send report").click();
      await waitForState(panel, "thanks");
      await button(page, "Done").click();
      await expect(panel).toHaveCount(0);
    }
    const reports = await account.db.talkReport.findMany({ where: { userId: account.id } });
    expect(reports.map(r => r.reason).sort()).toEqual(["hateful", "private_info"]);
  } finally {
    await account.db.talkReport.deleteMany({ where: { userId: account.id } });
    await account.finish();
  }
});

test("leaving during a slow like keeps the next page clear", async ({ page }, info) => {
  const account = await player(page, info, "683");
  const hold = Promise.withResolvers<void>();
  try {
    await openApp(page, thread);
    await waitForState(page.locator("[data-talk-thread]"), "ready");
    await page.route("**/api/talks/*/like", async route => {
      await hold.promise;
      await route.fulfill({ status: 503 });
    });
    await page.locator("[data-talk-thread] header").getByRole("button", { name: /Like/ }).click();
    await expect(page.locator("[data-talk-thread]")).toHaveAttribute("data-command", "sending");
    await button(page, "Back").click();
    await waitForState(page.locator("[data-talk-list]"), "ready");
    hold.resolve();
    await expect(page.getByText("That didn't work. Try again.")).toHaveCount(0);
  } finally {
    hold.resolve();
    await account.finish();
  }
});

test("missing and taken-down talks give non-writers the same uncached 404", async ({ page, request }, info) => {
  const account = await player(page, info, "684");
  try {
    const now = new Date();
    const hidden = await account.db.talk.create({
      data: {
        gameId: "seed-game-orbit",
        userId: account.id,
        title: "Removed talk",
        madeAt: now,
        changedAt: now,
        hiddenAt: now,
        hiddenReason: "other",
        hiddenById: account.id,
      },
    });
    // The isolated request fixture has none of the writer's cookies.
    for (const id of ["missingorbit000000000000", hidden.id]) {
      const response = await request.get(list + "/" + id);
      expect(response.status()).toBe(404);
      expect(response.headers()["cache-control"]).toBe("private, no-store");
    }
  } finally {
    await account.db.talk.deleteMany({ where: { userId: account.id } });
    await account.finish();
  }
});
