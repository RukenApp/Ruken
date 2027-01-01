import { selectClip } from "../support/feed-actions.ts";
import { player } from "../support/playing.ts";
import { expect, test, type Page } from "@playwright/test";
import { layoutProblems } from "../support/layout.ts";
import { clipLiesUnder, fanClipsAreIn } from "../support/game-page.ts";
import { openApp, pageRoot, presetConsent, tabKey } from "../support/phone.ts";
import { PAD, plugInPad, pressPad } from "../support/pad.ts";
import { pageHasSettled, waitForState } from "../support/wait.ts";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const game = (page: Page) => page.locator("[data-game-page]");
test("tapping a clip opens the bento game page with about, facts, updates, achievements, and media marks", async ({
  page,
}) => {
  await plugInPad(page);
  await openApp(page, "/feed");
  const current = page.locator("[data-current=true]");
  await waitForState(current.locator(".clip"), "playing");
  await page.keyboard.press("ArrowDown");
  await expect(page.locator("[data-entry]").nth(1)).toHaveAttribute("data-current", "true");
  await expect(page.locator("[data-moving]")).toHaveAttribute("data-moving", "no");
  // Keep a noninitial position for Back, with the seeded updates and achievements.
  const first = await page.locator("[data-entry]").first().getAttribute("data-slug");
  await selectClip(page, first === "test-orbit-hop" ? "test-mossy-maze" : "test-orbit-hop");
  const entry = await current.getAttribute("data-entry");
  const slug = await current.getAttribute("data-slug");
  await current.locator("video").click();
  await waitForState(game(page), "ready");
  await expect(page).toHaveURL("/g/" + slug);
  for (const title of ["About", "Good to know", "What's new", "Achievements"]) {
    const heading = page.getByRole("heading", { name: title, exact: true });
    await expect(heading).toBeVisible();
    // It starts where the words under it start.
    const body = page.locator("section").filter({ has: heading }).locator(".body");
    expect((await heading.boundingBox())!.x, title).toBe((await body.boundingBox())!.x);
  }
  await expect(game(page)).toContainText("Gamepad");
  await expect(game(page)).toContainText("First light");
  await expect(game(page)).toContainText("A faster fall");
  await expect(page.locator("[data-kind=picture]")).toHaveCount(3);
  await expect(page.locator("[data-kind=video]").first()).toContainText(/\d+:\d\d/);
  expect(await layoutProblems(page)).toEqual([]);
  await page.goBack();
  await waitForState(current.locator(".clip"), "playing");
  await expect(current).toHaveAttribute("data-entry", entry!);
  await page.locator(".info h1 a").focus();
  await page.keyboard.press("Enter");
  await waitForState(game(page), "ready");
  await button(page, "Back").click();
  await waitForState(current.locator(".clip"), "playing");
  await expect(current).toHaveAttribute("data-entry", entry!);
  await pressPad(page, 3);
  await waitForState(game(page), "ready");
  await page.reload();
  await waitForState(pageRoot(page), "ready");
  await waitForState(game(page), "ready");
  await pageHasSettled(page, "[data-game-page]");
  await button(page, "All updates").click();
  await expect(page.getByText("Ready to play", { exact: true })).toBeVisible();
  await button(page, "Back to game page").click();
  await button(page, "All achievements").click();
  await page.getByRole("radio", { name: "I have" }).click();
  await expect(page.getByText("You haven't earned any yet.")).toBeVisible();
  await page.getByRole("radio", { name: "Still to get" }).click();
  await expect(page.getByText("First light", { exact: true })).toBeVisible();
  await button(page, "Back").click();
  await waitForState(game(page).locator(".actions .play"), "play");
  await button(page, "Back").click();
  await waitForState(current.locator(".clip"), "playing");
  await expect(current).toHaveAttribute("data-slug", slug!);
  await page.keyboard.press("ArrowDown");
  await expect(current).not.toHaveAttribute("data-slug", slug!);
});

