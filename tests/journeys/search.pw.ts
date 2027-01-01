import { expect, test } from "@playwright/test";
import { words } from "../../src/lib/words/en.ts";
import { played } from "../support/activity.ts";
import { accountFixture } from "../support/accounts.ts";
import { player } from "../support/feed-actions.ts";
import { player as signedInPlayer } from "../support/playing.ts";
import { layoutProblems } from "../support/layout.ts";
import { PAD, plugInPad, pressPad } from "../support/pad.ts";
import { clipLiesUnder } from "../support/game-page.ts";
import { openApp, pageRoot, tabKey } from "../support/phone.ts";
import { waitForState } from "../support/wait.ts";

test("search finds games and listed makers, asks before following and clears", async ({ page }) => {
  await openApp(page, "/search");
  const screen = page.getByRole("region", { name: words.common.search });
  const field = page.getByRole("searchbox");
  await waitForState(screen, "blank");
  await expect(field).toBeFocused();
  await expect(field).toHaveAttribute("maxlength", "80");
  // One ring round the field, not a line and a glow beside it.
  const box = page.locator(".rk-field", { has: field });
  await expect(box).toHaveCSS("outline-style", "solid");
  await expect(box).toHaveCSS("box-shadow", "none");
  expect(await layoutProblems(page)).toEqual([]);
  const history = await page.evaluate(() => window.history.length);
  await page.keyboard.type("órbit");
  await waitForState(screen, "looking");
  await waitForState(screen, "results");
  const game = screen.getByRole("link", { name: /Test Orbit Hop/ });
  await expect(game).toHaveAttribute("href", "/g/test-orbit-hop");
  await expect(game.locator("img")).toHaveAttribute("src", /^\/media\/clips\/.*\/mp4\/upright-.*\/poster.jpg$/);
  await expect(screen.getByText(words.search.makers)).toHaveCount(0);
  await expect(field).toBeFocused();
  await page.keyboard.press(tabKey(page));
  await page.keyboard.press(tabKey(page));
  await expect(game).toBeFocused();
  await field.fill("pixel");
  await waitForState(screen, "results");
  await expect(screen.getByText(words.search.makers)).toBeVisible();
  await expect(screen.getByText("Test Cloud")).toHaveCount(0);
  await expect(screen.getByText("Test Night")).toHaveCount(0);
  await expect(screen.getByRole("button", { name: /Test Maker Pixel.*[1-9]\d* games?$/ })).toBeVisible();
  expect(await layoutProblems(page)).toEqual([]);
  const follow = screen.getByRole("button", { name: words.follow.follow });
  await follow.focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("button", { name: words.common.signIn })).toBeVisible();
  await expect(dialog.getByRole("button", { name: words.signInAsk.make })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(follow).toBeFocused();
  await field.fill("zzqx");
  await waitForState(screen, "nothing");
  await screen.getByRole("button", { name: words.field.clear }).click();
  await waitForState(screen, "blank");
  await expect(page).toHaveURL("/search");
  expect(await page.evaluate(() => window.history.length)).toBe(history);
});

test("Back and Forward restore the search field and results", async ({ page }) => {
  await openApp(page, "/search?q=orbit");
  const screen = page.getByRole("region", { name: words.common.search });
  const field = page.getByRole("searchbox");
  await waitForState(screen, "results");
  await field.fill("orbit ");
  await expect(screen).toHaveAttribute("data-state", "results");
  await expect(field).toHaveValue("orbit ");

  // Typing replaces history. Follow a link through the client router to add a separate entry.
  await page.evaluate(() => {
    const link = document.createElement("a");
    link.href = "/search";
    document.body.append(link);
    link.click();
    link.remove();
  });
  await waitForState(screen, "blank");
  await expect(field).toHaveValue("");
  await page.goBack();
  await waitForState(screen, "results");
  await expect(field).toHaveValue("orbit");
  await expect(screen.getByRole("link", { name: /Test Orbit Hop/ })).toBeVisible();
  await page.goForward();
  await waitForState(screen, "blank");
  await expect(field).toHaveValue("");
});

