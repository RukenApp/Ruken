import { expect, type Page } from "@playwright/test";
import { player } from "../../support/feed-actions.ts";
import { openApp } from "../../support/phone.ts";
import { grownUp } from "../../support/posts.ts";
import { endOwner, passAsOwner, passStaffDoor, takeOffStaff } from "../../support/staff.ts";
import { studio } from "../../support/studio.ts";
import { inTurn, waitForState } from "../../support/wait.ts";
import { test } from "../people/member-test.ts";

async function look(page: Page, post: string) {
  const response = await page.request.post("/jobs/look-clip", {
    headers: { authorization: "Bearer local-journeys-only" },
    data: { post, round: 1 },
  });
  expect(response.status()).toBe(200);
}

// The Owner needs a playable locked copy. A shownClip row alone has no file in the local bucket.
async function upload(page: Page, fixture: Awaited<ReturnType<typeof studio>>) {
  const { db, id, button } = fixture,
    name = "ai_looks";
  return inTurn(db, "fan-clip-look", async () => {
    const old = await db.staffSwitch.findUnique({ where: { name } });
    await db.staffSwitch.upsert({
      where: { name },
      update: { off: false },
      create: { name, off: false, why: "", byId: "seed-staff-owner", at: new Date() },
    });
    try {
      await openApp(page, "/studio/creator/post?game=test-night");
      const file = page.locator("[data-posting=file]");
      await waitForState(file, "empty");
      await file.locator("input[type=file]").setInputFiles("tests/support/maker-clip.mp4");
      await waitForState(file, "ready");
      await button("Next").click();
      await button("Send for a check").click();
      await waitForState(page.locator("[data-posting=sent]"), "sent");
      const { id: post } = await db.creatorPost.findFirstOrThrow({
        where: { creatorUserId: id, kind: "clip", gameId: "seed-game-night" },
      });
      await expect
        .poll(async () => {
          await look(page, post);
          return db.creatorPost.count({ where: { id: post, state: "shown", clip: { encodedAt: { not: null } } } });
        })
        .toBe(1);
      return post;
    } finally {
      if (old) await db.staffSwitch.update({ where: { name }, data: { off: old.off } });
      else await db.staffSwitch.delete({ where: { name } });
    }
  });
}

test("a clip that may harm a child goes to the owner alone and comes back when it isn't harm", async ({
  page,
  browser,
  baseURL,
}, info) => {
  let creator: Page | null = null,
    owner: Page | null = null;
  let author: Awaited<ReturnType<typeof studio>> | null = null;
  let checker: Awaited<ReturnType<typeof player>> | null = null;
  const session = crypto.randomUUID(),
    outside: string[] = [];
  try {
    creator = await browser.newPage(info.project.use);
    owner = await browser.newPage(info.project.use);
    for (const who of [page, creator, owner]) {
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
    author = await studio(creator, info, "907");
    checker = await player(page, info, "908");
    const { db } = author;
    await passAsOwner(db, owner.context(), session);
    await passStaffDoor(db, page.context(), checker.id, { id: checker.sessionId });
    const post = await upload(creator, author),
      path = "/c/" + post,
      own = "/studio/creator/clip/" + post;
    await openApp(page, path);
    await expect(page.locator(`[data-post="${post}"]`)).toContainText("Test Night");
    await waitForState(page.locator("[data-current=true] .clip"), "playing");
    const at = new Date();
    await db.creatorReport.create({
      data: { userId: await grownUp(db), postId: post, reason: "child", madeAt: at, changedAt: at },
    });
    await openApp(owner, "/staff/reports/clip/" + post);
    const report = owner.locator("[data-staff-room=reports]");
    await waitForState(report, "ready");
    await expect(report).toContainText("It could harm a child");
    await report.getByRole("button", { name: "This could harm a child" }).click();
    await expect(report.getByRole("status")).toContainText("Locked. Only the owner sees it now.");
    await waitForState(report, "ready");

    const { id } = await db.childSafetyCase.findFirstOrThrow({ where: { subjectId: post + ".1", kind: "fan_clip" } });
    const room = "/staff/child-safety",
      address = room + "/" + id;
    for (const url of [path, room, address]) expect((await page.request.get(url)).status(), url).toBe(404);
    expect(
      (
        await page.request.post("/api/staff/child-safety/" + id, {
          headers: { origin: baseURL! },
          data: { do: "show" },
        })
      ).status(),
    ).toBe(404);
    await openApp(creator, own);
    const checking = creator.locator("[data-creator=clip][data-post=checking]");
    await waitForState(checking, "ready");
    await expect(checking).toContainText("We're checking this clip");
    await expect(checking).not.toContainText(/child|harm|reported/i);
    expect(await creator.content()).not.toContain(id);

    await openApp(owner, room);
    const safety = owner.locator("[data-staff-room=child_safety]");
    await waitForState(safety, "ready");
    await safety.locator(`a[href="${address}"]`).click();
    await expect(owner).toHaveURL(address);
    await waitForState(safety, "ready");
    await expect(safety).toContainText(path);
    await safety.getByRole("button", { name: "Show the clip" }).click();
    await safety.getByRole("button", { name: "This isn't harm" }).click();
    const confirm = owner.getByRole("dialog", { name: "Not harm?" });
    await expect(confirm).toContainText("It goes back up once every size of it is made again.");
    await confirm.getByRole("button", { name: "This isn't harm" }).click();
    await waitForState(safety, "closed");
    await expect(safety).toContainText("It's being made again, and then it's back up.");

    // The preview encoder writes the files in the background. Deliver its per-upload callback until the sizes are there.
    await expect
      .poll(async () => {
        await look(page, post);
        return (await page.request.get(path)).status();
      })
      .toBe(200);
    await openApp(page, path);
    await expect(page.locator(`[data-post="${post}"]`)).toContainText("Test Night");
    await waitForState(page.locator("[data-current=true] .clip"), "playing");
    await openApp(creator, own);
    await waitForState(creator.locator("[data-creator=clip][data-post=shown]"), "ready");
  } finally {
    if (author) {
      const { db } = author;
      await db.creatorReport.updateMany({
        where: { post: { creatorUserId: author.id }, closedAt: null },
        data: { closedAt: new Date(), closedAs: "gone" },
      });
      await db.creatorPost.updateMany({
        where: { creatorUserId: author.id, state: { in: ["shown", "draft", "making", "waiting"] } },
        data: { state: "deleted" },
      });
      await endOwner(db, session);
      if (checker) await takeOffStaff(db, checker.id);
    }
    await Promise.all([checker?.finish(), author?.finish(), owner?.close(), creator?.close()]);
    expect(outside).toEqual([]);
  }
});