test("media thumbnails mark screenshots and videos and the viewer navigates with keyboard and gamepad", async ({
  page,
}) => {
  await plugInPad(page);
  await openApp(page, "/g/test-orbit-hop");
  const pictures = page.getByRole("button", { name: /^Picture / });
  const clips = page.getByRole("button", { name: /^Video / });
  await expect(pictures).toHaveCount(3);
  await expect(clips).toHaveCount(2);
  await expect(clips.first()).toContainText(/\d+:\d\d/);
  const opener = pictures.first();
  await opener.focus();
  await page.keyboard.press("Enter");
  const viewer = page.getByRole("dialog", { name: "Pictures and videos" });
  await waitForState(viewer, "picture");
  // The strip jumps between them. It gives way to dots sideways.
  const strip = viewer.locator(".strip .thumb");
  if (await strip.first().isVisible()) {
    await strip.first().press("Enter");
    await waitForState(viewer, "video");
    await expect(strip.first()).toHaveAttribute("aria-pressed", "true");
    await strip.nth(2).press("Enter");
    await waitForState(viewer, "picture");
  }
  await page.keyboard.press(tabKey(page));
  await expect(viewer.locator(":focus")).toHaveCount(1);
  const share = viewer.getByRole("button", { name: "Share" });
  await share.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog", { name: /Share Test Orbit Hop/ })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(share).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await waitForState(viewer, "video");
  await pressPad(page, PAD.right);
  await waitForState(viewer, "picture");
  await pressPad(page, PAD.right);
  await expect(viewer).toContainText("4 of 5");
  await pressPad(page, PAD.b);
  await expect(opener).toBeFocused();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Escape");
  await expect(opener).toBeFocused();
});

test("the top row signs a visitor in and brings them back to the game", async ({ page }) => {
  await openApp(page, "/g/test-orbit-hop");
  await expect(game(page).locator(".own")).toHaveCount(0);
  await page.locator("header").getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL("/sign-in?next=%2Fg%2Ftest-orbit-hop");
});

test("sign-in keeps the interrupted Play or Share destination", async ({ page }) => {
  await openApp(page, "/g/test-orbit-hop");
  await button(page, "Play").click();
  await page.getByRole("dialog").getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL("/sign-in?next=%2Fplay%2Ftest-orbit-hop");
  await openApp(page, "/g/test-orbit-hop");
  await button(page, "Share").click();
  await button(page, "Sign in to send it to friends").click();
  await button(page, "Make an account").click();
  await expect(page).toHaveURL("/sign-up?next=%2Fg%2Ftest-orbit-hop");
});

async function holdGameLookup(page: Page) {
  const path = "/g/test-orbit-hop";
  const lookup = path + "/__route.js";
  const release = Promise.withResolvers<void>();
  const requested = page.waitForRequest(lookup);
  await page.route(lookup, async route => {
    await release.promise;
    await route.continue();
  });
  await presetConsent(page);
  await page.goto(path, { waitUntil: "domcontentloaded" });
  await waitForState(pageRoot(page), "ready");
  await requested;
  return { path, lookup, release: release.resolve };
}

async function leaveDirectGame(page: Page, destination: "Sign in" | "All reviews") {
  const { path, lookup, release } = await holdGameLookup(page);
  const target = destination === "Sign in" ? "/sign-in?next=" + encodeURIComponent(path) : path + "/reviews";
  try {
    if (destination === "Sign in") {
      await button(page, "Report this game").click();
      await waitForState(page.locator("[data-game-report]"), "signedOut");
      await page.locator("[data-game-report]").getByRole("button", { name: "Sign in", exact: true }).click();
    } else {
      await page.getByRole("button", { name: /^All (?:\d+ )?reviews$/ }).click();
    }
    await expect(page).toHaveURL(target);
  } finally {
    release();
  }
  // Join the pending route import before checking where its continuations left us.
  await page.evaluate(async url => {
    await import(url);
  }, lookup);
  await pageHasSettled(page, "[data-page]");
  await expect(page).toHaveURL(target);
}

test("Sign in from Report survives a late game route lookup", async ({ page }) => {
  await leaveDirectGame(page, "Sign in");
});

