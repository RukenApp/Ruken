import { expect, test, type Browser, type Page, type TestInfo } from "@playwright/test";
import { GAMES_PORT } from "../../support/games-gate.ts";
import { openApp, pageRoot } from "../../support/phone.ts";
import { passStaffDoor, takeOffStaff } from "../../support/staff.ts";
import { studio } from "../../support/studio.ts";
import { waitForState } from "../../support/wait.ts";
import { checkPage } from "../inbox/check-page.ts";
import { question } from "./help.ts";

// What happens to an extra or an achievement that players already have, while its maker changes it.

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

/** A maker with a live game, and a checker at a desk of their own. */
async function meet(browser: Browser, page: Page, info: TestInfo, areas: [string, string]) {
  const {
    db,
    base: { gameId },
    finish,
  } = await question(page, info, undefined, [areas[0]]);
  // Who opened a game in the desk stays with it, so the checker is signed out and not deleted.
  const desk = await browser.newPage({ ...info.project.use }),
    checker = await studio(desk, info, areas[1]);
  await passStaffDoor(db, desk.context(), checker.id, { id: checker.sessionId });
  const { slug, publicId } = await db.game.findUniqueOrThrow({ where: { id: gameId } });
  await desk.route(`http://localhost:${GAMES_PORT}/g-${publicId}/**`, route =>
    route.fulfill({
      contentType: "text/html",
      headers: { "access-control-allow-origin": "*" },
      body: `<!doctype html><html lang="en"><title>Moon Jump</title><p>Jump.</p></html>`,
    }),
  );
  const staff = desk.locator(".staff"),
    card = desk.getByRole("dialog");
  const open = async (id: string) => {
    await openApp(desk, "/staff/store/" + id);
    await waitForState(staff, "ready");
  };
  return {
    db,
    desk,
    gameId,
    slug,
    async letIn(id: string) {
      await open(id);
      await button(desk, "Play it yourself").click();
      await waitForState(desk.locator(".session"), "ready");
      await button(desk, "Stop playing").click();
      await button(desk, "Let it in").click();
      await card.getByRole("button", { name: "Let it in", exact: true }).click();
      await waitForState(staff, "decided");
      await expect(staff.getByRole("status")).toHaveText("Accepted.");
    },
    async sendBack(id: string, reason: string, more: string) {
      await open(id);
      await button(desk, "Send it back").click();
      await card.getByRole("switch", { name: reason }).click();
      await card.getByRole("textbox", { name: "Tell the maker more" }).fill(more);
      await card.getByRole("button", { name: "Send it back", exact: true }).click();
      await waitForState(staff, "decided");
    },
    async finish() {
      await db.extraDraft.deleteMany({ where: { gameId } });
      await db.gameExtra.deleteMany({ where: { gameId } });
      await db.achievementDraft.deleteMany({ where: { gameId } });
      await db.gameAchievement.deleteMany({ where: { gameId } });
      await takeOffStaff(db, checker.id);
      await checker.finish();
      await desk.close();
      await finish();
    },
  };
}

test("a maker changes an extra's price, and players see the old one until it is checked", async ({
  page,
  browser,
}, info) => {
  const { db, desk, gameId, slug, letIn, finish } = await meet(browser, page, info, ["753", "754"]),
    one = page.locator("[data-extra-screen]");
  /** What a player reads beside the extra. */
  const players = async (price: string) => {
    await openApp(desk, `/g/${slug}/store`);
    await waitForState(desk.locator('[data-store="page"]'), "ready");
    await expect(
      desk
        .locator('[data-store="page"]')
        .getByRole("article", { name: "Moon Island", exact: true })
        .getByRole("button"),
    ).toHaveText("Buy · " + price);
  };
  const change = async () => {
    await one.getByRole("link", { name: "Change Price" }).click();
    await expect(page.locator('[data-extra-question="price"]')).toBeVisible();
    await waitForState(pageRoot(page), "ready");
    await page.getByRole("button", { name: /^\$4\.99/ }).click();
    await button(page, "Save").click();
    await waitForState(one, "ready");
    await waitForState(pageRoot(page), "ready");
    await expect(one).toHaveAttribute("data-change", "draft");
    await expect(one.locator("[data-change-list]")).toContainText("$4.99");
  };
  try {
    const { id } = await db.gameExtra.create({
      data: {
        gameId,
        code: "moon-island",
        kind: "keep",
        name: "Moon Island",
        says: "Ten levels on the far side.",
        priceCents: 299,
        version: 1,
        position: 0,
        acceptedAt: new Date(Date.now() - 60_000),
      },
    });
    await openApp(page, `/make/${slug}/store/${id}`);
    await waitForState(one, "ready");
    await change();
    await expect(one).toHaveAttribute("data-listing", "live");
    await checkPage(page);

    // The change goes, and the extra stays.
    await button(page, "Delete this change").click();
    await expect(page.getByRole("dialog")).toContainText("You can't get it back.");
    await page.getByRole("dialog").getByRole("button", { name: "Delete this change", exact: true }).click();
    await expect(one).toHaveAttribute("data-change", "none");
    expect(await db.extraDraft.count({ where: { gameId } })).toBe(0);
    await waitForState(pageRoot(page), "ready");

    await change();
    await button(page, "Send for a check").click();
    await expect(one).toHaveAttribute("data-change", "waiting");
    await expect(one).toContainText("We'll tell you in your Studio inbox when it's checked.");
    await checkPage(page);
    await players("$2.99");
    const { id: draft } = await db.extraDraft.findFirstOrThrow({ where: { gameId } });
    await letIn(draft);
    await players("$4.99");
    await page.reload();
    await waitForState(one, "ready");
    await expect(one).toHaveAttribute("data-change", "none");
    await expect(one).toContainText("$4.99 · You get about");
    expect(await db.gameExtra.findUniqueOrThrow({ where: { id } })).toMatchObject({ priceCents: 499, version: 2 });
  } finally {
    await finish();
  }
});

