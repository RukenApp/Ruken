import { expect, test, type Page } from "@playwright/test";
import { words } from "../../src/lib/words/en.ts";
import { makeSignature } from "better-auth/crypto";
import { accountFixture, secret } from "../support/accounts.ts";
import { player, selectClip } from "../support/feed-actions.ts";
import { clipLiesUnder, fanClipsAreIn } from "../support/game-page.ts";
import { HOME_GAME } from "../support/home-game.ts";
import { openApp, pageRoot, presetConsent, tabKey } from "../support/phone.ts";
import { waitForState } from "../support/wait.ts";

const w = words.gamePage;
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const game = (page: Page) => page.locator("[data-game-page]");

test("a kind of game on the game page finds more of that kind, and Back returns to the game", async ({ page }) => {
  await openApp(page, "/g/test-orbit-hop");
  const kinds = page.getByRole("group", { name: w.tags });
  await expect(kinds.getByRole("button")).toHaveText(["Jumping", "Cozy"]);
  await kinds.getByRole("button", { name: "Cozy" }).click();
  await expect(page).toHaveURL("/search?q=Cozy");
  const screen = page.getByRole("region", { name: words.common.search });
  await waitForState(screen, "results");
  await expect(page.getByRole("searchbox")).toHaveValue("Cozy");
  for (const name of [/Test Orbit Hop/, /Test Mossy Maze/])
    await expect(screen.getByRole("link", { name })).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL("/g/test-orbit-hop");
  await waitForState(game(page), "ready");
});

test("the maker's name on a clip and on the game's page opens their page, and Back returns", async ({ page }) => {
  const name = "Test Maker Pixel";
  const maker = page.locator("[data-maker-page]");
  await openApp(page, "/g/test-orbit-hop");
  await clipLiesUnder(page);
  await game(page).getByRole("link", { name, exact: true }).click();
  await expect(page).toHaveURL("/@test-pixel");
  await expect(maker.getByRole("heading", { level: 1, name })).toBeVisible();
  await page.goBack();
  await waitForState(game(page), "ready");
  // The clip that lies under the page is the feed's own.
  await clipLiesUnder(page);
  await page.goBack();
  const clip = page.locator(".info").getByRole("link", { name, exact: true });
  await clip.click();
  await expect(page).toHaveURL("/@test-pixel");
  await expect(maker.getByRole("heading", { level: 1, name })).toBeVisible();
  await page.goBack();
  await expect(clip).toBeVisible();
  await clip.press("Enter");
  await expect(page).toHaveURL("/@test-pixel");
});

test("a maker's own name opens their page from the clip and the game, and keys keep it clear of the top row", async ({
  page,
}, info) => {
  const { db } = accountFixture(page, info, "618");
  const token = crypto.randomUUID(),
    name = "Test Maker Pixel";
  await db.session.create({ data: { userId: "seed-maker-pixel", token, expiresAt: new Date("2099-01-01") } });
  const value = encodeURIComponent(token + "." + (await makeSignature(token, secret)));
  await page.context().addCookies([{ name: "rk_session", value, url: "http://localhost:4173", httpOnly: true }]);
  try {
    await openApp(page, "/g/test-orbit-hop");
    await expect(game(page).locator(".own")).toBeVisible();
    const link = game(page).getByRole("link", { name, exact: true });
    // The stop after it is right under the top row, so the way back to it leads behind that.
    const next = page.getByRole("group", { name: w.tags }).getByRole("button").first();
    await next.focus();
    await next.evaluate(tag => {
      const row = document.querySelector(".top-wrap header")!.getBoundingClientRect().bottom;
      for (let box = tag.parentElement; box; box = box.parentElement)
        box.scrollTop += tag.getBoundingClientRect().top - row - 4;
    });
    await page.keyboard.press(tabKey(page).replace("Tab", "Shift+Tab"));
    await expect(link).toBeFocused();
    await expect
      .poll(async () => {
        const row = (await page.locator(".top-wrap header").boundingBox())!;
        return (await link.boundingBox())!.y - row.y - row.height;
      })
      .toBeGreaterThanOrEqual(0);
    await link.press("Enter");
    await expect(page).toHaveURL("/@test-pixel");
    await openApp(page, "/feed");
    await selectClip(page, "test-orbit-hop");
    await expect(button(page, "Follow")).toHaveCount(0);
    await page.locator(".info").getByRole("link", { name, exact: true }).click();
    await expect(page).toHaveURL("/@test-pixel");
  } finally {
    await db.session.deleteMany({ where: { token } });
    await db.$disconnect();
  }
});

