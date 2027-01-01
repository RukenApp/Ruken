import { expect, test, type Page } from "@playwright/test";
import type { FeedPage } from "../../src/features/feed/service.ts";
import { words } from "../../src/lib/words/en.ts";
import { clip, player, selectClip } from "../support/feed-actions.ts";
import { hold } from "../support/hold.ts";
import { PAD, plugInPad, pressPad } from "../support/pad.ts";
import { openApp, presetConsent } from "../support/phone.ts";
import { player as member, playing } from "../support/playing.ts";
import { pageHasSettled, waitForState } from "../support/wait.ts";

const feed = (page: Page) => page.locator("[data-feed]");
const ids = (page: Page) => page.locator("[data-id]").evaluateAll(nodes => nodes.map(n => n.getAttribute("data-id")));
/** Only the seeded games, in the order given: another journey's game can come and go in Fresh at any time. */
const seeded = (all: (string | null)[]) => all.filter(id => id?.startsWith("seed-game-"));
async function last(page: Page) {
  await page.locator("[data-moving]").evaluate(el => el.scrollTo({ top: el.scrollHeight, behavior: "instant" }));
}
async function continued(page: Page, before: (string | null)[]) {
  const next = page.locator("[data-id]").nth(before.length);
  await expect(next).toHaveAttribute("data-current", "true");
  await waitForState(next.locator(".clip"), "playing");
  await waitForState(feed(page), "ready");
  expect((await ids(page)).slice(0, before.length)).toEqual(before);
  expect(await next.getAttribute("data-id")).not.toBe(before.at(-1));
}
test("repeated pages never reorder the list and Watch them again resets it", async ({ page }) => {
  await openApp(page, "/feed");
  await waitForState(feed(page), "ready");
  const before = await ids(page);
  expect(seeded(before).length).toBeGreaterThan(1);
  await last(page);
  await continued(page, before);
  const grown = await ids(page);
  await page.route("**/api/feed?*", route => route.fulfill({ json: { clips: [], next: null } }));
  await last(page);
  await waitForState(feed(page), "end");
  expect(await ids(page)).toEqual(grown);
  await page.getByRole("button", { name: "Watch them again" }).click();
  await waitForState(feed(page), "ready");
  await waitForState(page.locator("[data-current=true] .clip"), "playing");
  expect(seeded(await ids(page))).toEqual(seeded(before));
  await expect(page.locator("[data-id]").first()).toHaveAttribute("data-current", "true");
});
test("Fresh keeps playing and prefetching past a caught-up marker", async ({ page }) => {
  await openApp(page, "/feed");
  await waitForState(feed(page), "ready");
  const before = await ids(page);
  const end = page.getByRole("heading", { name: "That's all for now" });
  let expected = before;
  await page.route(
    "**/api/feed?*",
    async route => {
      const response = await route.fetch();
      const data: FeedPage = await response.json();
      expect(data.next).not.toBeNull();
      expect(data.clips.length).toBeGreaterThan(2);
      expected = before.concat(data.clips.map(clip => clip.id));
      await route.fulfill({ response, json: { ...data, caughtUp: data.clips[1]!.key } });
    },
    { times: 1 },
  );
  await last(page);
  await continued(page, before);
  expect(await ids(page)).toEqual(expected);
  await expect(end).toHaveCount(0);
  await last(page);
  await continued(page, expected);
  await expect(end).toHaveCount(0);
});
test("prefetch leaves a swipe between clips in place", async ({ page }) => {
  await openApp(page, "/feed");
  await waitForState(feed(page), "ready");
  const count = await page.locator("[data-entry]").count();
  const pager = page.locator("[data-moving]");
  // Hold a fractional scroll position while the page arrives, without a browser snap on release.
  const top = await pager.evaluate((el, count) => {
    (el as HTMLElement).style.scrollSnapType = "none";
    el.scrollTop = (count - 1.75) * el.clientHeight;
    return el.scrollTop;
  }, count);
  await expect(page.locator("[data-entry]").nth(count)).toBeAttached();
  await expect(page.locator("[data-entry]").nth(count - 2)).toHaveAttribute("data-current", "true");
  expect(await pager.evaluate(el => el.scrollTop)).toBe(top);
});
test("going offline keeps clips and retry plays the first new clip", async ({ page, context }) => {
  await openApp(page, "/feed");
  await waitForState(page.locator("[data-current=true] .clip"), "playing");
  const before = await ids(page);
  await context.setOffline(true);
  await waitForState(feed(page), "offline");
  expect(await ids(page)).toEqual(before);
  await expect(page.getByRole("alert")).toHaveCount(0);
  await last(page);
  await expect(page.getByRole("heading", { name: "No connection" })).toBeVisible();
  await context.setOffline(false);
  await page.getByRole("button", { name: "Try again" }).click();
  await continued(page, before);
});
test("leaving during pagination returns to a ready feed", async ({ page }) => {
  await openApp(page, "/feed");
  await waitForState(feed(page), "ready");
  await page.route("**/api/feed?*", () => {});
  await last(page);
  await waitForState(feed(page), "loadingMore");
  await page.getByRole("button", { name: "Search" }).click();
  await expect(page.getByRole("searchbox")).toBeVisible();
  await page.goBack();
  await waitForState(feed(page), "ready");
});
test("Back keeps the clips someone left, though a first page comes late", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await openApp(page, "/feed");
  await waitForState(feed(page), "ready");
  const before = await ids(page);
  await page.getByRole("button", { name: "Search" }).click();
  await expect(page.getByRole("searchbox")).toBeVisible();
  // The answer to Back has no clips yet (-1 is Kit's undefined), so the feed asks again for its first page.
  const address = "**/feed/__data.json*";
  const late = await hold(page, address);
  await page.route(
    address,
    async route => {
      const answer = await (await route.fetch()).json();
      for (const node of answer.nodes) if (node?.data?.[0] && "first" in node.data[0]) node.data[0].first = -1;
      await route.fulfill({ json: answer });
    },
    { times: 1 },
  );
  await page.goBack();
  await late.asked;
  await waitForState(feed(page), "ready");
  await late.release();
  await pageHasSettled(page);
  await waitForState(feed(page), "ready");
  expect(errors).toEqual([]);
  expect((await ids(page)).slice(0, before.length)).toEqual(before);
});
test("a slow first page shows loading, failure and a working retry", async ({ page }) => {
  await presetConsent(page);
  await page.goto("http://localhost:4176/feed", { waitUntil: "commit" });
  await waitForState(feed(page), "loading");
  await waitForState(page.locator("[data-page]"), "ready");
  await waitForState(feed(page), "failed");
  await page.route("**/feed/**", async route => {
    const response = await route.fetch({ url: route.request().url().replace(":4176/", ":4173/") });
    await route.fulfill({ response });
  });
  await page.getByRole("button", { name: "Try again" }).click();
  await waitForState(feed(page), "ready");
});
test("leaving while the first page is on its way is not undone", async ({ page }) => {
  await presetConsent(page);
  const asked = page.waitForRequest("**/feed/__data.json*");
  await page.goto("http://localhost:4176/feed", { waitUntil: "commit" });
  await asked;
  await page.goto("http://localhost:4176/privacy");
  await waitForState(page.locator(".long-read"), "ready");
  await expect(page).toHaveURL("http://localhost:4176/privacy");
});
test("failed pagination retries without replacing a shown clip", async ({ page }) => {
  await openApp(page, "/feed");
  await waitForState(feed(page), "ready");
  const before = await ids(page);
  await page.route("**/api/feed?*", r => r.fulfill({ status: 503 }), { times: 1 });
  await last(page);
  await waitForState(feed(page), "moreFailed");
  await page.getByRole("button", { name: "Try again" }).click();
  await continued(page, before);
});
const signedOut = { Followed: "Sign in to see makers you follow", "Your turn": "Sign in to see games friends send" };
async function openFollowed(page: Page) {
  await openApp(page, "/feed");
  await waitForState(feed(page), "ready");
  await page.getByRole("tab", { name: "Followed" }).click();
  await expect(page.getByRole("heading", { name: signedOut.Followed })).toBeVisible();
}
test("an account button pressed while a tab is on its way opens at once, and the late tab leaves it alone", async ({
  page,
}) => {
  const sheet = page.locator("[data-sheet]");
  const phone = page.getByLabel(words.field.phone, { exact: true });
  // A tab first asks which page its address is, then for that page's data. A press can land during either.
  for (const held of ["__route.js", "__data.json*"]) {
    for (const action of ["Sign in", "Make an account"]) {
      await openFollowed(page);
      const tab = await hold(page, "**/feed/your-turn/" + held);
      await page.getByRole("tab", { name: "Your turn" }).click();
      await tab.asked;
      await page.getByRole("button", { name: action, exact: true }).click();
      await waitForState(sheet, "blank");
      await phone.fill("555");
      await tab.release("**/feed/your-turn/__data.json*");
      await pageHasSettled(page);
      await expect(phone).toBeFocused();
      await expect(phone).toHaveValue(/555/);
      await page.getByRole("button", { name: "Close", exact: true }).click();
      await expect(sheet).toHaveCount(0);
      // Back where the button was, and the tab still answers.
      await expect(page.getByRole("heading", { name: signedOut.Followed })).toBeVisible();
      await expect(page.getByRole("tab", { name: "Followed" })).toHaveAttribute("aria-selected", "true");
      await page.getByRole("tab", { name: "Your turn" }).click();
      await expect(page.getByRole("heading", { name: signedOut["Your turn"] })).toBeVisible();
      await page.unrouteAll();
    }
  }
});
test("a tab, Search or Back pressed after an account button wins over its late sheet", async ({ page }) => {
  await plugInPad(page);
  const fresh = page.getByRole("tab", { name: "Fresh" });
  const later: [() => Promise<unknown>, string][] = [
    [() => fresh.click(), "/feed"],
    [
      async () => {
        await fresh.focus();
        await page.keyboard.press("Enter");
      },
      "/feed",
    ],
    [() => pressPad(page, PAD.lb), "/feed"],
    [() => page.goBack(), "/feed"],
    [() => page.getByRole("button", { name: "Search" }).click(), "/search"],
  ];
  for (const [press, address] of later) {
    await openFollowed(page);
    const sheet = await hold(page, "**/sign-in/__route.js");
    // Held too, so the sheet's answer comes while the later press is still on its way.
    const next = await hold(page, "**" + address + "/__data.json*");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await sheet.asked;
    await press();
    await next.asked;
    await sheet.release();
    await pageHasSettled(page);
    await expect(page.locator("[data-sheet]")).toHaveCount(0);
    await next.release();
    await expect(page).toHaveURL(address);
    await pageHasSettled(page);
    await expect(page.locator("[data-sheet]")).toHaveCount(0);
    await page.unrouteAll();
  }
});
test("Search or Back pressed after a tab wins over the late tab", async ({ page }) => {
  for (const [press, address] of [
    [() => page.getByRole("button", { name: "Search" }).click(), "/search"],
    [() => page.goBack(), "/feed"],
  ] as const) {
    await openFollowed(page);
    const tab = await hold(page, "**/feed/your-turn/__route.js");
    await page.getByRole("tab", { name: "Your turn" }).click();
    await tab.asked;
    await press();
    await expect(page).toHaveURL(address);
    await tab.release("**/feed/your-turn/__data.json*");
    await pageHasSettled(page);
    await expect(page).toHaveURL(address);
    await page.unrouteAll();
  }
});
test("a tab pressed after Search or a game wins, though theirs answers first", async ({ page }) => {
  for (const [press, address] of [
    [() => page.getByRole("button", { name: "Search" }).click(), "**/search/__data.json*"],
    [() => page.keyboard.press("i"), "**/g/*/__data.json*"],
  ] as const) {
    await openApp(page, "/feed");
    await waitForState(page.locator("[data-current=true] .clip"), "playing");
    const first = await hold(page, address);
    const tab = await hold(page, "**/feed/your-turn/__route.js");
    await press();
    await first.asked;
    await page.getByRole("tab", { name: "Your turn" }).click();
    await tab.asked;
    await first.release();
    await pageHasSettled(page);
    await expect(page).toHaveURL("/feed");
    await tab.release();
    await expect(page.getByRole("heading", { name: signedOut["Your turn"] })).toBeVisible();
    await expect(page).toHaveURL("/feed/your-turn");
    await page.unrouteAll();
  }
});
test("a stuck tab pressed again asks again, and leaves the page behind it alone", async ({ page }) => {
  const turn = page.getByRole("tab", { name: "Your turn" });
  const presses = [
    () => turn.click(),
    async () => {
      await turn.focus();
      await page.keyboard.press("Enter");
    },
    async () => {
      await page.getByRole("tab", { name: "Fresh" }).click();
      // Fresh leaves the shared game's address for the feed's own. A press in the middle of that asks for the game once more
      // and throws the answer away; the next test has that press.
      await expect(page).toHaveURL("/feed");
      // The address changes just before the page does.
      await expect(page.locator("[data-current=true]")).not.toHaveAttribute("data-slug", "test-orbit-hop");
      await turn.click();
    },
  ];
  for (const path of ["/feed", "/g/test-orbit-hop"]) {
    for (const again of presses) {
      // Both set before the page opens: a busy Chromium page can send a request past a route set just before it. The newer
      // one is asked first, and only once.
      const answer = await hold(page, "**/feed/your-turn/__data.json*");
      const stuck = Promise.withResolvers<void>();
      await page.route("**/feed/your-turn/__data.json*", () => stuck.resolve(), { times: 1 });
      await openApp(page, path);
      // Back from a shared game shows the feed, still at the game's address.
      if (path !== "/feed") await page.getByRole("button", { name: "Back", exact: true }).click();
      await waitForState(page.locator("[data-current=true] .clip"), "playing");
      const loads: string[] = [];
      page.on("request", request => {
        if (new URL(request.url()).pathname === path + "/__data.json") loads.push(request.url());
      });
      await turn.click();
      await stuck.promise;
      await again();
      await answer.asked;
      await expect(page.locator("[data-current=true] .clip")).toBeVisible();
      expect(loads).toEqual([]);
      await answer.release();
      await expect(page.getByRole("heading", { name: signedOut["Your turn"] })).toBeVisible();
      page.removeAllListeners("request");
      await page.unrouteAll();
    }
  }
});
test("a tab pressed just as another tab's page comes in still opens", async ({ page }) => {
  // With Your turn stuck, Fresh leaves the shared game's address for the feed's own. This presses Your turn again in the
  // middle of that.
  const stuck = Promise.withResolvers<void>();
  await page.route("**/feed/your-turn/__data.json*", () => stuck.resolve(), { times: 1 });
  await page.addInitScript(() => {
    const push = history.pushState;
    history.pushState = function (state, unused, url) {
      if (new URL(String(url), location.href).pathname === "/feed") {
        document.documentElement.dataset.pressed = "yes";
        [...document.querySelectorAll<HTMLElement>("[role=tab]")]
          .find(tab => tab.textContent.includes("Your turn"))!
          .click();
      }
      push.call(this, state, unused, url);
    };
  });
  await openApp(page, "/g/test-orbit-hop");
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await waitForState(page.locator("[data-current=true] .clip"), "playing");
  await page.getByRole("tab", { name: "Your turn" }).click();
  await stuck.promise;
  await page.getByRole("tab", { name: "Fresh" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-pressed", "yes");
  await expect(page.getByRole("heading", { name: signedOut["Your turn"] })).toBeVisible();
  await expect(page).toHaveURL("/feed/your-turn");
});
test("a tab whose address could not be asked for goes out, and works when pressed again", async ({ page }) => {
  await openApp(page, "/feed");
  await waitForState(feed(page), "ready");
  const address = "**/feed/your-turn/__route.js";
  await page.route(address, route => route.abort());
  const failed = page.waitForEvent("requestfailed", request => request.url().endsWith("/feed/your-turn/__route.js"));
  const turn = page.getByRole("tab", { name: "Your turn" });
  await turn.click();
  await failed;
  await expect(page.getByRole("tab", { name: "Fresh" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByText(words.list.didntLoad)).toBeVisible();
  await page.unroute(address);
  await turn.click();
  await expect(page.getByRole("heading", { name: signedOut["Your turn"] })).toBeVisible();
});
test("a swipe made before the page's script arrives keeps its place", async ({ page }) => {
  await presetConsent(page);
  const release = Promise.withResolvers<void>();
  await page.route("**/_app/immutable/**/*.js", async route => {
    await release.promise;
    await route.continue();
  });
  // A slow server leaves the clips out of its first page.
  await expect(async () => {
    const answer = await page.goto("/feed", { waitUntil: "commit" });
    expect(await answer!.text()).toContain("data-id=");
  }).toPass();
  const second = page.locator("[data-id]").nth(1);
  const id = (await second.getAttribute("data-id"))!;
  // The styles make it scroll, and they can come after the clips.
  await expect(page.locator("[data-moving]")).toHaveCSS("overflow-y", "auto");
  await second.evaluate(el => el.scrollIntoView({ behavior: "instant" }));
  await expect(second).toBeInViewport({ ratio: 0.9 });
  // The server's page still says the first clip is the current one.
  await expect(page.locator("[data-id]").first()).toHaveAttribute("data-current", "true");
  release.resolve();
  await expect(page.locator("[data-current=true]")).toHaveAttribute("data-id", id);
  await waitForState(page.locator("[data-current=true] .clip"), "playing");
  await expect(second).toBeInViewport({ ratio: 0.9 });
});

test("playing from a clip and pressing Back returns to that clip", async ({ page }) => {
  const { cleanup } = await member(page);
  try {
    await clip(page);
    await page.keyboard.press("ArrowDown");
    const current = page.locator("[data-current=true]");
    await expect(page.locator("[data-entry]").nth(1)).toHaveAttribute("data-current", "true");
    await selectClip(page, "test-orbit-hop");
    const entry = await current.getAttribute("data-entry");
    await page.locator(".info .play").click();
    await expect(page).toHaveURL("/play/test-orbit-hop");
    await playing(page);
    await page.goBack();
    await expect(page).toHaveURL("/feed");
    await waitForState(current.locator(".clip"), "playing");
    await expect(current).toHaveAttribute("data-entry", entry!);
  } finally {
    await cleanup();
  }
});

test("More or less like this that doesn't load offers Try again, and a choice that didn't save can be made again", async ({
  page,
}, info) => {
  const { finish, db, id } = await player(page, info, "723");
  try {
    await clip(page, "test-orbit-hop");
    await page.route("**/api/games/*/taste", route => route.fulfill({ status: 503 }), { times: 1 });
    await page.getByRole("button", { name: /^(More|Settings · More or less like this)$/ }).click();
    const card = page.locator("[data-taste]"),
      again = card.getByRole("button", { name: "Try again" });
    await waitForState(card, "failed");
    await expect(card.locator("[data-direction]")).toHaveCount(0);
    await again.click();
    await waitForState(card, "ready");
    const row = card.locator('[data-kind="game"]');
    await page.route("**/api/taste", route => route.fulfill({ status: 503 }), { times: 1 });
    await row.getByRole("button", { name: /less/i }).click();
    await waitForState(card, "failed");
    await expect(row).toHaveAttribute("data-direction", "none");
    expect(await db.feedTaste.count({ where: { userId: id } })).toBe(0);
    await again.click();
    await waitForState(card, "ready");
    await expect(row).toHaveAttribute("data-direction", "less");
    // The same button takes it off again.
    await row.getByRole("button", { name: /less/i }).click();
    await expect(row).toHaveAttribute("data-direction", "none");
    expect(await db.feedTaste.count({ where: { userId: id } })).toBe(0);
  } finally {
    await finish();
  }
});
