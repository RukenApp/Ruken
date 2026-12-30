// How many are playing now: the mark beside a game's name in the feed, and the maker's switch for it. That nothing spills or overlaps
// is in the catalogue test.
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { checkAxe } from "../journeys/inbox/check-page.ts";
import { LAYOUTS } from "../support/phone.ts";
import { waitForState } from "../support/wait.ts";
import { storyHasSettled, storyPath, type StoryEntry } from "./support/story.ts";

const { entries } = JSON.parse(readFileSync("storybook-static/index.json", "utf8")) as {
  entries: Record<string, StoryEntry>;
};
async function open(page: Page, title: string, name: string) {
  await page.goto(storyPath(Object.values(entries).find(entry => entry.title === title && entry.name === name)!.id));
  await storyHasSettled(page);
}

for (const [name, game, shown, said] of [
  ["Playing now", "Moss Runner", "310 playing", "About 310 people playing now"],
  [
    "Playing now beside a long name",
    "The Extraordinary Adventures of Captain Marmalade",
    "990 playing",
    "About 990 people playing now",
  ],
  [
    "Playing now in thousands, with the playtest mark",
    "Moss Runner",
    "12.3k playing",
    "About 12,300 people playing now",
  ],
] as const)
  test(`${name}: the whole number is there beside the name, or under it on an upright phone`, async ({ page }) => {
    for (const [layout, { viewport }] of Object.entries(LAYOUTS)) {
      await page.setViewportSize(viewport);
      await open(page, "Clips/Feed", name);
      const mark = page.getByRole("img", { name: said, exact: true }),
        button = page.locator("h1 button"),
        words = page.locator("h1 button span").first();
      await expect(mark).toHaveText(shown);
      await expect(words).toHaveText(game);
      // The heading is the game's name, and the number stands beside it.
      await expect(page.locator(".info h1 [data-pulse]")).toHaveCount(0);
      const [at, beside, info] = [
        (await mark.boundingBox())!,
        (await button.boundingBox())!,
        (await page.locator(".info").boundingBox())!,
      ];
      // The number is never cut, and a name that is too long gives way to it.
      expect(await mark.evaluate(one => one.scrollWidth <= one.clientWidth), layout).toBe(true);
      expect(at.x + at.width, layout).toBeLessThanOrEqual(info.x + info.width + 1);
      expect(await words.evaluate(one => one.clientWidth), layout).toBeGreaterThan(80);
      if (layout === "phone") expect(at.y, layout).toBeGreaterThanOrEqual(beside.y + beside.height - 1);
      else {
        expect(at.x, layout).toBeGreaterThanOrEqual(beside.x + beside.width);
        expect(at.y + at.height / 2, layout).toBeCloseTo(beside.y + beside.height / 2, 0);
      }
      // It stands still.
      expect(await mark.evaluate(one => one.getAnimations({ subtree: true }).length), layout).toBe(0);
    }
  });

test("a clip with no number has nothing in its place", async ({ page }) => {
  await open(page, "Clips/Feed", "Fresh playing");
  await expect(page.locator(".info .title > *")).toHaveCount(1);
  await expect(page.locator("[data-pulse]")).toHaveCount(0);
});

const card = (page: Page) => page.locator("[data-pulse]");
for (const [name, state, on, line] of [
  ["off", "hidden", "off", "Off. Turn it on to show how many are playing beside the name."],
  ["on", "shown", "on", "On. 310 playing now. When fewer than 10 are playing, the mark hides."],
  ["with few", "few", "on", "On. Fewer than 10 playing now, so the mark hides."],
  ["not counted", "hidden", "on", "On. We couldn't count who's playing just now."],
] as const)
  test(`the maker's switch / ${name}`, async ({ page }) => {
    await open(page, "Studio/Adding a game", "live playing now " + name);
    await expect(card(page)).toHaveAttribute("data-pulse", state);
    await waitForState(card(page).locator(".rk-switch"), on);
    await expect(card(page).getByRole("heading")).toHaveText("In the feed");
    await expect(card(page).locator("small")).toHaveText(line);
    for (const { viewport } of Object.values(LAYOUTS)) {
      await page.setViewportSize(viewport);
      await checkAxe(page);
    }
  });

test("a game's home has no such card while nothing says it is open", async ({ page }) => {
  await open(page, "Studio/Adding a game", "live");
  await expect(card(page)).toHaveCount(0);
});

test("a press says what it did, and one that didn't save goes back and says so", async ({ page }) => {
  await open(page, "Studio/Adding a game", "live playing now off");
  const toggle = card(page).getByRole("switch"),
    sent: unknown[] = [],
    address = "**/api/make/moss-runner/playing-now";
  await page.route(address, route => route.fulfill({ status: 500 }));
  await toggle.click();
  await waitForState(card(page).locator(".rk-switch"), "failed");
  await expect(card(page)).toContainText("Didn't save. Try again.");
  await expect(toggle).not.toBeChecked();
  await page.unroute(address);
  await page.route(address, route => {
    const { on } = route.request().postDataJSON() as { on: boolean };
    sent.push([route.request().method(), on]);
    return route.fulfill({ json: { pulse: on ? 310 : "off" } });
  });
  await toggle.click();
  await expect(card(page)).toHaveAttribute("data-pulse", "shown");
  await expect(card(page)).toContainText("On. 310 playing now.");
  await toggle.click();
  await expect(card(page)).toHaveAttribute("data-pulse", "hidden");
  await expect(card(page)).toContainText("Off. Turn it on");
  expect(sent).toEqual([
    ["PUT", true],
    ["PUT", false],
  ]);
});