test("a maker with no page of their own yet has a name that leads nowhere", async ({ page }) => {
  await openApp(page, "/g/" + HOME_GAME.slug);
  await expect(game(page).locator(".maker")).toContainText(HOME_GAME.maker);
  await expect(game(page).locator(".maker").getByRole("link")).toHaveCount(0);
});

test("a maker followed on their page is followed on the clip that Back returns to", async ({ page }, info) => {
  const someone = await player(page, info, "617");
  try {
    await openApp(page, "/feed");
    await selectClip(page, "test-orbit-hop");
    const info = page.locator(".info");
    await info.getByRole("link", { name: "Test Maker Pixel", exact: true }).click();
    await expect(page).toHaveURL("/@test-pixel");
    await page.locator("[data-maker-page] .follow").click();
    await expect.poll(() => someone.db.makerFollow.count({ where: { followerId: someone.id } })).toBe(1);
    await page.goBack();
    await expect(info.getByRole("link", { name: "Test Maker Pixel", exact: true })).toBeVisible();
    await expect(info.locator(".follow")).toHaveAttribute("aria-pressed", "true");
  } finally {
    await someone.finish();
  }
});

test("More from this maker opens the next game, and Back returns to the first", async ({ page }) => {
  await openApp(page, "/g/test-orbit-hop");
  const more = page
    .locator("section")
    .filter({ has: page.getByRole("heading", { name: w.more("Test Maker Pixel"), exact: true }) });
  await expect(more.getByRole("button", { name: /Test Orbit Hop/ })).toHaveCount(0);
  await fanClipsAreIn(page);
  await more.getByRole("button", { name: /Test Tide Racer/ }).click();
  await expect(page).toHaveURL("/g/test-tide-racer");
  await waitForState(game(page), "ready");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Test Tide Racer");
  // The game's clip lies under its page, at the same address, so the second Back leaves the game.
  await clipLiesUnder(page);
  await page.goBack();
  await waitForState(page.locator("[data-current=true] .clip"), "playing");
  await page.goBack();
  await expect(page).toHaveURL("/g/test-orbit-hop");
  await waitForState(game(page), "ready");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Test Orbit Hop");
});

test("a game that isn't there says so, keeps its 404, and leads to Search", async ({ page }) => {
  await presetConsent(page);
  for (const path of ["/g/no-such-game", "/g/no-such-game/reviews"]) {
    expect((await page.goto(path))!.status(), path).toBe(404);
    await waitForState(pageRoot(page), "ready");
    await waitForState(game(page), "missing");
    await expect(game(page)).toContainText(w.missing);
    await expect(game(page)).toContainText(w.missingLine);
  }
  await button(page, w.find).click();
  await expect(page).toHaveURL("/search");
  await waitForState(page.getByRole("region", { name: words.common.search }), "blank");
});

test("the game page with no connection says so, and it comes back with the connection", async ({ page, context }) => {
  await openApp(page, "/g/test-orbit-hop");
  await waitForState(game(page), "ready");
  try {
    await context.setOffline(true);
    await waitForState(game(page), "offline");
    await expect(page.getByRole("alert")).toContainText(words.noConnection.title);
  } finally {
    await context.setOffline(false);
  }
  await waitForState(game(page), "ready");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Test Orbit Hop");
});

test("a connection that is slow to come back still brings the game page back by itself", async ({ page, context }) => {
  await openApp(page, "/g/test-orbit-hop");
  await waitForState(game(page), "ready");
  // The browser says the network is back, but the first question gets no answer.
  let asked = 0;
  await page.route("**/health", route => (asked++ ? route.continue() : route.abort()));
  try {
    await context.setOffline(true);
    await waitForState(game(page), "offline");
  } finally {
    await context.setOffline(false);
  }
  await waitForState(game(page), "ready");
  expect(asked).toBe(2);
});

test("signed out, each button on the game page asks first, and the one pressed is kept after signing in", async ({
  page,
}, info) => {
  const { finish, db, id, phone, password, button: inCard } = await player(page, info, "720");
  const bell = "Get updates about Test Orbit Hop";
  try {
    await page.context().clearCookies();
    await openApp(page, "/g/test-orbit-hop");
    for (const name of [words.follow.follow, words.rail.repost, bell]) {
      await button(page, name).focus();
      await page.keyboard.press("Enter");
      await expect(inCard(words.signInAsk.make)).toBeVisible();
      if (name === bell) break;
      await page.keyboard.press("Escape");
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await expect(button(page, name)).toBeFocused();
      await expect(button(page, name)).toHaveAttribute("aria-pressed", "false");
    }
    await inCard(words.common.signIn).click();
    await page.getByLabel(words.field.phone, { exact: true }).fill(phone);
    await page.getByLabel(words.gettingIn.password).and(page.locator("input")).fill(password);
    await inCard(words.gettingIn.signIn).click();
    await expect(page).toHaveURL("/g/test-orbit-hop");
    await waitForState(button(page, bell), "on");
    expect(await db.gameFollow.findMany({ where: { userId: id }, select: { gameId: true } })).toEqual([
      { gameId: "seed-game-orbit" },
    ]);
    expect(await db.makerFollow.count({ where: { followerId: id } })).toBe(0);
    expect(await db.gameMark.count({ where: { userId: id } })).toBe(0);
  } finally {
    await finish();
  }
});

