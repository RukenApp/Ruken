import { expect, test, type Page } from "@playwright/test";
import type { FeedPage } from "../../src/features/feed/service.ts";
import { openApp, presetConsent } from "../support/phone.ts";
import { waitForState } from "../support/wait.ts";

const feed = (page: Page) => page.locator("[data-feed]");
const ids = (page: Page) => page.locator("[data-id]").evaluateAll((nodes) => nodes.map((n) => n.getAttribute("data-id")));
async function last(page: Page) {
  await page.locator("[data-moving]").evaluate((el) => el.scrollTo({ top: el.scrollHeight, behavior: "instant" }));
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
  expect(before.length).toBeGreaterThan(1);
  await last(page);
  await continued(page, before);
  const grown = await ids(page);
  await page.route("**/api/feed?*", (route) => route.fulfill({ json: { clips: [], next: null } }));
  await last(page);
  await waitForState(feed(page), "end");
  expect(await ids(page)).toEqual(grown);
  await page.getByRole("button", { name: "Watch them again" }).click();
  await waitForState(feed(page), "ready");
  await waitForState(page.locator("[data-current=true] .clip"), "playing");
  expect(await ids(page)).toEqual(before);
  await expect(page.locator("[data-id]").first()).toHaveAttribute("data-current", "true");
});
test("Fresh keeps playing and prefetching past a caught-up marker", async ({ page }) => {
  await openApp(page, "/feed");
  await waitForState(feed(page), "ready");
  const before = await ids(page);
  const end = page.getByRole("heading", { name: "That's all for now" });
  let expected = before;
  await page.route("**/api/feed?*", async (route) => {
    const response = await route.fetch();
    const data: FeedPage = await response.json();
    expect(data.next).not.toBeNull();
    expect(data.clips.length).toBeGreaterThan(2);
    expected = before.concat(data.clips.map((clip) => clip.id));
    await route.fulfill({ response, json: { ...data, caughtUp: data.clips[1]!.key } });
  }, { times: 1 });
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
  expect(await pager.evaluate((el) => el.scrollTop)).toBe(top);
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
test("a slow first page shows loading, failure and a working retry", async ({ page }) => {
  await presetConsent(page);
  await page.goto("http://localhost:4176/feed", { waitUntil: "commit" });
  await waitForState(feed(page), "loading");
  await waitForState(page.locator("[data-page]"), "ready");
  await waitForState(feed(page), "failed");
  await page.route("**/feed/**", async (route) => {
    const response = await route.fetch({ url: route.request().url().replace(":4176/", ":4173/") });
    await route.fulfill({ response });
  });
  await page.getByRole("button", { name: "Try again" }).click();
  await waitForState(feed(page), "ready");
});
test("failed pagination retries without replacing a shown clip", async ({ page }) => {
  await openApp(page, "/feed");
  await waitForState(feed(page), "ready");
  const before = await ids(page);
  await page.route("**/api/feed?*", (r) => r.fulfill({ status: 503 }), { times: 1 });
  await last(page);
  await waitForState(feed(page), "moreFailed");
  await page.getByRole("button", { name: "Try again" }).click();
  await continued(page, before);
});
test("an account button pressed while a tab is on its way still opens, over that tab", async ({ page }) => {
  const sheet = page.locator("[data-sheet]");
  const press = (name: string) => page.getByRole("button", { name, exact: true }).click();
  const signedOut = {
    Followed: "Sign in to see makers you follow",
    "Your turn": "Sign in to see games friends send",
  };
  await openApp(page, "/feed");
  await waitForState(feed(page), "ready");
  await page.getByRole("tab", { name: "Followed" }).click();
  await expect(page.getByRole("heading", { name: signedOut.Followed })).toBeVisible();
  // The browser keeps the sheet's address once it has been open, so its next press has nothing to fetch first.
  await press("Sign in");
  await waitForState(sheet, "blank");
  await press("Close");
  await expect(sheet).toHaveCount(0);
  // A tab first asks which page its address is, then for that page's data. A press can land during either.
  for (const [tab, held, action] of [
    ["Your turn", "**/feed/your-turn/__route.js", "Sign in"],
    ["Followed", "**/feed/followed/__data.json*", "Make an account"],
  ] as const) {
    const asked = Promise.withResolvers<void>();
    const release = Promise.withResolvers<void>();
    await page.route(held, async (route) => {
      asked.resolve();
      await release.promise;
      await route.continue();
    });
    await page.getByRole("tab", { name: tab }).click();
    await asked.promise;
    await press(action);
    release.resolve();
    await expect(page.getByRole("tab", { name: tab, includeHidden: true })).toHaveAttribute("aria-selected", "true");
    await waitForState(sheet, "blank");
    await press("Close");
    await expect(sheet).toHaveCount(0);
    await expect(page.getByRole("heading", { name: signedOut[tab] })).toBeVisible();
  }
});
test("a swipe made before the page's script arrives keeps its place", async ({ page }) => {
  await presetConsent(page);
  const release = Promise.withResolvers<void>();
  await page.route("**/_app/immutable/**/*.js", async (route) => {
    await release.promise;
    await route.continue();
  });
  await page.goto("/feed", { waitUntil: "commit" });
  const second = page.locator("[data-id]").nth(1);
  const id = (await second.getAttribute("data-id"))!;
  // The styles make it scroll, and they can come after the clips.
  await expect(page.locator("[data-moving]")).toHaveCSS("overflow-y", "auto");
  await second.evaluate((el) => el.scrollIntoView({ behavior: "instant" }));
  await expect(second).toBeInViewport({ ratio: 0.9 });
  // The server's page still says the first clip is the current one.
  await expect(page.locator("[data-id]").first()).toHaveAttribute("data-current", "true");
  release.resolve();
  await expect(page.locator("[data-current=true]")).toHaveAttribute("data-id", id);
  await waitForState(page.locator("[data-current=true] .clip"), "playing");
  await expect(second).toBeInViewport({ ratio: 0.9 });
});