test("search retries a failed lookup and shows the recovered answer", async ({ page }) => {
  await openApp(page, "http://localhost:4174/search?q=orbit");
  const screen = page.getByRole("region", { name: words.common.search });
  await waitForState(screen, "failed");
  expect(await layoutProblems(page)).toEqual([]);
  // Let the retry reach the same build with its working database.
  await page.route("**/search/**", async route => {
    const response = await route.fetch({ url: route.request().url().replace(":4174/", ":4173/") });
    await route.fulfill({ response });
  });
  await screen.getByRole("button", { name: words.common.tryAgain }).click();
  await waitForState(screen, "results");
});

test("the gamepad opens the search keyboard, types and erases", async ({ page }) => {
  await plugInPad(page);
  await openApp(page, "/search");
  const field = page.getByRole("searchbox");
  await expect(field).toBeFocused();
  await pressPad(page, PAD.a);
  const keys = page.getByRole("group", { name: words.keyboard.label });
  await waitForState(keys, "letters");
  await pressPad(page, PAD.a);
  await expect(field).toHaveValue("e");
  await pressPad(page, PAD.x);
  await expect(field).toHaveValue("");
  await pressPad(page, PAD.menu);
  await expect(keys).toHaveCount(0);
});

test("a late answer cannot replace the latest search", async ({ page }) => {
  await openApp(page, "/search");
  const screen = page.getByRole("region", { name: words.common.search });
  const field = page.getByRole("searchbox");
  async function holdSearch(term: string) {
    let held = false;
    const release = Promise.withResolvers<void>();
    let finished = false;
    await page.route(`**/search/__data.json?*q=${term}*`, async route => {
      const response = await route.fetch();
      held = true;
      await release.promise;
      await route.fulfill({ response });
      finished = true;
    });
    await field.fill(term);
    await expect.poll(() => held).toBe(true);
    return async () => {
      release.resolve();
      await expect.poll(() => finished).toBe(true);
    };
  }

  const releaseOrbit = await holdSearch("orbit");
  await field.fill("tide");
  await waitForState(screen, "results");
  await releaseOrbit();
  await expect(page).toHaveURL("/search?q=tide");
  await expect(screen.getByRole("link")).toHaveAttribute("href", "/g/test-tide-racer");

  await openApp(page, "/search");
  const releaseMoss = await holdSearch("moss");
  await screen.getByRole("button", { name: words.field.clear }).click();
  await waitForState(screen, "blank");
  await releaseMoss();
  await expect(screen).toHaveAttribute("data-state", "blank");
  await expect(field).toHaveValue("");
  await expect(page).toHaveURL("/search");
});

test("a game found in Search opens, and Back brings the results back", async ({ page }) => {
  await openApp(page, "/search");
  const screen = page.getByRole("region", { name: words.common.search });
  await page.getByRole("searchbox").fill("mossy");
  await waitForState(screen, "results");
  await screen.getByRole("link", { name: /Test Mossy Maze/ }).click();
  await expect(page).toHaveURL("/g/test-mossy-maze");
  await waitForState(page.locator("[data-game-page]"), "ready");
  // The game's clip lies under its page, at the same address, so the second Back leaves the game.
  await clipLiesUnder(page);
  await page.goBack();
  await waitForState(page.locator("[data-current=true] .clip"), "playing");
  await page.goBack();
  await waitForState(screen, "results");
  await expect(page.getByRole("searchbox")).toHaveValue("mossy");
  await expect(screen.getByRole("link", { name: /Test Mossy Maze/ })).toBeVisible();
});

test("a player follows a maker from Search and opens their page", async ({ page }, info) => {
  const { finish, db, id } = await player(page, info, "718");
  try {
    await openApp(page, "/search?q=test%20maker%20pixel");
    const screen = page.getByRole("region", { name: words.common.search });
    await waitForState(screen, "results");
    await screen.getByRole("button", { name: words.follow.follow, exact: true }).click();
    const following = screen.getByRole("button", { name: words.follow.following, exact: true });
    await expect(following).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    expect(await db.makerFollow.findMany({ where: { followerId: id }, select: { makerId: true } })).toEqual([
      { makerId: "seed-maker-pixel" },
    ]);
    await openApp(page, "/search?q=test%20maker%20pixel");
    await following.click();
    await expect(page.getByText("Stopped following Test Maker Pixel")).toBeVisible();
    await page.getByRole("button", { name: words.common.undo, exact: true }).click();
    await expect(following).toHaveAttribute("aria-pressed", "true");
    await screen.getByRole("button", { name: /Test Maker Pixel.*games?$/ }).click();
    await expect(page).toHaveURL("/@test-pixel");
    await waitForState(pageRoot(page), "ready");
    await expect(page.getByRole("heading", { name: "Test Maker Pixel" })).toBeVisible();
  } finally {
    await finish();
  }
});