test("a press that someone came back from without signing in doesn't come true when they sign in later", async ({
  page,
}, info) => {
  const { finish, db, id, phone, password, button: inCard } = await player(page, info, "728");
  try {
    await page.context().clearCookies();
    await openApp(page, "/g/test-orbit-hop");
    await button(page, words.follow.follow).click();
    await inCard(words.common.signIn).click();
    await expect(page).toHaveURL("/sign-in?next=%2Fg%2Ftest-orbit-hop");
    // The address changes first. Back before the page does leaves the card over the game's page.
    await expect(page.getByLabel(words.gettingIn.password).and(page.locator("input"))).toBeVisible();
    await page.goBack();
    await expect(page).toHaveURL("/g/test-orbit-hop");
    await page.locator("header").getByRole("button", { name: words.common.signIn, exact: true }).click();
    await page.getByLabel(words.field.phone, { exact: true }).fill(phone);
    await page.getByLabel(words.gettingIn.password).and(page.locator("input")).fill(password);
    await inCard(words.gettingIn.signIn).click();
    await expect(page).toHaveURL("/g/test-orbit-hop");
    await waitForState(button(page, "Get updates about Test Orbit Hop"), "off");
    await expect(button(page, words.follow.follow)).toHaveAttribute("aria-pressed", "false");
    expect(await db.makerFollow.count({ where: { followerId: id } })).toBe(0);
  } finally {
    await finish();
  }
});

test("a report on a game that doesn't send keeps what was written and sends once on the next press", async ({
  page,
}, info) => {
  const { finish, db, id } = await player(page, info, "721");
  try {
    await openApp(page, "/g/test-tide-racer");
    await button(page, "Report this game").click();
    const report = page.locator("[data-game-report]");
    await waitForState(report, "rest");
    await report.getByRole("radio", { name: "Ads" }).click();
    await report.getByRole("textbox").fill("After each race.");
    await page.route("**/api/games/*/report", route => route.fulfill({ status: 503 }), { times: 1 });
    await button(page, "Send report").click();
    await waitForState(report, "failed");
    await expect(report.getByRole("textbox")).toHaveValue("After each race.");
    await expect(report.getByRole("radio", { name: "Ads" })).toBeChecked();
    expect(await db.gameReport.count({ where: { userId: id } })).toBe(0);
    await report.getByRole("button", { name: /^(Try again|Send report)$/ }).click();
    await waitForState(report, "thanks");
    expect(await db.gameReport.findMany({ where: { userId: id }, select: { reason: true, note: true } })).toEqual([
      { reason: "ads", note: "After each race." },
    ]);
  } finally {
    await finish();
  }
});

test("keys alone open the inner pages of a game, and Escape goes back a page at a time", async ({ page }) => {
  await openApp(page, "/feed");
  await waitForState(page.locator("[data-current=true] .clip"), "playing");
  await page.keyboard.press("i");
  await waitForState(game(page), "ready");
  const address = new URL(page.url()).pathname,
    all = button(page, w.allAchievements);
  for (let step = 0; step < 80 && !(await all.evaluate(el => el === document.activeElement)); step++)
    await page.keyboard.press(tabKey(page));
  await expect(all).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(address + "/achievements");
  await expect(button(page, w.back)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(address);
  await waitForState(game(page), "ready");
});

test("a game page or Play that breaks says so and leads to the feed", async ({ page }) => {
  // The same build, over a database that is down.
  for (const path of ["/g/test-orbit-hop", "/play/test-orbit-hop"]) {
    await openApp(page, "http://localhost:4174" + path);
    await expect(page.getByText(words.pageBroke.title)).toBeVisible();
    await expect(page.getByText(words.pageBroke.line)).toBeVisible();
    await expect(page.getByText(w.missing)).toHaveCount(0);
    await button(page, words.notFound.home).click();
    await expect(page).toHaveURL("http://localhost:4174/feed");
  }
});
