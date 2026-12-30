import { expect, test, type Locator, type Page, type TestInfo } from "@playwright/test";
import { openApp } from "../../support/phone.ts";
import { PAD, plugInPad, pressPad, walkTo } from "../../support/pad.ts";
import { studio } from "../../support/studio.ts";
import { inTurn, waitForState } from "../../support/wait.ts";

const sample = "tests/support/maker-clip.mp4",
  post = "/studio/creator/post";
const step = (page: Page, which: string) => page.locator(`[data-posting="${which}"]`);
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const input = (page: Page) => step(page, "file").locator("input[type=file]");
type Studio = Awaited<ReturnType<typeof studio>>;

/** Only the local fake needs to be on. All layouts share its switch, so put it back before the next layout starts. */
async function withStudio(page: Page, info: TestInfo, on: boolean, run: (fixture: Studio) => Promise<void>) {
  const fixture = await studio(page, info, "864"),
    { db, id } = fixture,
    name = "ai_looks";
  try {
    await inTurn(db, "fan-clip-look", async () => {
      const old = await db.staffSwitch.findUnique({ where: { name } });
      await db.staffSwitch.upsert({
        where: { name },
        update: { off: !on },
        create: { name, off: !on, why: "", byId: "seed-staff-owner", at: new Date() },
      });
      try {
        await run(fixture);
      } finally {
        if (old) await db.staffSwitch.update({ where: { name }, data: { off: old.off } });
        else await db.staffSwitch.delete({ where: { name } });
        await db.creatorPost.updateMany({
          where: { creatorUserId: id, state: { in: ["shown", "sent_back", "making", "waiting", "draft"] } },
          data: { state: "deleted" },
        });
      }
    });
  } finally {
    await fixture.finish();
  }
}

// B6 ends at making. Stand in for the encoder's completion and A6's answer, only for the round this person actually sent.
async function answer({ db, id }: Studio, round: number, result: "shown" | "sent_back") {
  const row = await db.creatorPost.findFirstOrThrow({
    where: { creatorUserId: id, kind: "clip", state: "making" },
    include: { clip: true, game: true },
  });
  expect(row.game.slug).toBe("test-orbit-hop");
  expect(row.clip?.round).toBe(round);
  expect(await db.fanClipSent.count({ where: { postId: row.id, round } })).toBe(1);
  await db.fanClip.update({
    where: { postId: row.id },
    data: { encodedAt: new Date(), width: 720, height: 1280, sizes: [240], durationMs: 16000, tries: 1 },
  });
  await db.creatorPost.update({ where: { id: row.id }, data: { state: "waiting" } });
  await db.creatorPost.update({
    where: { id: row.id },
    data: result === "shown" ? { state: result, shownAt: new Date() } : { state: result, why: "music" },
  });
  return row;
}

test("keys only: pick a game, write during upload and see the checked clip", async ({ page }, info) => {
  await withStudio(page, info, true, async fixture => {
    await openApp(page, "/studio/creator");
    const enter = (target: Locator) => target.press("Enter");
    await enter(page.getByRole("link", { name: "Post a fan clip" }));
    await waitForState(step(page, "pick"), "ready");
    await page.getByRole("searchbox").pressSequentially("Orbit Hop");
    await enter(page.getByRole("button", { name: /Test Orbit Hop/ }));
    await enter(button(page, "Next"));
    let finish!: () => void;
    const held = new Promise<void>(resolve => {
      finish = resolve;
    });
    await page.route("**/api/creators/posts/*/file", async route => {
      await held;
      await route.continue();
    });
    try {
      const chooser = page.waitForEvent("filechooser");
      await enter(button(page, "Pick a video"));
      await (await chooser).setFiles(sample);
      await waitForState(step(page, "file"), "going");
      await enter(button(page, "Next"));
      await waitForState(step(page, "say"), "going");
      await page.locator("textarea").pressSequentially("No hits");
      await expect(button(page, "Send for a check")).toBeDisabled();
    } finally {
      finish();
    }
    await waitForState(step(page, "say"), "ready");
    await enter(button(page, "Send for a check"));
    await waitForState(step(page, "sent"), "sent");
    const row = await answer(fixture, 1, "shown");
    expect(row.clip?.says).toBe("No hits");
    await enter(step(page, "sent").getByRole("link", { name: "Back to the Creator studio" }));
    await enter(page.locator("a[data-post=shown]"));
    await waitForState(page.locator("[data-creator=clip][data-post=shown]"), "ready");
    await expect(page.locator(".quote")).toContainText("No hits");
  });
});

test("Go on resumes an uploaded draft without another upload", async ({ page }, info) => {
  await withStudio(page, info, true, async fixture => {
    await openApp(page, post + "?game=test-orbit-hop");
    await waitForState(step(page, "file"), "empty");
    await input(page).setInputFiles(sample);
    await waitForState(step(page, "file"), "ready");
    await openApp(page, "/studio/creator");
    await page.locator("a[data-post=draft]").click();
    await page.getByRole("link", { name: "Go on" }).click();
    await waitForState(step(page, "say"), "ready");
    await button(page, "Send for a check").click();
    await waitForState(step(page, "sent"), "sent");
    const row = await answer(fixture, 1, "shown");
    expect(row.clip?.uploads).toBe(1);
  });
});

