import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { makeSignature } from "better-auth/crypto";
import { accountFixture, secret } from "../support/accounts.ts";
import { GAMES_PORT } from "../support/games-gate.ts";
import { words as browser } from "../../src/lib/words/browser/en.ts";
import { MAKER_AGREEMENT_VERSION } from "../../src/features/games/agreement.ts";
import { openApp } from "../support/phone.ts";
import { keepTexted, settingsFixture } from "../support/settings.ts";
import { cardGivesFocusBack, passStaffDoor, takeOffStaff } from "../support/staff.ts";
import { completeGame, studio } from "../support/studio.ts";
import { pageHasSettled, waitForState } from "../support/wait.ts";
import { checkPage } from "./inbox/check-page.ts";

async function fixture(page: Page, info: TestInfo, role?: "curator" | "moderator") {
  const { db } = accountFixture(page, info, "620");
  const token = crypto.randomUUID(),
    userId = crypto.randomUUID();
  const publicId = Array.from(
    crypto.getRandomValues(new Uint8Array(10)),
    n => "abcdefghijklmnopqrstuvwxyz234567"[n % 32],
  ).join("");
  const slug = "staff-" + publicId,
    name = "Waves " + publicId;
  await db.user.create({
    data: {
      id: userId,
      email: userId + "@test.ruken.invalid",
      name: "Reviewer",
      adultOn: new Date("1990-01-01"),
      sessions: { create: { token, expiresAt: new Date("2099-01-01") } },
      ...(role && { staffAssignments: { create: { role } } }),
    },
  });
  const signature = await makeSignature(token, secret);
  await page.context().addCookies([
    {
      name: "rk_session",
      value: encodeURIComponent(token + "." + signature),
      url: "http://localhost:4173",
      httpOnly: true,
    },
  ]);
  if (role) await passStaffDoor(db, page.context(), userId, { token });
  const { id } = await db.game.create({
    data: {
      publicId,
      slug,
      name,
      makerUserId: role ? "seed-maker-pixel" : userId,
      oneLine: "Catch the wave.",
      ageRating: "age_7",
      repoFullName: "example/waves",
      playsOn: "computer_only",
    },
  });
  const at = new Date();
  await db.gamePull.create({
    data: {
      id: slug,
      gameId: id,
      pulledAt: at,
      commitSha: "a".repeat(40),
      fileCount: 1,
      totalBytes: 288,
      connectHosts: [],
      files: { create: { path: "index.html", bytes: 288, contentType: "text/html" } },
      scan: {
        create: { flags: ["offline_mismatch"], outsideHosts: ["game.example"], saidOffline: true, scannedAt: at },
      },
    },
  });
  await db.game.update({
    where: { id },
    data:
      role === "moderator"
        ? { state: "live", livePullId: slug, releasedAt: new Date("2099-01-01") }
        : { state: "waiting", pendingPullId: slug, pendingSince: at, changedAt: at },
  });
  return {
    id,
    slug,
    name,
    db,
    userId,
    async close() {
      await db.session.deleteMany({ where: { token } });
      await db.game.update({
        where: { id },
        data: { state: "thrown_away", livePullId: null, pendingSince: null, pendingPullId: null },
      });
      await db.$disconnect();
    },
  };
}

test("staff addresses answer 404 to members, makers, and signed-out visitors", async ({ page }, info) => {
  const { slug, close } = await fixture(page, info);
  try {
    for (const signedIn of [true, false]) {
      if (!signedIn) await page.context().clearCookies();
      for (const path of [
        "/staff",
        "/staff/games",
        "/staff/reports",
        "/staff/games/" + slug,
        "/staff/reports/" + slug,
        "/api/staff/games/" + slug,
        "/api/staff/reports/" + slug,
      ]) {
        const result = await page.request.get(path, { maxRedirects: 0 });
        expect(result.status(), path).toBe(404);
        expect(result.headers()["cache-control"], path).toContain("no-store");
      }
    }
  } finally {
    await close();
  }
});

