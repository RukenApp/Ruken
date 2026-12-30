import { createHash, randomBytes } from "node:crypto";
import { expect, test } from "@playwright/test";
import { openApp, pageRoot } from "../support/phone.ts";
import { studio } from "../support/studio.ts";
import { waitForState } from "../support/wait.ts";

test("the local form needs no app script, and only a linked player's beat follows through to on-air", async ({
  page,
}, info) => {
  const { db, id: userId, finish } = await studio(page, info, "681");
  try {
    await openApp(page, "/studio/creator/streams");
    await page.getByRole("button", { name: /Link Twitch/ }).click();
    await expect(page.locator("form").getByRole("button", { name: "Say no" })).toBeVisible();
    await expect(page.locator("script")).toHaveCount(0);
    await page.getByRole("button", { name: "Say no" }).click();
    await waitForState(pageRoot(page), "ready");
    await expect(page.getByText("You said no on Twitch, so nothing is linked.")).toBeVisible();
    expect(await db.channelAsk.count({ where: { userId } })).toBe(0);

    // Use a different channel for every browser. A looked-away beat exercises the redirect without
    // posting anything into the feed other journeys are using.
    async function firstBeat() {
      const session = crypto.randomUUID(),
        passId = randomBytes(16).toString("base64url"),
        token = crypto.randomUUID();
      const shared = { gameId: "seed-game-orbit", pullId: "seed-pull-orbit", userId };
      const startedAt = new Date(Date.now() - 30_000);
      await db.playPass.create({
        data: { ...shared, id: passId, madeAt: startedAt, expiresAt: new Date(Date.now() + 60_000) },
      });
      await db.playSession.create({
        data: {
          ...shared,
          id: session,
          passId,
          basis: "member",
          startedAt,
          tokenHash: createHash("sha256").update(token).digest("hex"),
        },
      });
      return page.evaluate(
        async proof => {
          const response = await fetch("/api/play/beat", {
            method: "POST",
            keepalive: true,
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ ...proof, attentive: false }),
          });
          return [response.status, response.redirected, new URL(response.url).pathname];
        },
        { session, token },
      );
    }
    expect(await firstBeat()).toEqual([204, false, "/api/play/beat"]);
    await db.creatorChannel.create({
      data: { userId, place: "twitch", placeUserId: userId, name: "test", linkedAt: new Date() },
    });
    const redirect = page.waitForResponse(response => new URL(response.url()).pathname === "/api/play/beat");
    const follow = page.waitForRequest(request => new URL(request.url()).pathname === "/api/creators/on-air");
    expect(await firstBeat()).toEqual([204, true, "/api/creators/on-air"]);
    expect((await redirect).status()).toBe(307);
    expect((await follow).method()).toBe("POST");
    expect((await follow).postData()).toBe((await redirect).request().postData());
  } finally {
    try {
      await db.creatorChannel.updateMany({ where: { userId, unlinkedAt: null }, data: { unlinkedAt: new Date() } });
      await db.creatorChannel.deleteMany({ where: { userId } });
    } finally {
      await finish();
    }
  }
});
