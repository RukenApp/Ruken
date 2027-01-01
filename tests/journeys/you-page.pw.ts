import { expect, test } from "@playwright/test";
import { makeSignature } from "better-auth/crypto";
import { words } from "../../src/lib/words/en.ts";
import { accountFixture, secret } from "../support/accounts.ts";
import { clip, player } from "../support/feed-actions.ts";
import { hold } from "../support/hold.ts";
import { openApp } from "../support/phone.ts";
import { waitForState } from "../support/wait.ts";

const rooms = ["/me", "/me/games", "/me/owned", "/me/feed", "/me/saved", "/me/liked", "/me/reposts", "/me/sent"];

test("the You page shows Keep playing with hours and the library's Played, Wishlist, and Playtests tabs", async ({
  page,
}, info) => {
  const { db, cleanup } = accountFixture(page, info, "781");
  const token = crypto.randomUUID();
  try {
    for (const path of rooms) {
      const response = await page.request.get(path, { maxRedirects: 0 });
      expect(response.status()).toBe(303);
      expect(response.headers()["cache-control"]).toContain("no-store");
      expect(decodeURIComponent(response.headers().location!)).toContain("/sign-in?next=" + path);
    }
    await db.session.create({ data: { userId: "seed-member-one", token, expiresAt: new Date("2099-01-01") } });
    await page.context().addCookies([
      {
        name: "rk_session",
        value: encodeURIComponent(token + "." + (await makeSignature(token, secret))),
        url: info.project.use.baseURL!,
        httpOnly: true,
      },
    ]);
    const missing = await page.goto("/me/missing");
    expect(missing?.status()).toBe(404);
    await expect(page.getByText(words.notFound.title)).toBeVisible();
    await openApp(page, "/feed");
    await page.getByRole("link", { name: "You", exact: true }).click();
    await waitForState(page.locator('[data-you="home"]'), "ready");
    await expect(page.locator('[data-you="home"]').getByRole("link", { name: /Orbit Hop/ })).toContainText(
      "Played 2 hours",
    );
    await expect(page.locator('[data-you="home"]').getByRole("link", { name: /Orbit Hop/ })).toHaveAttribute(
      "href",
      "/play/test-orbit-hop",
    );
    await page.getByRole("button", { name: /Game library/ }).click();
    const library = page.locator('[data-you="library"]');
    await waitForState(library, "ready");
    await expect(library).toContainText("2 hours");
    await expect(library).toContainText("20 minutes");
    await page.getByRole("tab", { name: "Wishlist" }).click();
    await expect(library).toContainText(/Out .*June/);
    await page.getByRole("tab", { name: "Playtests" }).click();
    await expect(library).toContainText("You're invited to test it");
    await expect(library).toContainText("You asked to test it");
    await openApp(page, "/me/owned");
    await expect(page.getByText("Nothing bought yet")).toBeVisible();
    for (const path of rooms) {
      const response = await page.request.get(path);
      expect(response.status()).toBe(200);
      expect(response.headers()["cache-control"]).toContain("no-store");
    }
  } finally {
    await db.session.deleteMany({ where: { token } });
    await cleanup();
  }
});

test("You opens your own page at Library, with Saved and Liked beside what others see", async ({ page }, info) => {
  const { db, id, finish } = await player(page, info, "700");
  const handle = "fern-" + id.slice(0, 8),
    gameId = "seed-game-orbit";
  try {
    await db.makerPage.create({ data: { userId: id, name: "Fern", handle, listed: true } });
    for (const kind of ["save", "like"] as const)
      await db.gameMark.create({ data: { userId: id, gameId, kind, madeAt: new Date() } });
    for (const path of ["/me", "/@" + handle]) {
      await openApp(page, path);
      await expect(page.getByRole("heading", { name: "Fern" })).toBeVisible();
      await expect(page.locator("main")).toContainText("ruken.io/@" + handle);
      await waitForState(page.locator('[data-you="home"]'), "empty");
      for (const [tab, count] of [
        ["Saved", 1],
        ["Liked", 1],
        ["Reposts", 0],
      ] as const) {
        await page.getByRole("tab", { name: tab }).click();
        await waitForState(page.locator('[data-person-tab="' + tab.toLowerCase() + '"]'), count ? "ready" : "empty");
        await expect(page.locator("main").getByRole("link", { name: "Test Orbit Hop" })).toHaveCount(count);
      }
    }
    // Nobody else gets the lists, in the page or in what it loads.
    await page.context().clearCookies({ name: "rk_session" });
    for (const path of ["/@" + handle, "/@" + handle + "/__data.json"]) {
      const body = await (await page.request.get(path)).text();
      expect(body, path).toContain(handle);
      expect(body, path).not.toContain("test-orbit-hop");
    }
  } finally {
    await finish();
  }
});