test("a curator checks flagged files and sends back three parts with different reasons", async ({ page }, info) => {
  const { id, name, db, close } = await fixture(page, info, "curator");
  try {
    await openApp(page, "/staff");
    await expect(page).toHaveURL("/staff/desk");
    // The list of rooms on the left in a wide window, and the card on the Desk in any other. Only one of them shows.
    await page.getByRole("link", { name: /^To check(, \d+ waiting)?$/ }).click();
    await expect(page).toHaveURL("/staff/games");
    await waitForState(page.locator('[data-staff-room="games"]'), "ready");
    const row = page.getByRole("button", { name: new RegExp(name) });
    await expect(row).toContainText("Scan flagged");
    await row.click();
    await page.getByRole("button", { name: "File list" }).click();
    await expect(page.locator(".file")).toContainText("288 bytes");
    await expect(page.locator(".staff")).toContainText("game.example");
    await cardGivesFocusBack(page, "Send it back");
    await page.getByRole("button", { name: "Send it back" }).click();
    const dialog = page.getByRole("dialog");
    await waitForState(dialog.locator(".decision"), "send-back");
    await dialog.getByRole("switch", { name: "Name", exact: true }).click();
    await dialog.getByRole("radio", { name: "It's rude." }).click();
    await dialog.getByRole("switch", { name: "About", exact: true }).click();
    await dialog.getByRole("radiogroup", { name: "About" }).getByRole("radio", { name: "Something else" }).click();
    await dialog.getByRole("textbox").fill("Describe how the game plays.");
    await dialog.getByRole("switch", { name: "Game files", exact: true }).click();
    await dialog.getByRole("radio", { name: "It isn't good enough yet." }).click();
    await dialog.getByRole("button", { name: "Send it back" }).click();
    await expect(dialog.getByRole("alert")).toHaveText("Say what's wrong in your own words.");
    const notes = dialog.getByRole("textbox");
    await expect(notes).toHaveCount(2);
    for (const note of await notes.all())
      if (!(await note.inputValue())) await note.fill("The first level is too long.");
    await dialog.getByRole("button", { name: "Send it back" }).click();
    await waitForState(page.locator(".staff"), "decided");
    await expect(page.locator(".staff [role=status]")).toBeFocused();
    const review = await db.gameReview.findFirstOrThrow({ where: { gameId: id }, include: { parts: true } });
    expect(review.parts).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ part: "name", reason: "rude" }),
        expect.objectContaining({ part: "about", note: "Describe how the game plays." }),
        expect.objectContaining({ part: "files", reason: "not_good_enough", note: "The first level is too long." }),
      ]),
    );
  } finally {
    await close();
  }
});