test("All reviews survives a late game route lookup", async ({ page }) => {
  await leaveDirectGame(page, "All reviews");

  // A cached dynamic import still resolves asynchronously. Exporting then lets
  // match finish but holds the shallow goto until the next page is loading.
  const path = "/g/test-orbit-hop";
  await page.route(path + "/__route.js", route =>
    route.fulfill({
      contentType: "text/javascript",
      body: `
      import * as game from "./__route.js?original";
      let imports = 0;
      export function then(resolve) {
        if (++imports !== 2) return resolve(game);
        document.documentElement.dataset.pendingGame = "yes";
        window.addEventListener("release-game", () => resolve(game), { once: true });
      }
    `,
    }),
  );
  await openApp(page, path);
  await expect(page.locator("html")).toHaveAttribute("data-pending-game", "yes");
  const target = path + "/talks/new";
  await page.route(target + "/__data.json*", async route => {
    await page.evaluate(() => window.dispatchEvent(new Event("release-game")));
    await route.continue();
  });
  await button(page, "Start a talk").press("Enter");
  await waitForState(page.locator("[data-talk-form]"), "blank");
  await expect(page).toHaveURL(target);
});

/** Opens a game from a link and presses `name`, whose page `next` is looked up just as the game writes its clip into the history. */
async function pressWhileWriting(page: Page, name: RegExp, next: string) {
  await page.addInitScript(() => {
    const replace = history.replaceState;
    history.replaceState = function (...entry) {
      replace.apply(this, entry);
      if (JSON.stringify(entry[0]).includes("revealed")) window.dispatchEvent(new Event("release-next"));
    };
  });
  await page.route(next + "/__route.js", route =>
    route.fulfill({
      contentType: "text/javascript",
      body: `
      import * as game from "./__route.js?original";
      let released = false;
      const release = new Promise(done => window.addEventListener("release-next", () => { released = true; done(); }, { once: true }));
      export function then(resolve) {
        document.documentElement.dataset.pendingNext = "yes";
        if (released) resolve(game); else void release.then(() => resolve(game));
      }
    `,
    }),
  );
  const { release } = await holdGameLookup(page);
  await fanClipsAreIn(page);
  await page.getByRole("button", { name }).click();
  await expect(page.locator("html")).toHaveAttribute("data-pending-next", "yes");
  release();
  await expect(page).toHaveURL(next);
}

async function onFirstGame(page: Page) {
  await expect(page).toHaveURL("/g/test-orbit-hop");
  await waitForState(page.locator("[data-game-page]"), "ready");
  await expect(page.locator("[data-game-page]").getByRole("heading", { level: 1 })).toHaveText("Test Orbit Hop");
}

test("a press while a direct game link puts its clip under the page still opens the next game", async ({ page }) => {
  await pressWhileWriting(page, /Test Tide Racer/, "/g/test-tide-racer");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Test Tide Racer");
  // Its clip lies under it, and under that the first game's page.
  await clipLiesUnder(page);
  await page.goBack();
  await waitForState(page.locator("[data-current=true] .clip"), "playing");
  await page.goBack();
  await onFirstGame(page);
});

test("All reviews pressed while a direct game link puts its clip under the page still leads back to the game", async ({
  page,
}) => {
  await pressWhileWriting(page, /^All (?:\d+ )?reviews$/, "/g/test-orbit-hop/reviews");
  await page.goBack();
  await onFirstGame(page);
});