test("pad only: replace a sent-back clip on the same post and keep its words", async ({ page }, info) => {
  await plugInPad(page);
  await withStudio(page, info, true, async fixture => {
    const press = async (target: Locator) => {
      await expect(target).toBeVisible();
      await walkTo(page, target);
      await pressPad(page, PAD.a);
    };
    const push = (name: string) => press(button(page, name));
    await openApp(page, post + "?game=test-orbit-hop");
    await waitForState(step(page, "file"), "empty");
    await input(page).setInputFiles(sample);
    await waitForState(step(page, "file"), "ready");
    await push("Next");
    await page.locator("textarea").fill("Past the last frog");
    await push("Send for a check");
    await waitForState(step(page, "sent"), "sent");
    const first = await answer(fixture, 1, "sent_back");
    await press(step(page, "sent").getByRole("link", { name: "Back to the Creator studio" }));
    await press(page.locator("a[data-post=sent-back]"));
    await press(page.getByRole("link", { name: "Pick another video" }));
    await waitForState(step(page, "file"), "empty");
    await expect(page.getByRole("heading", { name: "Pick a new clip of Test Orbit Hop" })).toBeVisible();
    await expect(step(page, "file")).toContainText("Your words stay.");
    // Observe the pad opening the system chooser, then supply the file outside the browser.
    await input(page).evaluate(el =>
      el.addEventListener(
        "click",
        event => {
          event.preventDefault();
          el.setAttribute("data-chosen", "yes");
        },
        { once: true },
      ),
    );
    await push("Pick a video");
    await expect(input(page)).toHaveAttribute("data-chosen", "yes");
    await input(page).setInputFiles("src/stories/clips/tall.mp4");
    await waitForState(step(page, "file"), "ready");
    await push("Next");
    await expect(page.locator("textarea")).toHaveValue("Past the last frog");
    await push("Send for a check");
    await waitForState(step(page, "sent"), "sent");
    const next = await answer(fixture, 2, "shown");
    expect([next.id, next.clip?.says]).toEqual([first.id, first.clip?.says]);
  });
});

test("a break is visible before a game or a file can be picked", async ({ page }, info) => {
  await withStudio(page, info, false, async ({ db, id }) => {
    await openApp(page, post + "?game=test-orbit-hop");
    await waitForState(step(page, "rest"), "blocked");
    await expect(step(page, "rest")).toContainText("Fan clips are taking a break. Try again tomorrow.");
    await expect(page.locator("input[type=file]")).toHaveCount(0);
    expect(await db.creatorPost.count({ where: { creatorUserId: id } })).toBe(0);
  });
});

test("reject size and length before upload, stop, then retry after losing the connection", async ({ page }, info) => {
  await withStudio(page, info, true, async ({ db, id }) => {
    await openApp(page, post + "?game=test-orbit-hop");
    const file = step(page, "file");
    await waitForState(file, "empty");
    await input(page).evaluate((el: HTMLInputElement) => {
      const big = new File(["x"], "big.mp4", { type: "video/mp4" });
      Object.defineProperty(big, "size", { value: 95_000_001 });
      Object.defineProperty(el, "files", { configurable: true, value: [big] });
      el.dispatchEvent(new Event("change", { bubbles: true }));
      Reflect.deleteProperty(el, "files");
    });
    await expect(file).toContainText("This video is too big");
    await page.evaluate(() => {
      Object.defineProperty(HTMLVideoElement.prototype, "duration", { configurable: true, get: () => 100 });
    });
    await input(page).setInputFiles(sample);
    await expect(file).toContainText("Cut it shorter");
    await page.evaluate(() => {
      Reflect.deleteProperty(HTMLVideoElement.prototype, "duration");
    });
    expect(await db.creatorPost.count({ where: { creatorUserId: id } })).toBe(0);

    let resume!: () => void;
    const paused = new Promise<void>(resolve => {
      resume = resolve;
    });
    const path = "**/api/creators/posts/*/file";
    await page.route(
      path,
      async route => {
        await paused;
        await route.abort();
      },
      { times: 1 },
    );
    const request = page.waitForRequest(path);
    await input(page).setInputFiles(sample);
    await request;
    try {
      await button(page, "Stop").click();
    } finally {
      resume();
    }
    await waitForState(file, "stopped");
    await page.route(path, route => route.abort("internetdisconnected"), { times: 1 });
    await input(page).setInputFiles(sample);
    await waitForState(file, "failed");
    await button(page, "Try again").click();
    await waitForState(file, "ready");
    expect(await db.creatorPost.count({ where: { creatorUserId: id } })).toBe(1);
  });
});