test("a later press wins over You while your page is still on its way", async ({ page }, info) => {
  const { db, id, finish } = await player(page, info, "786");
  const handle = "late-" + id.slice(0, 8);
  try {
    await db.makerPage.create({ data: { userId: id, name: "Fern", handle, listed: true } });
    await clip(page);
    const own = await hold(page, `**/@${handle}/__data.json*`);
    await page.getByRole("link", { name: "You", exact: true }).click();
    await own.asked;
    const search = await hold(page, "**/search/__data.json*");
    await page.getByRole("button", { name: words.common.search, exact: true }).first().click();
    await search.asked;
    // Yours comes first after all, and doesn't take the screen.
    await own.release();
    await search.release();
    await expect(page.getByRole("searchbox")).toBeVisible();
    await expect(page).toHaveURL("/search");
  } finally {
    await finish();
  }
});

test("a later press keeps its page when You answers after it", async ({ page }, info) => {
  const { db, id, finish } = await player(page, info, "710");
  const handle = "slow-" + id.slice(0, 8);
  const asked: string[] = [];
  try {
    await db.makerPage.create({ data: { userId: id, name: "Fern", handle, listed: true } });
    await clip(page);
    page.on("request", request => asked.push(new URL(request.url()).pathname));
    const you = await hold(page, "**/me/__data.json*");
    await page.getByRole("link", { name: "You", exact: true }).click();
    await you.asked;
    const search = await hold(page, "**/search/__data.json*");
    await page.getByRole("button", { name: words.common.search, exact: true }).first().click();
    await search.asked;
    await you.release();
    await search.release();
    await expect(page.getByRole("searchbox")).toBeVisible();
    await expect(page).toHaveURL("/search");
    expect(asked.filter(path => path === "/search/__data.json")).toHaveLength(1);
    expect(asked).not.toContain(`/@${handle}/__data.json`);
  } finally {
    await finish();
  }
});

test("You goes to your own username, and Back leaves it with one press", async ({ page, browser }, info) => {
  const { db, id, finish } = await player(page, info, "701");
  const handle = "fern-" + id.slice(0, 8),
    renamed = "moss-" + id.slice(0, 8);
  const you = page.locator("nav.menu").getByRole("link", { name: words.menu.you, exact: true });
  const guest = await browser.newPage({ baseURL: info.project.use.baseURL! });
  try {
    // Without a page of their own, You stands at its plain address.
    await openApp(page, "/me");
    await expect(page).toHaveURL("/me");
    await waitForState(page.locator('[data-you="home"]'), "empty");

    await db.makerPage.create({ data: { userId: id, name: "Fern", handle, listed: true } });
    const answer = await page.request.get("/me", { maxRedirects: 0 });
    expect(answer.status()).toBe(303);
    expect(answer.headers().location).toBe("/@" + handle);
    expect(answer.headers()["cache-control"]).toContain("no-store");

    await openApp(page, "/feed");
    await page.evaluate(() => (document.documentElement.dataset.samePage = "yes"));
    await you.click();
    await expect(page).toHaveURL("/@" + handle);
    await waitForState(page.locator('[data-you="home"]'), "empty");
    await expect(you).toHaveAttribute("aria-current", "page");
    // You again stays, and adds nothing for Back to go through.
    await you.click();
    await expect(page).toHaveURL("/@" + handle);
    await waitForState(page.locator('[data-you="home"]'), "empty");
    await page.goBack();
    await expect(page).toHaveURL("/feed");
    await page.goForward();
    await expect(page).toHaveURL("/@" + handle);
    await expect(page.locator("html")).toHaveAttribute("data-same-page", "yes");

    // Everyone else gets the page at that address without what is only theirs, and is asked to sign in at /me.
    await openApp(guest, "/@" + handle);
    await expect(guest.getByRole("heading", { name: "Fern" })).toBeVisible();
    await expect(guest.locator("[data-you]")).toHaveCount(0);
    await expect(guest.getByRole("tab", { name: "Saved" })).toHaveCount(0);
    await expect(guest.getByRole("button", { name: words.feed.settings })).toHaveCount(0);
    await guest.goto("/me");
    expect(new URL(guest.url()).searchParams.get("next")).toBe("/me");

    // A new username while the old one is one Back away, from another page of the app and from a whole new one.
    const feed = page.locator("nav.menu").getByRole("link", { name: words.menu.feed, exact: true });
    await feed.click();
    // The address changes before the page does, and Back in between never leaves the old one.
    await expect(feed).toHaveAttribute("aria-current", "page");
    await expect(page).toHaveURL("/feed");
    await db.makerPage.update({ where: { userId: id }, data: { handle: renamed } });
    await page.goBack();
    await expect(page).toHaveURL("/@" + renamed);
    await waitForState(page.locator('[data-you="home"]'), "empty");
    await openApp(page, "/settings");
    await db.makerPage.update({ where: { userId: id }, data: { handle } });
    await page.goBack();
    await expect(page).toHaveURL("/@" + handle);
    await waitForState(page.locator('[data-you="home"]'), "empty");
    // An address that never was theirs says so.
    await openApp(page, "/@" + renamed);
    await waitForState(page.locator("[data-maker-page]"), "gone");
    await expect(page).toHaveURL("/@" + renamed);
  } finally {
    await guest.close();
    await finish();
  }
});