test("a press just before a direct game link puts its clip under the page still leads back to the game", async ({
  page,
}) => {
  // The next page's address is known, and only opening it is held. The game must not write its clip in that moment.
  const next = "/g/test-orbit-hop/reviews";
  await page.route(next + "/__route.js", route =>
    route.fulfill({
      contentType: "text/javascript",
      body: `
      import * as game from "./__route.js?original";
      let imports = 0;
      export function then(resolve) {
        // The page also looks it up ahead of a press.
        if (!window.pressing || ++imports !== 2) return resolve(game);
        document.documentElement.dataset.pendingNext = "yes";
        window.addEventListener("release-next", () => resolve(game), { once: true });
      }
    `,
    }),
  );
  await page.addInitScript(() => {
    const replace = history.replaceState;
    history.replaceState = function (...entry) {
      replace.apply(this, entry);
      if (JSON.stringify(entry[0]).includes("revealed")) window.dispatchEvent(new Event("release-next"));
    };
  });
  const { lookup, release } = await holdGameLookup(page);
  await page.evaluate(() => {
    Object.assign(window, { pressing: true });
  });
  await page.getByRole("button", { name: /^All (?:\d+ )?reviews$/ }).click();
  await expect(page.locator("html")).toHaveAttribute("data-pending-next", "yes");
  release();
  // The game looks its address up twice before it writes. A few more turns of the same, and it has written or left it.
  await page.evaluate(async url => {
    for (let turn = 0; turn < 5; turn++) {
      await import(url);
      await new Promise(requestAnimationFrame);
    }
    window.dispatchEvent(new Event("release-next"));
  }, lookup);
  await expect(page).toHaveURL(next);
  await page.goBack();
  await pageHasSettled(page, "[data-page]");
  await onFirstGame(page);
});

test("browser Back from a direct game link reveals its clip", async ({ page }) => {
  const { release } = await holdGameLookup(page);
  const entries = await page.evaluate(() => history.length);
  release();
  await expect.poll(() => page.evaluate(() => history.length)).toBe(entries + 1);
  await page.goBack();
  const current = page.locator("[data-current=true]");
  await waitForState(current.locator(".clip"), "playing");
  await expect(current).toHaveAttribute("data-slug", "test-orbit-hop");
  await expect(page).toHaveURL("/g/test-orbit-hop");
});

test("a player reports a game, changes the reason and takes back the report", async ({ page }) => {
  await openApp(page, "/g/test-orbit-hop");
  const report = page.locator("[data-game-report]");
  const open = () => button(page, "Report this game").click();
  await open();
  await waitForState(report, "signedOut");
  await expect(report).toContainText("Sign in to report a game.");
  await expect(report.getByRole("link", { name: "Contact Ruken" })).toHaveAttribute("href", "/contact");
  await report.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL("/sign-in?next=%2Fg%2Ftest-orbit-hop");
  const member = await player(page);
  try {
    await openApp(page, "/g/test-orbit-hop");
    await open();
    await waitForState(report, "rest");
    await expect(report.getByRole("radio")).toHaveCount(12);
    // The law wants more than a report for copied work and private pictures, so those two lead to its form.
    await report.getByRole("radio", { name: "Copied from someone else" }).click();
    await expect(report.getByRole("link", { name: "Tell us about copied work" })).toBeVisible();
    await report.getByRole("radio", { name: "A private picture" }).click();
    const [form] = await Promise.all([
      page.waitForEvent("popup"),
      report.getByRole("link", { name: "Get a private picture taken down" }).click(),
    ]);
    await expect(form).toHaveURL(/\/contact\/private-picture\?about=/);
    await expect(form.getByRole("textbox").first()).toHaveValue(/\/g\/test-orbit-hop$/);
    await form.close();
    await report.getByRole("radio", { name: "Ads" }).click();
    await expect(report.getByRole("link")).toHaveCount(0);
    await report.getByRole("textbox").fill("After each level.");
    await button(page, "Send report").click();
    await waitForState(report, "thanks");
    await button(page, "Done").click();
    await open();
    await waitForState(report, "rest");
    await expect(report.getByRole("textbox")).toHaveValue("After each level.");
    await report.getByRole("radio", { name: "Gambling" }).click();
    await button(page, "Save changes").click();
    await waitForState(report, "thanks");
    expect(await member.reports()).toEqual([{ reason: "gambling", note: "After each level." }]);
    await button(page, "Done").click();
    await open();
    await waitForState(report, "rest");
    await button(page, "Take back my report").click();
    await expect(report).toHaveCount(0);
    expect(await member.reports()).toEqual([]);
  } finally {
    await member.cleanup();
  }
});
