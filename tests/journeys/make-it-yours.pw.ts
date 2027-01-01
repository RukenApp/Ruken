import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { makeSignature } from "better-auth/crypto";
import { accountFixture, secret } from "../support/accounts.ts";
import { openApp } from "../support/phone.ts";
import { waitForState } from "../support/wait.ts";
import { words } from "../../src/lib/words/en.ts";
import { words as makerWords } from "../../src/lib/words/maker/en.ts";

const w = makerWords.look;
const state = (page: Page, value: string) => waitForState(page.locator("[data-theme-editor]"), value);
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

async function fixture(page: Page, info: TestInfo) {
  const { db } = accountFixture(page, info, "619");
  const makerUserId = "seed-maker-pixel",
    token = crypto.randomUUID();
  const publicId = Array.from(
    crypto.getRandomValues(new Uint8Array(10)),
    x => "abcdefghijklmnopqrstuvwxyz234567"[x % 32],
  ).join("");
  const slug = "look-" + publicId,
    path = "/g/" + slug;
  const { id } = await db.game.create({
    data: {
      makerUserId,
      slug,
      publicId,
      name: "Moon Jump",
      oneLine: "Hop over stars.",
      repoFullName: "preview-maker/game",
      ageRating: "age_3",
      playsOn: "phone_and_computer",
    },
  });
  const pull = await db.gamePull.create({
    data: {
      id: crypto.randomUUID(),
      gameId: id,
      commitSha: "a".repeat(40),
      fileCount: 1,
      totalBytes: 10n,
      connectHosts: [],
      pulledAt: new Date(),
    },
  });
  await db.game.update({
    where: { id },
    data: { state: "live", livePullId: pull.id, releasedAt: new Date("2099-01-01") },
  });
  await db.session.create({ data: { userId: makerUserId, token, expiresAt: new Date("2099-01-01") } });
  const signature = await makeSignature(token, secret);
  await page.context().addCookies([
    {
      name: "rk_session",
      value: encodeURIComponent(token + "." + signature),
      url: "http://localhost:4173",
      httpOnly: true,
    },
  ]);
  return {
    db,
    id,
    path,
    async close() {
      await db.session.deleteMany({ where: { token } });
      await db.game.update({
        where: { id },
        data: { state: "thrown_away", livePullId: null, heldBannerKey: null, pendingSince: null, pendingPullId: null },
      });
      await db.$disconnect();
    },
  };
}

test("a maker picks colours, swaps two, picks a title font, and players see the dressed game page", async ({
  page,
}, info) => {
  const { path, close } = await fixture(page, info);
  try {
    await openApp(page, path + "?edit=1");
    await state(page, "rest");
    // The editor has no menu, so the page beside it starts at the edge.
    await expect(page.locator("nav.menu")).toHaveCount(0);
    await expect(page.locator(".preview .screen")).toHaveCSS("padding-left", "0px");
    await button(page, w.colours).click();
    await button(page, w.set(253)).click();
    await button(page, w.swap).click();
    await button(page, w.jobs[0]!).click();
    await button(page, w.jobs[2]!).click();
    await expect(page.getByRole("alert")).toHaveText(w.contrast);
    await button(page, w.jobs[0]!).click();
    await button(page, w.jobs[1]!).click();
    await expect(page.getByRole("alert")).toHaveCount(0);
    await button(page, words.common.back).click();
    await page.getByRole("button", { name: new RegExp(w.font) }).click();
    await button(page, w.fonts.bold).click();
    await button(page, w.later).click();
    await state(page, "leave");
    await button(page, words.card.keepEditing).click();
    await state(page, "rest");
    await page.route("**/api/make/*/look", route => route.abort(), { times: 1 });
    await button(page, w.save).click();
    await state(page, "failed");
    await button(page, words.common.tryAgain).click();
    await state(page, "saved");
    await expect(page.getByRole("status").filter({ hasText: w.saved })).toBeVisible();
    await button(page, words.common.done).click();
    await expect(page).toHaveURL(path);
    // Their own page says so, and leads to the game's place in Studio. Players see no such bar.
    await page.getByRole("button", { name: "Edit in studio" }).click();
    await expect(page).toHaveURL(path.replace("/g/", "/make/"));
    await page.context().clearCookies({ name: "rk_session" });
    await openApp(page, path + "?edit=1");
    await expect(page.locator("[data-theme-editor]")).toHaveCount(0);
    await waitForState(page.locator("[data-game-page]"), "ready");
    await expect(page.getByRole("button", { name: "Edit in studio" })).toHaveCount(0);
    await expect(page.locator("[data-game-page]")).toHaveCSS("background-color", "rgb(246, 140, 80)");
    await expect(page.locator(".heading h1")).toHaveCSS("font-weight", "800");
  } finally {
    await close();
  }
});

test("a new banner shows Being checked and reaches players only after a staff yes", async ({ page }, info) => {
  const { db, id, path, close } = await fixture(page, info);
  try {
    await openApp(page, path + "?edit=1");
    await page.getByRole("button", { name: new RegExp(w.banner) }).click();
    await expect(page.getByText(w.check)).toBeVisible();
    await page.locator("aside input").setInputFiles("docs/mockups/player/img/landing/friends-playing.png");
    await button(page, w.save).click();
    await state(page, "held");
    await expect(page.getByText(w.waiting)).toBeVisible();
    await openApp(page, path + "?edit=1");
    await expect(page.getByText(w.held)).toBeVisible();
    const { heldBannerKey } = await db.game.findUniqueOrThrow({ where: { id } });
    expect(heldBannerKey).toBeTruthy();
    await page.context().clearCookies({ name: "rk_session" });
    await openApp(page, path + "?edit=1");
    await expect(page.locator("[data-theme-editor], .bento > img")).toHaveCount(0);
    expect((await page.request.get("/media/" + heldBannerKey)).status()).toBe(404);
    // Simulate the staff decision. The transaction itself is covered in look.pg.ts.
    await db.game.update({
      where: { id },
      data: { bannerKey: heldBannerKey, heldBannerKey: null, pendingSince: null, pendingPullId: null, changedAt: null },
    });
    await openApp(page, path);
    await expect(page.locator(".bento > img")).toHaveAttribute("src", "/media/" + heldBannerKey);
    expect((await page.request.get("/media/" + heldBannerKey)).status()).toBe(200);
  } finally {
    await close();
  }
});
