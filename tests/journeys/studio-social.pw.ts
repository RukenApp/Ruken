import { expect, test } from "@playwright/test";
import { makeSignature } from "better-auth/crypto";
import { secret } from "../support/accounts.ts";
import { settingsFixture } from "../support/settings.ts";
import { openApp } from "../support/phone.ts";
import { waitForState } from "../support/wait.ts";

test("a maker answers and edits, pins and reopens a talk, replies as Maker and invites a friend", async ({
  page,
  browser,
}, info) => {
  const friend = await browser.newPage({ baseURL: info.project.use.baseURL, viewport: page.viewportSize() });
  const { db, id, finish } = await settingsFixture(friend, info, "694");
  const maker = "seed-maker-pixel",
    handle = "friend-" + id.slice(0, 8);
  const token = crypto.randomUUID(),
    now = new Date();
  const post = { userId: id, gameId: "seed-game-tide", madeAt: now, changedAt: now };
  const game = "/make/test-tide-racer";
  const origin = info.project.use.baseURL!;
  const headers = { origin, "Idempotency-Key": crypto.randomUUID() };
  try {
    await db.makerPage.create({ data: { userId: id, name: handle, handle, listed: true } });
    await db.makerFollow.createMany({
      data: [
        { followerId: id, makerId: maker, followedAt: now },
        { followerId: maker, makerId: id, followedAt: now },
      ],
    });
    const review = await db.playerReview.create({
      data: { ...post, stars: 4, playedSeconds: 900, words: "Love the waves!" },
    });
    const talk = await db.talk.create({ data: { ...post, title: "How do I turn?" } });
    await db.session.create({ data: { userId: maker, token, expiresAt: new Date(+now + 3600000) } });
    const signed = token + "." + (await makeSignature(token, secret));
    await page.context().addCookies([{ name: "rk_session", value: encodeURIComponent(signed), url: origin }]);
    for (const room of ["reviews", "talks"]) {
      expect((await page.request.get("/make/test-mossy-maze/" + room)).status()).toBe(404);
    }
    await openApp(page, game + "/reviews");
    const room = page.locator("[data-social]");
    await waitForState(room, "ready");
    const card = page.locator('[data-review="' + review.id + '"]');
    await expect(card.getByRole("button", { name: /hide|delete/i })).toHaveCount(0);
    for (const [action, save, text] of [
      ["Answer", "Post answer", "Thanks!"],
      ["Change my answer", "Save changes", "Thanks for playing!"],
    ] as const) {
      await card.getByRole("button", { name: action, exact: true }).click();
      await waitForState(room, "answering");
      await waitForState(card, "writing");
      await card.getByRole("textbox").fill(text);
      await card.getByRole("button", { name: save }).click();
      await waitForState(card, "saved");
      await expect(card.locator(".answer")).toContainText(text);
    }
    await openApp(page, game + "/talks");
    await waitForState(room, "ready");
    const topic = page.locator('[data-talk="' + talk.id + '"]');
    for (const [action, result] of [
      ["Pin it", "Unpin"],
      ["Close it", "Open it again"],
      ["Open it again", "Close it"],
    ] as const) {
      await topic.getByRole("button", { name: action, exact: true }).click();
      const control = topic.getByRole("button", { name: result, exact: true });
      await waitForState(control, result === "Close it" ? "off" : "on");
      await expect(control).toBeVisible();
    }
    await topic.getByRole("button", { name: "Answer", exact: true }).click();
    const box = page.locator("[data-reply-box]");
    await waitForState(box, "rest");
    await box.locator("textarea").fill("Lean into the wave.");
    await box.getByRole("button", { name: "Post reply" }).click();
    await expect(page.getByRole("article").filter({ hasText: "Lean into the wave." })).toContainText("Maker");
    const reply = await db.talkReply.findFirstOrThrow({ where: { talkId: talk.id } });
    for (const path of ["/reviews/" + review.id, "/talks/" + talk.id + "/replies/" + reply.id]) {
      expect((await page.request.delete("/api" + game + path, { headers })).status()).toBe(404);
      expect((await page.request.put("/api" + game + path + "/hide", { headers })).status()).toBe(404);
    }
    const invite = "/api/make/test-soon/playtesters/invite";
    expect((await page.request.post(invite, { headers, data: { to: "test-player-two" } })).status()).toBe(403);
    await openApp(page, "/make/test-soon/playtesters");
    await page.getByRole("button", { name: "Invite playtesters" }).click();
    const person = page.getByRole("dialog").locator(".person").filter({ hasText: handle });
    const keys: string[] = [];
    await page.route(invite, async route => {
      keys.push(route.request().headers()["idempotency-key"]!);
      if (keys.length > 1) return route.continue();
      // Lose the response after the server commits the invitation.
      expect((await route.fetch()).status()).toBe(200);
      await route.abort();
    });
    await person.getByRole("button", { name: "Invite" }).click();
    await waitForState(page.locator("[data-playtesters]"), "failed");
    await person.getByRole("button", { name: "Invite" }).click();
    await expect(person).toContainText("Invited");
    expect(keys[0]).toBeTruthy();
    expect(keys).toEqual([keys[0], keys[0]]);
    await openApp(friend, "/me/games");
    const library = friend.locator('[data-you="library"]');
    await friend.getByRole("tab", { name: "Playtests" }).click();
    await waitForState(library, "ready");
    await expect(library.locator(".game").filter({ hasText: "Test Solar Hop" })).toContainText(
      "You're invited to test it",
    );
  } finally {
    await friend.close();
    await db.session.deleteMany({ where: { token } });
    await db.playtester.deleteMany({ where: { userId: id } });
    await db.makerFollow.deleteMany({ where: { OR: [{ makerId: id }, { followerId: id }] } });
    await db.playerReview.deleteMany({ where: { userId: id } });
    await db.talk.deleteMany({ where: { userId: id } });
    await finish();
  }
});
