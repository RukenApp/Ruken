import { expect } from "@playwright/test";
import { player } from "../../support/feed-actions.ts";
import { openApp } from "../../support/phone.ts";
import { grownUp, liveStream, earlierClip } from "../../support/posts.ts";
import { completeGame, studio } from "../../support/studio.ts";
import { waitForState } from "../../support/wait.ts";
import { test as base } from "../people/member-test.ts";

const test = base.extend({
  page: async ({ page, baseURL }, use) => {
    const outside: string[] = [];
    await page.context().route(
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
    await use(page);
    expect(outside).toEqual([]);
  },
});

async function finishPosts(db: Awaited<ReturnType<typeof studio>>["db"], creatorUserId: string) {
  await db.$transaction(async tx => {
    await tx.creatorPost.updateMany({ where: { creatorUserId, state: "shown" }, data: { state: "deleted" } });
    await tx.creatorPost.updateMany({ where: { creatorUserId, state: "live" }, data: { state: "ended" } });
    await tx.liveStream.updateMany({ where: { post: { creatorUserId } }, data: { endedAt: new Date() } });
  });
}

test("a game shows who is live and its clips", async ({ page }, info) => {
  const fixture = await studio(page, info, "901"),
    { db, slug } = fixture;
  let creator: string | null = null;
  try {
    const { pull } = await completeGame(page, fixture, false);
    await db.game.update({
      where: { slug },
      data: {
        state: "live",
        livePullId: pull.id,
        ageRating: "age_18",
        contentMarks: ["gore"],
        releasedAt: new Date(0),
        changedAt: null,
      },
    });
    creator = await grownUp(db);
    const clip = await earlierClip(db, creator, pull.gameId);
    const stream = await liveStream(db, creator, pull.gameId),
      fans = page.locator("[data-fans]");
    await page.route(`**/media/fan/${clip}/1/*.mp4*`, route =>
      route.fulfill({ path: "tests/support/maker-clip.mp4", contentType: "video/mp4" }),
    );
    await openApp(page, "/g/" + slug);
    await waitForState(fans, "live");
    const live = fans.getByRole("button", { name: /Test Creator.*Twitch/ });
    await waitForState(live, "live");
    await expect(fans.getByRole("button", { name: /Test Creator.*Fan clip/ })).toBeVisible();
    await live.click();
    await expect(page).toHaveURL("/c/" + stream);
    await expect(page.locator(`[data-post="${stream}"]`)).toContainText("Test Creator");
    await openApp(page, "/g/" + slug);
    await waitForState(fans, "live");
    await fans.getByRole("button", { name: /Test Creator.*Fan clip/ }).click();
    await expect(page).toHaveURL("/c/" + clip);
    await expect(page.locator(`[data-post="${clip}"]`)).toContainText("Test Creator");
  } finally {
    if (creator) await finishPosts(db, creator);
    await fixture.finish();
  }
});

test("a creator's page has clips and streams", async ({ page }, info) => {
  const { db, finish } = await player(page, info, "902");
  const userId = await grownUp(db),
    handle = "fern-" + userId.slice(0, 8);
  try {
    await db.makerPage.create({ data: { userId, handle, name: "Fern", listed: true } });
    const clip = await earlierClip(db, userId, "seed-game-night");
    const stream = await liveStream(db, userId, "seed-game-night", "kick");
    await openApp(page, "/@" + handle);
    const profile = page.locator("[data-maker-page]");
    await waitForState(profile, "ready");
    await profile.getByRole("tab", { name: "Fan clips" }).click();
    const clips = profile.locator('[data-person-tab="clips"]');
    await waitForState(clips, "ready");
    await expect(clips.getByRole("link", { name: /Test Night/ })).toHaveAttribute("href", "/c/" + clip);
    await profile.getByRole("tab", { name: /Streams/ }).click();
    const streams = profile.locator('[data-person-tab="streams"]');
    await waitForState(streams, "ready");
    const channel = streams.getByRole("link", { name: /Kick.*test_plays/ });
    await expect(channel).toContainText("Live now");
    await expect(channel).toHaveAttribute("href", "/c/" + stream);
    await channel.click();
    await expect(page).toHaveURL("/c/" + stream);
    await expect(page.locator(`[data-post="${stream}"]`)).toContainText("Fern");
  } finally {
    await finishPosts(db, userId);
    await finish();
  }
});

test("a stranger sees no more of someone under 18", async ({ page }, info) => {
  const { db, finish } = await player(page, info, "903");
  const userId = await grownUp(db),
    handle = "reed-" + userId.slice(0, 8),
    oneLine = "My private profile line";
  try {
    const adultOn = new Date();
    adultOn.setUTCFullYear(adultOn.getUTCFullYear() + 3);
    await db.user.update({ where: { id: userId }, data: { adultOn } });
    await db.makerPage.create({ data: { userId, handle, name: "Reed", listed: true, oneLine } });
    // A live game without game clips serves the post directly but stays out of the feed.
    const clip = await earlierClip(db, userId, "seed-store-frog");
    await page.route(`**/media/fan/${clip}/1/*.mp4*`, route =>
      route.fulfill({ path: "tests/support/maker-clip.mp4", contentType: "video/mp4" }),
    );
    await openApp(page, "/c/" + clip);
    const card = page.locator(`[data-post="${clip}"]`);
    await expect(card).toContainText("Reed");
    await card.locator(`a[href="/@${handle}"]`).click();
    const profile = page.locator("[data-maker-page]");
    await waitForState(profile, "ready");
    await expect(profile).toHaveAttribute("data-privacy", "friends");
    await expect(profile.getByRole("heading", { name: "Reed" })).toBeVisible();
    await expect(profile).toContainText("@" + handle);
    for (const count of ["Followers", "Following", "Reviews"]) await expect(profile).toContainText("0 " + count);
    await expect(profile.getByRole("button", { name: "Follow", exact: true })).toBeVisible();
    await expect(profile).toContainText("Only friends can see more.");
    await expect(profile.locator("main img, main nav, [data-person-tab], [data-channel], [data-stream]")).toHaveCount(
      0,
    );
    for (const path of [`/@${handle}`, `/@${handle}/__data.json`]) {
      const response = await page.request.get(path);
      expect(response.status(), path).toBe(200);
      // A page carries its own styles, and their names ("channels") say nothing about a person.
      const whole = await response.text(),
        body = whole.replace(/<style[^>]*>.*?<\/style>/gs, "");
      expect(body).toContain(handle);
      expect(whole, path).not.toContain(oneLine);
      for (const value of [oneLine, clip, "fanClips", "channels"]) expect(body, path).not.toContain(value);
    }
    for (const tab of ["reviews", "reposts"])
      expect((await page.request.get(`/api/pages/${handle}/items?tab=${tab}`)).status()).toBe(404);
    for (const tab of ["followers", "following"])
      expect((await page.request.get(`/api/pages/${handle}/follows?tab=${tab}`)).status()).toBe(404);
  } finally {
    await db.creatorPost.updateMany({ where: { creatorUserId: userId, state: "shown" }, data: { state: "deleted" } });
    await finish();
  }
});
