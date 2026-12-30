import { expect } from "@playwright/test";
import { openApp, pageRoot } from "../../support/phone.ts";
import { earlierClip } from "../../support/posts.ts";
import { studio } from "../../support/studio.ts";
import { waitForState } from "../../support/wait.ts";
import { checkPage } from "../inbox/check-page.ts";
import { test } from "../people/member-test.ts";

// What a creator does with a clip of theirs once it was answered: shares it, takes it away, or asks for another look.

test("a creator shares a clip and deletes it, and its link opens nothing any more", async ({ page }, info) => {
  const { db, id, button, finish } = await studio(page, info, "759");
  try {
    const post = await earlierClip(db, id, "seed-game-night"),
      clip = page.locator("[data-creator=clip][data-post=shown]"),
      dialog = page.getByRole("dialog");
    await page.addInitScript(() =>
      Object.defineProperty(navigator, "clipboard", {
        value: {
          writeText: async (text: string) => {
            document.body.dataset.copied = text;
          },
        },
      }),
    );
    await openApp(page, "/studio/creator");
    await page.locator("a[data-post=shown]").click();
    await waitForState(clip, "ready");
    await waitForState(pageRoot(page), "ready");
    await button("Share").press("Enter");
    await expect(dialog).toContainText("Fan clip of Test Night");
    await checkPage(page);
    await dialog.getByRole("button", { name: "Copy link" }).click();
    await expect(page.locator("body")).toHaveAttribute("data-copied", info.project.use.baseURL + "/c/" + post);
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect(button("Share")).toBeFocused();
    expect((await page.request.get("/c/" + post)).status()).toBe(200);

    // The first try is lost on its way, and the page says so.
    await page.route("**/api/creators/posts/" + post, route => route.abort("internetdisconnected"), { times: 1 });
    await button("Delete clip").click();
    await expect(clip.getByRole("alert")).toHaveText("It didn't delete. Check your Wi-Fi or data, then try again.");
    await button("Delete clip").click();
    await expect(page).toHaveURL("/studio/creator");
    await waitForState(page.locator("[data-creator=home]"), "empty");
    await expect(page.getByText("Clip deleted")).toBeVisible();
    await checkPage(page);
    expect(await db.creatorPost.findUnique({ where: { id: post } })).toMatchObject({ state: "deleted" });
    for (const path of ["/c/" + post, "/studio/creator/clip/" + post])
      expect((await page.request.get(path)).status(), path).toBe(404);
  } finally {
    await db.creatorPost.updateMany({ where: { creatorUserId: id, state: "shown" }, data: { state: "deleted" } });
    await finish();
  }
});

test("a creator asks for another look at a clip that was sent back and at one that was taken down", async ({
  page,
}, info) => {
  const { db, id, button, finish } = await studio(page, info, "760");
  try {
    const at = new Date(Date.now() - 2 * 86_400_000),
      asked = page.locator("[data-look-again]"),
      dialog = page.getByRole("dialog", { name: "Ask us to look again" });
    const { id: back } = await db.creatorPost.create({
      data: {
        kind: "clip",
        creatorUserId: id,
        gameId: "seed-game-night",
        state: "draft",
        createdAt: at,
        clip: { create: { uploads: 1, round: 1, cameAt: at, type: "video/mp4", bytes: 1000 } },
      },
    });
    await db.$transaction(async tx => {
      await tx.fanClipSent.create({ data: { postId: back, round: 1, at } });
      await tx.creatorPost.update({ where: { id: back }, data: { state: "making", sentAt: at } });
    });
    await db.fanClip.update({
      where: { postId: back },
      data: { sizes: [240], encodedAt: at, durationMs: 16_000, width: 720, height: 1280, tries: 1 },
    });
    await db.creatorPost.update({ where: { id: back }, data: { state: "waiting" } });
    await db.creatorPost.update({ where: { id: back }, data: { state: "sent_back", why: "music" } });
    const down = await earlierClip(db, id, "seed-game-night");
    await db.creatorPost.update({
      where: { id: down },
      data: { state: "taken_down", why: "copied", downAt: at, downById: "seed-staff-one" },
    });

    for (const [post, state, why, ask] of [
      [back, "sent-back", "It has music we can't use.", "Ask to look again"],
      [down, "taken-down", "It's someone else's video.", "Ask us to look again"],
    ] as const) {
      await openApp(page, "/studio/creator/clip/" + post);
      await waitForState(page.locator(`[data-creator=clip][data-post=${state}]`), "ready");
      await expect(page.locator("[data-creator=clip]")).toContainText(why);
      await button(ask).click();
      await expect(dialog.getByRole("button", { name: "Send", exact: true })).toBeDisabled();
      await dialog.getByRole("textbox").fill("I made the song and the video.");
      await checkPage(page);
      await dialog.getByRole("button", { name: "Send", exact: true }).click();
      await expect(asked).toHaveAttribute("data-look-again", "asked");
      await expect(asked.getByRole("status")).toBeFocused();
      // They can ask once, however often the page opens.
      await openApp(page, "/studio/creator/clip/" + post);
      await expect(asked).toHaveAttribute("data-look-again", "asked");
      await expect(button(ask)).toHaveCount(0);
      await checkPage(page);
    }
    expect(
      await db.appeal.findMany({
        where: { userId: id },
        orderBy: { askedAt: "asc" },
        select: { subjectKind: true, words: true },
      }),
    ).toEqual([1, 2].map(() => ({ subjectKind: "fan_clip", words: "I made the song and the video." })));
  } finally {
    await db.appeal.deleteMany({ where: { userId: id } });
    await db.creatorPost.updateMany({
      where: { creatorUserId: id, state: { notIn: ["taken_down", "deleted"] } },
      data: { state: "deleted" },
    });
    await finish();
  }
});