test("saved, liked, reposted, and sent games are listed and each empty state shows", async ({ page }, info) => {
  const { db, id, finish } = await player(page, info, "782");
  try {
    const lists = ["saved", "liked", "reposts", "sent"];
    const empty = ["Nothing saved yet", "Nothing liked yet", "No reposts yet", "Nothing sent yet"];
    for (const [index, tab] of lists.entries()) {
      await openApp(page, "/me/" + tab + "?userId=seed-member-one");
      await waitForState(page.locator('[data-you="lists"]'), "empty");
      await expect(page.getByText(empty[index]!)).toBeVisible();
    }
    const gameId = "seed-game-orbit";
    for (const kind of ["save", "like", "repost"] as const)
      await db.gameMark.create({ data: { userId: id, gameId, kind, madeAt: new Date() } });
    for (const toId of ["seed-member-one", "seed-member-two"])
      await db.gameSend.create({ data: { fromId: id, toId, gameId, sentAt: new Date() } });
    await openApp(page, "/me/saved");
    for (const tab of lists) {
      if (tab !== "saved") await page.getByRole("tab", { name: tab, exact: false }).click();
      const grid = page.locator('[data-you="lists"][data-tab="' + tab + '"]');
      await waitForState(grid, "ready");
      await expect(grid.getByRole("link")).toHaveCount(1);
      await expect(grid.getByRole("link")).toContainText("Test Orbit Hop");
    }
    await expect(page.getByText("Sent to 2 friends")).toBeVisible();
    await db.wishlist.create({ data: { userId: id, gameId: "seed-game-soon", addedAt: new Date() } });
    await openApp(page, "/me/games");
    await page.getByRole("tab", { name: "Wishlist" }).click();
    await page.getByRole("button", { name: "Take it off" }).click();
    await expect(page.getByText("Nothing on your wishlist yet")).toBeVisible();
    await expect(page.getByRole("button", { name: "Undo" })).toBeFocused();
    await page.getByRole("button", { name: "Undo" }).click();
    await expect(page.getByText("Test Solar Hop")).toBeVisible();
  } finally {
    await db.gameSend.deleteMany({ where: { fromId: id } });
    await finish();
  }
});