test("a maker followed in Search while signed out is followed after signing in", async ({ page }, info) => {
  const { finish, db, id, phone, password, button } = await player(page, info, "719");
  try {
    await page.context().clearCookies();
    await openApp(page, "/search?q=test%20maker%20pixel");
    const screen = page.getByRole("region", { name: words.common.search });
    await waitForState(screen, "results");
    await screen.getByRole("button", { name: words.follow.follow, exact: true }).click();
    await button(words.common.signIn).click();
    await page.getByLabel(words.field.phone, { exact: true }).fill(phone);
    await page.getByLabel(words.gettingIn.password).and(page.locator("input")).fill(password);
    await button(words.gettingIn.signIn).click();
    await expect(page).toHaveURL("/search?q=test%20maker%20pixel");
    await expect(screen.getByRole("button", { name: words.follow.following, exact: true })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(await db.makerFollow.count({ where: { followerId: id, makerId: "seed-maker-pixel" } })).toBe(1);
  } finally {
    await finish();
  }
});

test.describe("plain form", () => {
  test.use({ javaScriptEnabled: false });
  test("Enter searches without JavaScript", async ({ page }) => {
    await page.goto("/search");
    const field = page.getByRole("searchbox");
    await field.fill("orbit");
    await field.press("Enter");
    await waitForState(page.getByRole("region", { name: words.common.search }), "results");
    await expect(page.getByRole("link", { name: /Test Orbit Hop/ })).toHaveAttribute("href", "/g/test-orbit-hop");
  });
});

test("before anything is typed, Search shows the newest games and the kinds to pick from", async ({ page }) => {
  await openApp(page, "/search");
  const screen = page.getByRole("region", { name: words.common.search });
  await waitForState(screen, "blank");
  await expect(screen.getByRole("heading", { name: words.search.fresh })).toBeVisible();
  // Nobody is signed in, so there is nothing of theirs to go back to.
  await expect(screen.getByRole("heading", { name: words.playCard.keep })).toHaveCount(0);
  await expect(screen.getByRole("link", { name: /Test Orbit Hop/ })).toHaveAttribute("href", "/g/test-orbit-hop");
  expect(await layoutProblems(page)).toEqual([]);
  const kind = screen.getByRole("group", { name: words.search.kinds }).getByRole("radio").first();
  const said = (await kind.textContent())!.trim();
  await kind.click();
  await waitForState(screen, "results");
  await expect(page.getByRole("searchbox")).toHaveValue(said);
  await expect(page).toHaveURL("/search?q=" + encodeURIComponent(said));
  await page.getByRole("searchbox").fill("");
  await waitForState(screen, "blank");
  await expect(kind).toBeVisible();
  // Picked with a key, the chip goes and the focus is not lost with it.
  await kind.focus();
  await page.keyboard.press("Space");
  await expect(page.getByRole("searchbox")).toBeFocused();
  await waitForState(screen, "results");
});

test("a player goes straight back into the game they played last, from the top of Search", async ({ page }, info) => {
  // An account of its own, left behind: what somebody played is never deleted.
  await signedInPlayer(page);
  const { db } = accountFixture(page, info, "726");
  try {
    const cookie = (await page.context().cookies()).find(({ name }) => name === "rk_session")!;
    const token = decodeURIComponent(cookie.value).split(".")[0]!;
    const { userId } = await db.session.findUniqueOrThrow({ where: { token } });
    const at = new Date(Date.now() - 86_400_000);
    await played(db, userId, "seed-game-orbit", at, new Date(+at + 30_000));
    await openApp(page, "/search");
    const screen = page.getByRole("region", { name: words.common.search });
    await expect(screen.getByRole("heading").first()).toHaveText(words.playCard.keep);
    const game = screen.getByRole("link", { name: /Test Orbit Hop/ }).first();
    await expect(game).toHaveAttribute("href", "/play/test-orbit-hop");
    expect(await layoutProblems(page)).toEqual([]);
  } finally {
    await db.$disconnect();
  }
});
