import { expect, test } from "@playwright/test";
import { selectClip } from "../support/feed-actions.ts";
import { openApp } from "../support/phone.ts";
import { completeGame, studio } from "../support/studio.ts";
import { waitForState } from "../support/wait.ts";

test("a live game's new about text, clip, and update wait for a check and show after a staff yes", async ({
  page,
}, info) => {
  const fixture = await studio(page, info, "743");
  const { db, slug, button, video, slot } = fixture;
  try {
    const { base, link, pull } = await completeGame(page, fixture);
    // Its original release predates the rolling acceptance sample, even on repeated local runs.
    await db.gameReview.create({
      data: {
        gameId: pull.gameId,
        pullId: pull.id,
        staffUserId: "seed-staff-one",
        decision: "accepted",
        decidedAt: new Date("2000-01-07"),
      },
    });
    await openApp(page, base);
    await page.getByRole("link", { name: /^Game page/ }).click();
    await waitForState(page.locator("#r-page"), "ready");
    const edit = async () => {
      await link("Change About").click();
      await page.locator("textarea").fill("Catch ten stars.");
      await button("Save").click();
      await expect(
        page.getByText("Your new About text is waiting for a check. Players still see the old one until then."),
      ).toBeVisible();
    };
    await edit();
    await button("Take it back").click();
    await expect(button("Take it back")).toHaveCount(0);
    await edit();
    await link("Post an update").click();
    await waitForState(page.locator("#r-post"), "ready");
    await button("Save").click();
    await expect(page.getByRole("alert")).toContainText("1 to 60");
    await page.getByRole("textbox").first().fill("A new level");
    await page.locator("textarea").fill("Climb the cliffs.");
    await button("Picture 1").click();
    await button("Save").click();
    await expect(page.getByText("A new level")).toBeVisible();
    await link("Change Clips and pictures").click();
    await waitForState(page.locator("#clips"), "ready");
    await slot("wide").getByText("Remove").click();
    await expect(slot("wide")).toContainText("Keep at least one clip.");
    await slot("pictures").getByText("Remove").first().click();
    await expect(slot("pictures").getByRole("alert")).toContainText("Keep at least three pictures.");
    await video("upright", 18000);
    const clip = slot("upright");
    await expect(clip.getByText("Waiting for a check")).toBeVisible();
    await clip.getByText("Remove").click();
    await clip.getByText("Undo").click();
    await expect(clip.getByText("Waiting for a check")).toBeVisible();
    await link("Done").click();
    await button("Send changes for a check").click();
    await expect(page.getByText("We're looking at it. Come back here to see when it's live.")).toBeVisible();
    await openApp(page, "/g/" + slug);
    await expect(page.getByText("Jump over the pond.")).toBeVisible();
    await expect(page.getByText("A new level")).toHaveCount(0);
    const current = await db.game.findUniqueOrThrow({ where: { slug } });
    const result = await page.request.post("/jobs/review", {
      headers: { authorization: "Bearer local-journeys-only" },
      data: { do: "accept", game: slug, seen: current.changedAt!.toISOString() },
    });
    expect(result.status(), await result.text()).toBe(200);
    await openApp(page, "/g/" + slug);
    await expect(page.getByText("Catch ten stars.")).toBeVisible();
    await expect(page.getByText("A new level")).toBeVisible();
    expect(await db.gameClip.count({ where: { gameId: pull.gameId } })).toBe(2);
    await openApp(page, base + "/page");
    await link("Change").click();
    await button("Delete this update").click();
    await page.getByRole("dialog").getByText("Delete this update", { exact: true }).click();
    await expect(page.getByText("No updates yet.", { exact: false })).toBeVisible();
    expect(await db.gameUpdate.count({ where: { gameId: pull.gameId } })).toBe(0);
  } finally {
    await fixture.finish();
  }
});

test("a maker takes a game off Ruken, players see it is off, and Put it back returns it", async ({ page }, info) => {
  const fixture = await studio(page, info, "744");
  const { slug, button } = fixture;
  try {
    const { base } = await completeGame(page, fixture);
    const confirm = async (what: string, yes: string) => {
      await button(what).click();
      await page.getByRole("dialog").getByRole("button", { name: yes, exact: true }).click();
    };
    const take = async () => {
      await confirm("Take " + slug + " off Ruken", "Take it off");
      await waitForState(page.locator("#live"), "off");
    };
    await openApp(page, base);
    await take();
    await openApp(page, "/g/" + slug);
    await expect(page.getByText(/isn't on Ruken right now/)).toBeVisible();
    await openApp(page, base);
    await confirm("Put it back on Ruken", "Put it back on Ruken");
    await waitForState(page.locator("#live"), "soon");
    await take();
    await confirm("Throw it away", "Throw it away");
    await waitForState(page.locator("#gamesempty"), "empty");
    expect((await page.request.get(base)).status()).toBe(404);
  } finally {
    await fixture.finish();
  }
});

test("a game let in with a future day shows Comes out and is playable once the day arrives", async ({ page }, info) => {
  const fixture = await studio(page, info, "745");
  const { db, slug, button } = fixture;
  try {
    const { base, pull } = await completeGame(page, fixture);
    await db.gameReview.create({
      data: {
        gameId: pull.gameId,
        pullId: pull.id,
        staffUserId: "seed-staff-one",
        decision: "accepted",
        decidedAt: new Date("2000-01-07"),
        goesOutOn: new Date("2000-01-07"),
        outcome: { create: { result: "applied" } },
      },
    });
    await openApp(page, base);
    await waitForState(page.locator("#golive"), "accepted");
    await button("Go to your game's home").click();
    await waitForState(page.locator("#live"), "soon");
    await expect(page.getByText(/^Comes out/)).toBeVisible();
    await db.game.update({ where: { slug }, data: { releasedAt: new Date(0) } });
    await openApp(page, base);
    await waitForState(page.locator("#live"), "live");
    await openApp(page, "/g/" + slug);
    await expect(button("Play")).toBeVisible();
    await openApp(page, "/feed");
    await selectClip(page, slug);
    await db.game.update({ where: { slug }, data: { state: "taken_down", stateReason: "The game is broken." } });
    await openApp(page, base);
    await waitForState(page.locator("#live"), "down");
    await expect(page.getByText("The game is broken.")).toBeVisible();
    await expect(button("Put it back on Ruken")).toHaveCount(0);
  } finally {
    await fixture.finish();
  }
});
