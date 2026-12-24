import { expect, type Page } from "@playwright/test";
import { player } from "../../support/feed-actions.ts";
import { openApp } from "../../support/phone.ts";
import { grownUp } from "../../support/posts.ts";
import { endOwner, passAsOwner, passStaffDoor, takeOffStaff } from "../../support/staff.ts";
import { studio } from "../../support/studio.ts";
import { inTurn, waitForState } from "../../support/wait.ts";
import { test } from "../people/member-test.ts";

// The Owner must play the locked original. A shownClip row alone has no file in the local bucket.
async function upload(page: Page, fixture: Awaited<ReturnType<typeof studio>>) {
  const { db, id, button } = fixture, name = "ai_looks";
  await inTurn(db, "fan-clip-look", async () => {
    const old = await db.staffSwitch.findUnique({ where: { name } });
    await db.staffSwitch.upsert({ where: { name }, update: { off: false },
      create: { name, off: false, why: "", byId: "seed-staff-owner", at: new Date() } });
    try {
      await openApp(page, "/studio/creator/post?game=test-orbit-hop");
      const file = page.locator("[data-posting=file]");
      await waitForState(file, "empty");
      await file.locator("input[type=file]").setInputFiles("tests/support/maker-clip.mp4");
      await waitForState(file, "ready");
      await button("Next").click();
      await button("Send for a check").click();
      await waitForState(page.locator("[data-posting=sent]"), "sent");
    } finally {
      if (old) await db.staffSwitch.update({ where: { name }, data: { off: old.off } });
      else await db.staffSwitch.delete({ where: { name } });
    }
  });
  // As in creators/post, stand in for the initial check. The return below uses the encoder's own result.
  const { id: postId } = await db.creatorPost.findFirstOrThrow({ where: { creatorUserId: id, state: "making" } });
  await db.fanClip.update({ where: { postId }, data: { encodedAt: new Date(), width: 720, height: 1280, sizes: [240], durationMs: 16000, tries: 1 } });
  await db.creatorPost.update({ where: { id: postId }, data: { state: "waiting" } });
  await db.creatorPost.update({ where: { id: postId }, data: { state: "shown", shownAt: new Date() } });
  return postId;
}

test("a clip that may harm a child goes to the owner alone and comes back when it isn't harm", async ({ page, browser }, info) => {
  const creator = await browser.newPage(info.project.use), owner = await browser.newPage(info.project.use);
  const author = await studio(creator, info, "907"), checker = await player(page, info, "908");
  const { db } = author, session = crypto.randomUUID();
  try {
    await passAsOwner(db, owner.context(), session);
    await passStaffDoor(db, page.context(), checker.id, { id: checker.sessionId });
    const post = await upload(creator, author), path = "/c/" + post, own = "/studio/creator/clip/" + post;
    await openApp(page, path);
    await expect(page.locator(`[data-post="${post}"]`)).toContainText("Test Orbit Hop");
    await waitForState(page.locator("[data-current=true] .clip"), "playing");
    const at = new Date();
    await db.creatorReport.create({ data: { userId: await grownUp(db), postId: post, reason: "child", madeAt: at, changedAt: at } });
    await openApp(owner, "/staff/reports/clip/" + post);
    const report = owner.locator("[data-staff-room=reports]");
    await waitForState(report, "ready");
    await expect(report).toContainText("It could harm a child");
    await report.getByRole("button", { name: "This could harm a child" }).click();
    await expect(report.getByRole("status")).toContainText("Locked. Only the owner sees it now.");
    await waitForState(report, "ready");

    const { id } = await db.childSafetyCase.findFirstOrThrow({ where: { subjectId: post + ".1", kind: "fan_clip" } });
    const room = "/staff/child-safety", address = room + "/" + id;
    for (const url of [path, room, address]) expect((await page.request.get(url)).status(), url).toBe(404);
    expect((await page.request.post("/api/staff/child-safety/" + id, {
      headers: { origin: info.project.use.baseURL! }, data: { do: "show" },
    })).status()).toBe(404);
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
    await expect.poll(async () => {
      const response = await page.request.post("/jobs/look-clip", {
        headers: { authorization: "Bearer local-journeys-only" }, data: { post, round: 1 },
      });
      expect(response.status()).toBe(200);
      return (await page.request.get(path)).status();
    }).toBe(200);
    await openApp(page, path);
    await expect(page.locator(`[data-post="${post}"]`)).toContainText("Test Orbit Hop");
    await waitForState(page.locator("[data-current=true] .clip"), "playing");
    await openApp(creator, own);
    await waitForState(creator.locator("[data-creator=clip][data-post=shown]"), "ready");
  } finally {
    await db.creatorPost.updateMany({ where: { creatorUserId: author.id, state: { in: ["shown", "draft", "making", "waiting"] } }, data: { state: "deleted" } });
    await endOwner(db, session);
    await takeOffStaff(db, checker.id);
    await checker.finish();
    await author.finish();
    await owner.close();
    await creator.close();
  }
});