test("a curator who hasn't played a changed game is sent to play it, then lets it in for players", async ({
  page,
  browser,
}, info) => {
  const { id, slug, name, db, userId, close } = await fixture(page, info, "curator"),
    at = new Date(),
    game = { where: { id } },
    before = "Catch the wave.",
    after = "Catch the biggest wave.";
  // The files are the ones players have already. Only what its maker wrote is new.
  await db.game.update({
    ...game,
    data: {
      state: "live",
      livePullId: slug,
      releasedAt: new Date("2026-01-01"),
      pendingSince: at,
      changedAt: at,
      heldAnswers: { one_line: after },
    },
  });
  const { publicId } = await db.game.findUniqueOrThrow(game),
    visitor = await browser.newPage({ baseURL: info.project.use.baseURL!, viewport: page.viewportSize() });
  let opens = false;
  await page.route(`http://localhost:${GAMES_PORT}/g-${publicId}/**`, route =>
    opens
      ? route.fulfill({
          contentType: "text/html",
          headers: { "access-control-allow-origin": "*" },
          body: `<!doctype html><html lang="en"><title>Waves</title><p>Surf.</p></html>`,
        })
      : route.fulfill({ status: 500, body: "" }),
  );
  const staff = page.locator(".staff"),
    session = page.locator(".session"),
    card = page.getByRole("dialog"),
    button = (called: string) => page.getByRole("button", { name: called, exact: true }),
    inCard = (called: string) => card.getByRole("button", { name: called, exact: true }),
    row = page.getByRole("button", { name: new RegExp(name) });
  const look = "**/api/staff/games/" + slug;
  try {
    await openApp(visitor, "/g/" + slug);
    await expect(visitor.getByText(before).first()).toBeVisible();
    await openApp(page, "/staff/games");
    await row.click();
    await waitForState(staff, "ready");

    // Nothing asks them to let in what they haven't played. The card takes them to the game instead.
    await button("Let it in").click();
    await expect(card).toContainText("Play it yourself first. A person plays everything that gets in.");
    await expect(inCard("Let it in")).toHaveCount(0);
    // One that can't be opened says so where they land, and doesn't count as played.
    await page.route(look, route =>
      route.fulfill({ status: 503, json: { says: "We can't open this game right now." } }),
    );
    await inCard("Play it yourself").click();
    await expect(page.getByRole("alert")).toHaveText("We can't open this game right now.");
    await expect(page.getByRole("alert")).toBeInViewport();
    await expect(button("Play it yourself")).toBeFocused();
    await page.unroute(look);

    opens = true;
    await button("Let it in").click();
    await inCard("Play it yourself").click();
    await waitForState(session, "ready");
    await expect(session.locator("iframe").contentFrame().getByText("Surf.")).toBeVisible();
    await button("Stop playing").click();
    await expect(session).toHaveCount(0);
    expect(await db.game.findUniqueOrThrow(game)).toMatchObject({ oneLine: before, pendingPullId: slug });

    // It stays played when they come back to it later.
    await openApp(page, "/staff/games/" + slug);
    await waitForState(staff, "ready");
    await button("Let it in").click();
    await expect(card).toContainText("Sure?");
    // A press that fails says so in a box of its own, and the next one works.
    await page.route(look, route => route.abort());
    await inCard("Let it in").click();
    await expect(card.getByRole("alert")).toBeVisible();
    await page.unroute(look);
    await inCard("Let it in").click();
    await waitForState(staff, "decided");
    await expect(staff.getByRole("status")).toHaveText(`${name}'s new version is live.`);
    await expect(staff.getByRole("status")).toBeFocused();

    // It left the queue, a person's name is on the call, and players read the new line.
    await button("To check").click();
    await expect(page).toHaveURL("/staff/games");
    await expect(page.locator('[data-staff-room="games"]')).toHaveAttribute("data-state", /^(ready|empty)$/);
    await expect(row).toHaveCount(0);
    expect(await db.gameReview.findMany({ where: { gameId: id } })).toMatchObject([
      { decision: "accepted", staffUserId: userId },
    ]);
    await openApp(visitor, "/g/" + slug);
    await expect(visitor.getByText(after).first()).toBeVisible();
  } finally {
    await visitor.close();
    // A new line can't be held for a game that is thrown away.
    await db.$executeRaw`UPDATE "Game" SET "heldAnswers" = NULL WHERE id = ${id}`;
    await close();
  }
});

