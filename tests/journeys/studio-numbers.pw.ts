import { expect, test } from "@playwright/test";
import { openApp } from "../support/phone.ts";
import { completeGame, studio } from "../support/studio.ts";
import { waitForState } from "../support/wait.ts";

test("Numbers shows people played by period and the switch shows the week's count on the game page", async ({
  page,
}, info) => {
  const fixture = await studio(page, info, "746");
  const { db, slug } = fixture;
  try {
    const { base, pull, link } = await completeGame(page, fixture);
    await openApp(page, base + "/numbers");
    await waitForState(page.locator("#r-numbers"), "empty");
    await expect(page.getByText("No numbers yet")).toBeVisible();
    const id = crypto.randomUUID().replaceAll("-", "").slice(0, 22);
    const now = new Date();
    const userId = "seed-member-one";
    await db.playPass.create({
      data: { id, userId, gameId: pull.gameId, pullId: pull.id, madeAt: now, expiresAt: new Date(+now + 60000) },
    });
    await db.playSession.create({
      data: {
        id,
        userId,
        gameId: pull.gameId,
        pullId: pull.id,
        startedAt: now,
        basis: "member",
        passId: id,
        tokenHash: "a".repeat(64),
      },
    });
    for (const name of ["28 days", "12 months", "Since it came out", "7 days"]) {
      await link(name).click();
      await expect(link(name)).toHaveAttribute("aria-current", "page");
      await waitForState(page.locator("#r-numbers"), "ready");
      await expect(page.getByText("Fewer than 10").first()).toBeVisible();
    }
    await page.getByRole("switch").click();
    await waitForState(page.locator(".rk-switch"), "on");
    await openApp(page, "/g/" + slug);
    await expect(page.getByText("Fewer than 10")).toBeVisible();
    await openApp(page, base + "/numbers");
    await page.getByRole("switch").click();
    await waitForState(page.locator(".rk-switch"), "off");
    await openApp(page, "/g/" + slug);
    await expect(page.getByText("Fewer than 10")).toHaveCount(0);
  } finally {
    await fixture.finish();
  }
});
