import { expect, type Page } from "@playwright/test";
import { player } from "../../support/feed-actions.ts";
import { openApp } from "../../support/phone.ts";
import { earlierClip } from "../../support/posts.ts";
import { passStaffDoor, takeOffStaff } from "../../support/staff.ts";
import { studio } from "../../support/studio.ts";
import { waitForState } from "../../support/wait.ts";
import { test } from "../people/member-test.ts";

test("a member reports a fan clip and staff takes it down", async ({ page, browser, baseURL }, info) => {
  let creator: Page | null = null,
    reviewer: Page | null = null;
  // The post and report keep both accounts. Studio releases their phone numbers and sessions.
  type Studio = Awaited<ReturnType<typeof studio>>;
  let author: Studio | null = null,
    reporter: Studio | null = null;
  let checker: Awaited<ReturnType<typeof player>> | null = null;
  const outside: string[] = [];
  try {
    creator = await browser.newPage(info.project.use);
    reviewer = await browser.newPage(info.project.use);
    for (const who of [page, reviewer, creator]) {
      await who.context().route(
        url =>
          /^https?:$/.test(url.protocol) &&
          (url.origin !== baseURL ||
            url.pathname.includes("/streams/fake/") ||
            url.pathname.includes("/creators/stream/")),
        route => {
          outside.push(route.request().url());
          return route.abort();
        },
      );
    }
    author = await studio(creator, info, "904");
    reporter = await studio(page, info, "905");
    checker = await player(reviewer, info, "906");
    const { db } = author;
    const post = await earlierClip(db, author.id, "seed-game-night"),
      path = "/c/" + post;
    for (const who of [page, reviewer, creator]) {
      await who.route(`**/media/fan/${post}/1/*.mp4*`, route =>
        route.fulfill({ path: "tests/support/maker-clip.mp4", contentType: "video/mp4" }),
      );
    }
    await openApp(page, path);
    await expect(page.locator(`[data-post="${post}"]`)).toContainText("Test Night");
    await page.getByRole("button", { name: /^(More|Settings · More or less like this)$/ }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name: "Report this clip" }).click();
    await dialog.getByRole("radio", { name: "It's not this game" }).click();
    await dialog.getByRole("button", { name: "Send report" }).click();
    await waitForState(dialog.locator("[data-state=thanks]"), "thanks");

    await passStaffDoor(db, reviewer.context(), checker.id, { id: checker.sessionId });
    await openApp(reviewer, "/staff/reports");
    const room = reviewer.locator("[data-staff-room=reports]"),
      report = "/staff/reports/clip/" + post;
    await waitForState(room, "ready");
    await room.locator(`a[href="${report}"]`).click();
    await expect(reviewer).toHaveURL(report);
    await expect(room.getByRole("heading", { name: "A fan clip of Test Night" })).toBeVisible();
    await expect(room).toContainText("It's not this game");
    await expect(room.locator("[data-state=blurred]")).toBeVisible();
    await room.getByRole("button", { name: "Show the clip" }).click();
    await expect(room.locator("[data-state=playing] video").first()).toBeVisible();
    await room.getByRole("button", { name: "Take it down" }).click();
    await room.getByRole("button", { name: /^Not this game/ }).click();
    await expect(room).toContainText("Taken down. The reports are closed.");
    await waitForState(room, "ready");
    expect((await page.request.get(path)).status()).toBe(404);

    await openApp(creator, "/inbox");
    const inbox = creator.locator("[data-inbox]");
    await waitForState(inbox, "ready");
    const notice = inbox.getByRole("link", { name: /Your fan clip came down/ });
    await expect(notice).toHaveAttribute("href", "/studio/creator/clip/" + post);
    await notice.click();
    const down = creator.locator('[data-creator="clip"][data-post="taken-down"]');
    await waitForState(down, "ready");
    await expect(down).toContainText("It isn't the game you picked.");
  } finally {
    if (author) {
      const { db } = author;
      await db.creatorReport.updateMany({
        where: { post: { creatorUserId: author.id }, closedAt: null },
        data: { closedAt: new Date(), closedAs: "gone" },
      });
      await db.creatorPost.updateMany({
        where: { creatorUserId: author.id, state: "shown" },
        data: { state: "deleted" },
      });
      if (checker) await takeOffStaff(db, checker.id);
    }
    await Promise.all([checker?.finish(), reporter?.finish(), author?.finish(), reviewer?.close(), creator?.close()]);
    expect(outside).toEqual([]);
  }
});