test("a moderator sees anonymous reports and takes the game down for players", async ({ page }, info) => {
  const { id, slug, name, db, close } = await fixture(page, info, "moderator");
  try {
    const reporter = await db.user.create({ data: { email: slug + "@test.ruken.invalid", name: "Private Reporter" } });
    await db.gameReport.create({
      data: {
        userId: reporter.id,
        gameId: id,
        madeAt: new Date(),
        changedAt: new Date(),
        reason: "ads",
        note: "Ads after every level.",
      },
    });
    // Their job is Checker, whatever their old role was, so To check opens as well.
    expect((await page.request.get("/staff/games")).status()).toBe(200);
    await openApp(page, "/staff/reports");
    await page.getByRole("button", { name: new RegExp(name) }).click();
    await expect(page.getByText("Ads after every level.")).toBeVisible();
    for (const value of [reporter.name, reporter.id, reporter.email]) expect(await page.content()).not.toContain(value);
    await cardGivesFocusBack(page, "Take it down");
    await page.getByRole("button", { name: "Take it down" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("textbox").fill("Ads between levels.");
    await dialog.getByRole("button", { name: "Take it down" }).click();
    await waitForState(page.locator(".staff"), "decided");
    await expect(page.locator(".staff [role=status]")).toBeFocused();
    await page.context().clearCookies();
    await openApp(page, "/g/" + slug);
    await waitForState(page.locator("[data-game-page]"), "gone");
    await expect(page.getByText("We took it down because it broke our rules.")).toBeVisible();
  } finally {
    await close();
  }
});

test("a curator sees held changes and plays a waiting game without a player session", async ({ page }, info) => {
  const { db, userId, close } = await fixture(page, info, "curator");
  try {
    await openApp(page, "/staff/games/test-tide-racer");
    await expect(page.locator(".staff")).toContainText("Race the tide and catch the stars.");
    await openApp(page, "/staff/games/test-waiting");
    const play = page.getByRole("button", { name: "Play it yourself" }),
      session = page.locator(".session");
    // A game that does not load says so on the case, and the person is back on the button they pressed.
    const games = `http://localhost:${GAMES_PORT}/**`;
    await page.route(games, route => route.fulfill({ status: 500, body: "" }));
    await play.click();
    await expect(page.getByRole("alert")).toBeVisible();
    await expect(session).toHaveCount(0);
    await expect(play).toBeFocused();
    await page.unroute(games);
    // Nor does one that this browser can't run, which says what can.
    const look = "**/api/staff/games/test-waiting";
    await page.evaluate(() => Object.defineProperty(navigator, "gpu", { value: undefined, configurable: true }));
    const asked: unknown[] = [];
    await page.route(look, route => {
      asked.push(route.request().postDataJSON().runs);
      return route.fulfill({ json: { threads: true } });
    });
    await play.click();
    await expect(page.getByRole("alert")).toHaveText(browser.how);
    await expect(session).toHaveCount(0);
    await expect(play).toBeFocused();
    // Ruken is told so, and doesn't count it as played.
    expect(asked).toEqual([false]);
    await page.unroute(look);
    await play.click();
    await waitForState(session, "ready");
    await expect(session).toContainText("Playing as staff · nothing you do counts");
    // Nothing behind the game answers a key, the room list included.
    expect(await session.evaluate(el => el.matches(":modal"))).toBe(true);
    await expect(session.locator("iframe").contentFrame().locator("canvas")).toBeVisible();
    await session.getByRole("button", { name: "Stop playing" }).click();
    await expect(session).toHaveCount(0);
    await expect(play).toBeFocused();
    expect(await db.playSession.count({ where: { userId } })).toBe(0);
  } finally {
    await close();
  }
});

test("a checker plays a new game and lets it in, and its maker reads the day it comes out", async ({
  page,
  browser,
}, info) => {
  const fixture = await studio(page, info, "254"),
    { db, id, slug, button } = fixture,
    desk = await browser.newPage({ ...info.project.use }),
    checker = await settingsFixture(desk, info, "255");
  try {
    // Sent by its maker's own press, with files that really play: nothing here is written for the staff page.
    const { base, pull } = await completeGame(page, fixture, false),
      where = { id: pull.gameId };
    await db.makerAgreement.create({ data: { userId: id, version: MAKER_AGREEMENT_VERSION, acceptedAt: new Date() } });
    await openApp(page, base + "/check");
    await waitForState(page.locator("#check"), "ready");
    await page.getByRole("checkbox", { name: "Yes, I made it or have permission.", exact: true }).check();
    await button("Send for a check").click();
    await waitForState(page.locator("#live"), "waiting");

    await passStaffDoor(db, desk.context(), checker.id, { id: checker.sessionId }, "checker");
    const press = (name: string) => desk.getByRole("button", { name, exact: true }),
      session = desk.locator(".session");
    await openApp(desk, "/staff/games/" + slug);
    await press("Play it yourself").click();
    await waitForState(session, "ready");
    await expect(session.locator("iframe").contentFrame().locator("canvas")).toBeVisible();
    await press("Stop playing").click();
    await expect(session).toHaveCount(0);
    await press("Let it in").click();
    const sure = desk.getByRole("dialog");
    await pageHasSettled(desk, "dialog[open]");
    await checkPage(desk);
    await sure.getByRole("button", { name: "Let it in", exact: true }).click();
    await waitForState(desk.locator(".staff"), "decided");
    await expect(desk.locator(".staff [role=status]")).toBeFocused();

    // It has left the list, and the page of the game itself says who let it in.
    await openApp(desk, "/staff/games");
    await expect(desk.locator('[data-staff-room="games"]')).toHaveAttribute("data-state", /^(ready|empty)$/);
    await expect(desk.getByRole("button", { name: new RegExp(slug) })).toHaveCount(0);
    await openApp(desk, "/staff/games/" + slug);
    await expect(desk.locator("[data-decision]")).toBeVisible();
    await expect(press("Let it in")).toHaveCount(0);
    expect(await db.gameReview.findMany({ where: { gameId: where.id } })).toMatchObject([
      { decision: "accepted", staffUserId: checker.id, goesOutOn: expect.any(Date) },
    ]);
    // Until the day comes its maker reads that it waits, and nobody can play it.
    await openApp(page, base);
    await waitForState(page.locator("#live"), "waiting");
    expect((await desk.request.get("/g/" + slug)).status()).toBe(404);
  } finally {
    await db.game.updateMany({
      where: { slug },
      data: { state: "thrown_away", pendingSince: null, pendingPullId: null },
    });
    await takeOffStaff(db, checker.id);
    // What they played holds on to them, as a text does.
    await keepTexted(checker);
    await desk.close();
    await fixture.finish();
  }
});

test("a reported game is left up, and whoever reported it hears", async ({ page }, info) => {
  const { id, slug, name, db, userId, close } = await fixture(page, info, "moderator"),
    reporter = await db.user.create({ data: { email: slug + "@test.ruken.invalid", name: "Reporter" } }),
    at = new Date();
  try {
    await db.gameReport.create({
      data: { userId: reporter.id, gameId: id, madeAt: at, changedAt: at, reason: "ads", note: "Ads." },
    });
    await openApp(page, "/staff/reports/" + slug);
    await page.getByRole("button", { name: "Leave it up", exact: true }).click();
    const sure = page.getByRole("dialog");
    await expect(sure).toContainText(`Leave ${name} up and close these reports?`);
    await sure.getByRole("button", { name: "Leave it up", exact: true }).click();
    await waitForState(page.locator(".staff"), "decided");
    await expect(page.locator(".staff [role=status]")).toBeFocused();
    await openApp(page, "/staff/reports");
    await expect(page.locator('[data-staff-room="reports"]')).toHaveAttribute("data-state", /^(ready|empty)$/);
    await expect(page.getByRole("button", { name: new RegExp(name) })).toHaveCount(0);
    expect((await db.game.findUniqueOrThrow({ where: { id } })).state).toBe("live");
    expect(await db.reportOutcome.findMany({ where: { userId: reporter.id }, select: { outcome: true } })).toEqual([
      { outcome: "left_up" },
    ]);
    expect(await db.staffRecord.count({ where: { actorId: userId, action: { endsWith: "leave_up" } } })).toBe(1);
  } finally {
    await close();
  }
});

test("a game that is out is taken down from its own staff page, with no report", async ({ page }, info) => {
  const { id, slug, db, userId, close } = await fixture(page, info, "moderator");
  try {
    await openApp(page, "/staff/games/" + slug);
    await page.getByRole("button", { name: "Take it down", exact: true }).click();
    const card = page.getByRole("dialog"),
      go = card.getByRole("button", { name: "Take it down", exact: true });
    await go.click();
    await expect(card.getByRole("alert")).toBeVisible();
    await card.getByRole("textbox").fill("It copies another game.");
    await go.click();
    await waitForState(page.locator(".staff"), "decided");
    expect(await db.game.findUniqueOrThrow({ where: { id } })).toMatchObject({
      state: "taken_down",
      stateReason: "It copies another game.",
    });
    expect(await db.gameReview.findFirstOrThrow({ where: { gameId: id } })).toMatchObject({
      decision: "taken_down",
      staffUserId: userId,
    });
    await page.context().clearCookies();
    await openApp(page, "/g/" + slug);
    await waitForState(page.locator("[data-game-page]"), "gone");
  } finally {
    await close();
  }
});