test("wishlist Undo restores the original row and focus before and after release", async ({ page }, info) => {
  const { db, id, finish } = await player(page, info, "784");
  try {
    const games = ["seed-game-soon", "seed-game-orbit"];
    const rows = await Promise.all(
      games.map(gameId => db.wishlist.create({ data: { gameId, userId: id, addedAt: new Date() } })),
    );
    await openApp(page, "/me/games");
    await page.getByRole("tab", { name: "Wishlist" }).click();
    const toggle = (title: string) =>
      page
        .locator(".game")
        .filter({ hasText: title })
        .getByRole("button", { name: /Take it off/ });
    await page.route("**/wishlist", route => route.fulfill({ status: 503 }), { times: 1 });
    await toggle("Solar Hop").press("Enter");
    await expect(page.getByRole("button", { name: "Try again" })).toBeFocused();
    for (const [index, title] of [
      [1, "Orbit Hop"],
      [0, "Solar Hop"],
    ] as const) {
      const row = rows[index]!;
      const where = { userId: id, gameId: row.gameId };
      await toggle(title).press("Enter");
      const undo = page.getByRole("button", { name: "Undo" });
      await expect(undo).toBeFocused();
      expect(await db.wishlist.findFirst({ where })).toBeNull();
      await undo.press("Enter");
      await expect(toggle(title)).toBeFocused();
      expect(await db.wishlist.findFirst({ where })).toEqual(row);
    }
  } finally {
    await finish();
  }
});

test("Your feed shows what it learned, takes a chip off, turns learning off, and starts fresh with Undo", async ({
  page,
}, info) => {
  const { db, id, finish } = await player(page, info, "783");
  try {
    await db.user.update({ where: { id }, data: { feedPersonal: true } });
    for (const [value, direction] of [
      ["Racing", "more"],
      ["Jumping", "more"],
      ["Cute", "less"],
    ] as const)
      await db.feedTaste.create({
        data: { userId: id, direction, kind: "genre", value: value.toLowerCase(), createdAt: new Date() },
      });
    await openApp(page, "/me/feed");
    const feed = page.locator('[data-you="feed"]');
    await waitForState(feed, "ready");
    const chip = (name: string) => page.getByRole("button", { name: "Take it off: " + name });
    await page.route("**/api/me/feed/chips/*", route => route.fulfill({ status: 503 }), { times: 1 });
    await chip("Racing").press("Enter");
    await waitForState(feed, "failed");
    await waitForState(page.locator(".rk-switch"), "on");
    const retry = page.getByRole("button", { name: "Try again", exact: true });
    await expect(retry).toBeFocused();
    await retry.press("Enter");
    await expect(chip("Racing")).toHaveCount(0);
    await expect(feed.locator(".chips button:focus")).toHaveCount(1);
    for (const next of ["off", "on"]) {
      await page.getByRole("switch").click();
      await waitForState(page.locator(".rk-switch"), next);
      await expect(page.getByRole("switch")).toBeFocused();
      expect((await db.user.findUniqueOrThrow({ where: { id } })).feedPersonal).toBe(next === "on");
    }
    const keys: string[] = [];
    await page.route("**/api/me/feed/fresh", route => {
      keys.push(route.request().headers()["idempotency-key"]!);
      return keys.length === 1 ? route.fulfill({ status: 503 }) : route.continue();
    });
    await page.getByRole("button", { name: "Start my feed fresh" }).click();
    await waitForState(feed, "failed");
    await waitForState(page.locator(".rk-switch"), "on");
    await retry.click();
    await waitForState(feed, "fresh");
    await expect(page.getByRole("button", { name: "Done" })).toBeFocused();
    expect(keys).toEqual([expect.any(String), keys[0]]);
    expect(await db.feedTaste.count({ where: { userId: id } })).toBe(0);
    await page.getByRole("button", { name: "Undo" }).click();
    await waitForState(feed, "ready");
    await expect(chip("Cute")).toBeVisible();
    await expect(chip("Jumping")).toBeVisible();
    await expect(chip("Racing")).toHaveCount(0);
    await db.user.update({ where: { id }, data: { adultOn: new Date("2029-01-01") } });
    await openApp(page, "/me/feed");
    await waitForState(feed, "waiting-for-parent");
    // It can't be pressed, and a screen reader still reads what it waits for.
    const locked = feed.getByRole("switch", { name: "A parent says yes first" });
    await expect(locked).toBeDisabled();
    await expect(locked).toHaveAttribute("aria-checked", "false");
    await expect(chip("Cute")).toHaveCount(0);
  } finally {
    await finish();
  }
});
