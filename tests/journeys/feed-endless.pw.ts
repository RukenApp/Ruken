import { expect, test, type Page } from "@playwright/test";
import { player } from "../support/feed-actions.ts";
import { PAD, plugInPad, pressPad } from "../support/pad.ts";
import { openApp } from "../support/phone.ts";
import { pull } from "../support/pull.ts";
import { pageHasSettled, waitForState } from "../support/wait.ts";

const feed = (page: Page) => page.locator("[data-feed]");
const current = (page: Page) => page.locator("[data-current=true]");
const end = (page: Page) => page.getByText("That's all for now");

type Flat = unknown[];
/** Leaves one clip in the feed's first page, and no address after it: what the server answers when one game with one clip is live. */
function oneClip(answer: { nodes: ({ data?: Flat } | null)[] }) {
  for (const node of answer.nodes) {
    const data = node?.data;
    // Kit sends a page's values as one flat list, where each object names its values by their place in it.
    const first = data?.find(
      (value): value is { clips: number; next: number } =>
        !!value && typeof value === "object" && "clips" in value && "next" in value,
    );
    if (!data || !first) continue;
    data[first.clips] = (data[first.clips] as number[]).slice(0, 1);
    first.next = data.push(null) - 1;
    return;
  }
  throw new Error("The answer holds no first page of the feed");
}

/** The feed with one game in it, and how often it asked the server for more. */
async function oneGame(page: Page) {
  const asked: string[] = [];
  await page.route("**/feed/__data.json*", async route => {
    const response = await route.fetch();
    const [first = "", ...rest] = (await response.text()).split("\n");
    const answer = JSON.parse(first) as Parameters<typeof oneClip>[0];
    oneClip(answer);
    await route.fulfill({ response, body: [JSON.stringify(answer), ...rest].join("\n") });
  });
  await page.route("**/api/feed?*", route => {
    asked.push(route.request().url());
    return route.abort();
  });
  // The first page comes inside the document, so the feed is opened from another page of Ruken.
  await openApp(page, "/about");
  await page.getByRole("link", { name: "See the games" }).first().click();
  await expect(page).toHaveURL("/feed");
  await waitForState(feed(page), "ready");
  await waitForState(current(page).locator(".clip"), "playing");
  return asked;
}

/** After one move: the same game again in a new place, playing, and nothing that says the feed is over. */
async function wentOn(page: Page, place: number) {
  await expect(page.locator("[data-entry]").nth(place)).toHaveAttribute("data-current", "true");
  await expect(page.locator("[data-moving]")).toHaveAttribute("data-moving", "no");
  await waitForState(current(page).locator(".clip"), "playing");
  await waitForState(feed(page), "ready");
  await expect(end(page)).toHaveCount(0);
}

test("a feed with one game goes on without end, by key, gamepad and finger, and asks the server for nothing", async ({
  page,
}) => {
  await plugInPad(page);
  const asked = await oneGame(page);
  let place = 0;
  for (let i = 0; i < 3; i++) {
    await page.keyboard.press("ArrowDown");
    await wentOn(page, ++place);
  }
  for (let i = 0; i < 3; i++) {
    await pressPad(page, PAD.down);
    await wentOn(page, ++place);
  }
  // A finger scrolls the pager by one clip, and the browser snaps it there.
  for (let i = 0; i < 3; i++) {
    await page.locator("[data-moving]").evaluate(el => el.scrollBy({ top: el.clientHeight }));
    await wentOn(page, ++place);
  }
  await page.keyboard.press("ArrowUp");
  await wentOn(page, --place);
  expect(asked).toEqual([]);

  const slugs = await page.locator("[data-entry]").evaluateAll(all => all.map(one => one.getAttribute("data-slug")));
  expect(new Set(slugs).size).toBe(1);
  const entries = await page.locator("[data-entry]").evaluateAll(all => all.map(one => one.getAttribute("data-entry")));
  expect(new Set(entries).size).toBe(entries.length);

  // Back from another page finds the same place, and the feed still goes on from it.
  await page.goto("/about");
  await page.goBack();
  await wentOn(page, place);
  await page.keyboard.press("ArrowDown");
  await wentOn(page, place + 1);
  expect(asked).toEqual([]);
});

test("a game hidden while the feed goes round leaves every round, and pulling down starts the feed over", async ({
  page,
}, info) => {
  const { finish } = await player(page, info, "738");
  try {
    await openApp(page, "/feed");
    await waitForState(current(page).locator(".clip"), "playing");
    await page.route("**/api/feed?*", route => route.fulfill({ json: { clips: [], next: null } }));
    const slugs = () =>
      page.locator("[data-entry]").evaluateAll(all => all.map(one => one.getAttribute("data-slug") ?? ""));
    const first = await slugs();
    for (let at = 1; at <= first.length; at++) {
      await page.keyboard.press("ArrowDown");
      await wentOn(page, at);
    }
    const slug = (await current(page).getAttribute("data-slug"))!;
    expect((await slugs()).filter(one => one === slug).length).toBeGreaterThan(1);
    await page.getByRole("button", { name: /^(More|Settings · More or less like this)$/ }).click();
    await waitForState(page.locator("[data-taste]"), "ready");
    await page.getByText("Report this game").click();
    await expect(page.getByRole("radio", { name: "Ads" })).toBeVisible();
    await pageHasSettled(page);
    await page.getByRole("radio", { name: "Ads" }).click();
    await page.getByRole("button", { name: "Send report" }).click();
    await page.getByRole("button", { name: "Done" }).click();
    await expect(page.locator(`[data-slug="${slug}"]`)).toHaveCount(0);
    await waitForState(current(page).locator(".clip"), "playing");
    for (let i = 0; i < first.length; i++) {
      const before = (await current(page).getAttribute("data-entry"))!;
      await page.keyboard.press("ArrowDown");
      await expect(current(page)).not.toHaveAttribute("data-entry", before);
      await expect(page.locator("[data-moving]")).toHaveAttribute("data-moving", "no");
      await expect(end(page)).toHaveCount(0);
    }
    expect(await slugs()).not.toContain(slug);

    await page.locator("[data-moving]").evaluate(el => el.scrollTo({ top: 0, behavior: "instant" }));
    await wentOn(page, 0);
    await pull(page, 300);
    await expect.poll(async () => (await slugs()).length).toBeLessThanOrEqual(first.length);
    await wentOn(page, 0);
  } finally {
    await finish();
  }
});