test("a sent-back achievement is fixed and sent again, and a change to it waits beside it", async ({
  page,
  browser,
}, info) => {
  const { db, gameId, slug, letIn, sendBack, finish } = await meet(browser, page, info, ["755", "756"]),
    one = page.locator("[data-achievement-screen]");
  const change = async (how: string) => {
    await one.getByRole("link", { name: "Change How to earn it" }).click();
    await expect(page.locator('[data-achievement-question="how"]')).toBeVisible();
    await waitForState(pageRoot(page), "ready");
    await page.getByRole("textbox").fill(how);
    await button(page, "Save").click();
    await waitForState(one, "ready");
    await waitForState(pageRoot(page), "ready");
  };
  try {
    const { id } = await db.achievementDraft.create({
      data: {
        gameId,
        code: "dry-feet",
        title: "Dry Feet",
        description: "Never touch it.",
        state: "waiting",
        version: 1,
        sentAt: new Date(Date.now() - 60_000),
      },
    });
    await sendBack(id, "It doesn't say how to earn it.", "Which water?");

    await openApp(page, `/make/${slug}/achievements/${id}`);
    await waitForState(one, "ready");
    await expect(one).toHaveAttribute("data-listing", "sent-back");
    await expect(one.locator("[data-why]")).toContainText("Which water?");
    await checkPage(page);
    await change("Finish without touching the pond");
    await expect(one.locator("[data-why]")).toContainText("Which water?");
    await button(page, "Send for a check").click();
    await expect(one.getByRole("heading", { name: "Dry Feet is waiting for a check" })).toBeVisible();
    await expect(one.locator("[data-why]")).toHaveCount(0);
    await letIn(id);

    // Players can earn it now. What its maker changes next waits beside it.
    await openApp(page, `/make/${slug}/achievements/${id}`);
    await waitForState(one, "ready");
    await expect(one).toHaveAttribute("data-listing", "live");
    await change("Finish level 1 without touching the pond");
    await expect(one).toHaveAttribute("data-change", "draft");
    await expect(one.locator("[data-change-list]")).toContainText("Finish level 1 without touching the pond");
    await checkPage(page);
    await button(page, "Send for a check").click();
    await expect(one).toHaveAttribute("data-change", "waiting");
    const live = { where: { id }, select: { description: true } };
    expect(await db.gameAchievement.findUnique(live)).toEqual({ description: "Finish without touching the pond" });
    await letIn((await db.achievementDraft.findFirstOrThrow({ where: { gameId } })).id);
    expect(await db.gameAchievement.findUnique(live)).toEqual({
      description: "Finish level 1 without touching the pond",
    });
  } finally {
    await finish();
  }
});

test("a maker deletes an extra and an achievement that aren't finished", async ({ page, browser }, info) => {
  const { db, gameId, slug, finish } = await meet(browser, page, info, ["757", "758"]);
  try {
    const extra = await db.extraDraft.create({ data: { gameId, code: "moon-hats", kind: "keep", name: "Moon Hats" } });
    const award = await db.achievementDraft.create({ data: { gameId, code: "dry-feet", title: "Dry Feet" } });
    for (const [path, what, room] of [
      [`store/${extra.id}/says`, "Delete this extra", "[data-store-room]"],
      [`achievements/${award.id}/how`, "Delete this achievement", "[data-achievements-room]"],
    ] as const) {
      await openApp(page, `/make/${slug}/${path}`);
      await button(page, what).press("Enter");
      const card = page.getByRole("dialog");
      await checkPage(page);
      await card.getByRole("button", { name: "Keep it", exact: true }).click();
      await expect(button(page, what)).toBeFocused();
      await button(page, what).click();
      await card.getByRole("button", { name: what, exact: true }).click();
      await waitForState(page.locator(room), "empty");
    }
    expect([
      await db.extraDraft.count({ where: { gameId } }),
      await db.achievementDraft.count({ where: { gameId } }),
    ]).toEqual([0, 0]);
  } finally {
    await finish();
  }
});
