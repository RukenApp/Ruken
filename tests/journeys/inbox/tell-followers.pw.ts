import { expect, test } from "@playwright/test";
import { openApp } from "../../support/phone.ts";
import { completeGame, studio } from "../../support/studio.ts";
import { waitForState } from "../../support/wait.ts";
import { checkPage } from "./check-page.ts";
import { member } from "./member.ts";

test("an update reaches the maker's followers when asked", async ({ page, browser, baseURL }, info) => {
  const fixture = await studio(page, info, "847");
  const { db, slug, button, id: makerId } = fixture;
  const newReader = () => browser.newPage({ baseURL, viewport: page.viewportSize() });
  const reader = await newReader(),
    second = await newReader();
  const fan = await member(reader, info, "848");
  const both = await member(second, info, "849");
  try {
    const { base, pull, link } = await completeGame(page, fixture);
    const followedAt = new Date();
    await db.makerPage.update({ where: { userId: makerId }, data: { name: "Pixel Fern" } });
    await db.makerFollow.createMany({
      data: [fan, both].map(({ userId }) => ({ makerId, followerId: userId, followedAt })),
    });
    await db.gameFollow.create({ data: { gameId: pull.gameId, userId: both.userId, followedAt } });
    await openApp(page, base + "/page");
    for (const title of ["Quiet news", "Windy cliffs"]) {
      await link("Post an update").click();
      await waitForState(page.locator("#r-post"), "ready");
      const tell = page.getByRole("switch", { name: /Tell my followers/ });
      await expect(tell).not.toBeChecked();
      await expect(tell).toContainText("It goes to the inbox of people who follow Pixel Fern.");
      await page.getByRole("textbox").first().fill(title);
      await page.locator("textarea").fill("Climb the cliffs.");
      if (title === "Windy cliffs") {
        await tell.press("Space");
        await expect(tell).toBeChecked();
      }
      await checkPage(page);
      await button("Save").click();
      await waitForState(page.locator("#r-page"), "ready");
      await expect(page.getByText(title)).toBeVisible();
    }
    await button("Send changes for a check").click();
    await expect(page.getByText("We're looking at it. Come back here to see when it's live.")).toBeVisible();
    const current = await db.game.findUniqueOrThrow({ where: { slug } });
    const result = await page.request.post("/jobs/review", {
      headers: { authorization: "Bearer local-journeys-only" },
      data: { do: "accept", game: slug, seen: current.changedAt!.toISOString() },
    });
    expect(result.status(), await result.text()).toBe(200);
    await fan.open();
    await expect(fan.screen.getByRole("listitem")).toHaveText([/Windy cliffs/]);
    await both.open();
    const rows = both.screen.getByRole("listitem");
    await expect(rows).toHaveCount(2);
    await expect(rows.filter({ hasText: "Windy cliffs" })).toHaveCount(1);
    await expect(rows.filter({ hasText: "Quiet news" })).toHaveCount(1);
  } finally {
    await Promise.all([fan.finish(), both.finish()]);
    await Promise.all([reader.close(), second.close()]);
    await fixture.finish();
  }
});
