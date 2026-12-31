import { words as makerWords } from "../../src/lib/words/maker/en.ts";
import { expect, test } from "@playwright/test";
import { openApp } from "../support/phone.ts";
import { playing } from "../support/playing.ts";
import { completeGame, studio } from "../support/studio.ts";
import { waitForState } from "../support/wait.ts";

const words = makerWords.studio;

test("a maker agrees to the deal, tries the game, reads the machine's report, and sends it for a check", async ({
  page,
}, info) => {
  const fixture = await studio(page, info, "741");
  const { button, db, id } = fixture;
  try {
    const { base, pull, link } = await completeGame(page, fixture, false);
    await openApp(page, base);
    await waitForState(page.locator("#agree"), "ready");
    await button("I agree").click();
    await waitForState(page.locator("#check"), "ready");
    await link("Play it").click();
    await playing(page);
    expect(await db.playSession.findFirst({ where: { userId: id } })).toMatchObject({
      basis: "own_game",
      pullId: pull.id,
    });
    await openApp(page, base + "/check");
    await link("See the report").click();
    await waitForState(page.locator("#autocheck"), "clean");
    await expect(page.getByText("Talks only to websites you listed")).toBeVisible();
    await link("Check it, then send").click();
    await page.getByRole("checkbox", { name: words.theirs.yes }).check();
    await button("Send for a check").click();
    await waitForState(page.locator("#live"), "waiting");
    await expect(page.locator("#live")).toContainText("Fridays at noon New York time");
    const game = await db.game.findUniqueOrThrow({ where: { id: pull.gameId } });
    expect(game.state).toBe("waiting");
    expect(game.pendingPullId).not.toBeNull();
    await link("Change an answer").click();
    await link("Change About").click();
    await page.locator("textarea").fill("Catch the stars.");
    await button("Save").click();
    await waitForState(page.locator("#check"), "waiting");
    expect(await db.game.findUnique({ where: { id: pull.gameId } })).toMatchObject({
      state: "waiting",
      about: "Catch the stars.",
    });

    await db.gameReview.create({
      data: {
        gameId: game.id,
        pullId: game.pendingPullId!,
        staffUserId: "seed-staff-one",
        decision: "sent_back",
        decidedAt: new Date("2000-01-07"),
        parts: { create: { part: "about", reason: "something_else", note: "Say how to win." } },
      },
    });
    await db.game.update({
      where: { id: game.id },
      data: { state: "sent_back", pendingPullId: null, pendingSince: null, toFix: ["about"] },
    });
    await openApp(page, base);
    await waitForState(page.locator("#sentback"), "to-fix");
    await expect(page.getByText("Say how to win.")).toBeVisible();
    await expect(button("Send it again")).toBeDisabled();
    await link("Fix it").click();
    await page.locator("textarea").fill("Catch all ten stars to win.");
    await button("Save").click();
    await waitForState(page.locator("#sentback"), "all-fixed");
    await expect(page.getByText("Fixed", { exact: true })).toBeVisible();
    await button("Send it again").click();
    await waitForState(page.locator("#live"), "waiting");
  } finally {
    await fixture.finish();
  }
});

test("a maker throws a draft away after its question", async ({ page }, info) => {
  const { start, slug, button, finish } = await studio(page, info, "742");
  try {
    await start();
    await button("Throw this draft away").click();
    await button("Throw it away").click();
    await waitForState(page.locator("#gamesempty"), "empty");
    for (const name of [slug, "test-orbit-hop"]) {
      for (const part of ["", "/check", "/report", "/play", "/page", "/page/post", "/clips", "/numbers"]) {
        const res = await page.request.get("/make/" + name + part);
        expect(res.status()).toBe(404);
        expect(res.headers()["cache-control"]).toContain("no-store");
      }
    }
    const rejected = await page.request.post("/api/make/" + slug + "/state", { data: { action: "count", show: true } });
    expect(rejected.status()).toBe(403);
    expect(rejected.headers()["cache-control"]).toContain("no-store");
  } finally {
    await finish();
  }
});
