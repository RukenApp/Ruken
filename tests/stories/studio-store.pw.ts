// The Store room and one extra, where the catalogue test cannot see: each state is said, nothing is cut off, and a screen has one main action.
import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { LAYOUTS } from "../support/phone.ts";
import { checkAxe } from "../journeys/inbox/check-page.ts";
import { storyHasSettled, storyPath, type StoryEntry } from "./support/story.ts";

const { entries } = JSON.parse(readFileSync("storybook-static/index.json", "utf8")) as { entries: Record<string, StoryEntry> };
const stories = Object.values(entries).filter(entry => entry.title === "Studio/Store");
/** The main button of each story of one extra that has one. Taking it out isn't one. */
const MAIN: Record<string, string> = {
  "extra check and send": "Send for a check", "extra failed": "Send for a check", "extra waiting": "Back to Store", "extra sent back": "Send for a check",
  "extra with a change": "Send for a check", "extra with a change sent back, long": "Send for a check", "extra taking it out": "Take it out",
};
const mainOf = (name: string) => name.startsWith("question") ? name.endsWith("changing it") ? "Save" : "Next" : name.startsWith("room") && name !== "room failed" ? "Add an extra" : MAIN[name];

for (const story of stories)
  test(`Studio store / ${story.name}`, async ({ page }) => {
    await page.goto(storyPath(story.id));
    await storyHasSettled(page);
    const card = page.getByRole("dialog"), main = (await card.count() ? card : page.locator(".studio")).locator(".button.main:visible"), label = mainOf(story.name);
    await expect(main).toHaveText(label ? [label] : []);
    for (const { viewport } of Object.values(LAYOUTS)) {
      await page.setViewportSize(viewport);
      expect(await page.locator(".studio :is(h1, b, .title, .value, .hint, .said)").evaluateAll(all => all.filter(one =>
        one.scrollWidth > one.clientWidth + 1 && getComputedStyle(one).display !== "inline").map(one => one.textContent))).toEqual([]);
      await checkAxe(page);
    }
  });

const open = async (page: Parameters<typeof storyHasSettled>[0], name: string) => {
  await page.goto(storyPath(stories.find(story => story.name === name)!.id));
  await storyHasSettled(page);
};

test("the room says each extra's state, and what came of a change to it", async ({ page }) => {
  await open(page, "room ready");
  const states = await page.locator("[data-listing]").evaluateAll(all => all.map(one => one.getAttribute("data-listing")));
  expect(states).toEqual(["live", "live", "waiting", "draft", "sent-back", "season-over", "out", "live", "draft"]);
  const rows = page.locator("[data-listing]");
  await expect(rows.first()).toContainText("A season pass · until March 31, 2027 · 31 sold");
  await expect(rows.nth(3)).toContainText("Something to keep · go on from question 4");
  await expect(rows.nth(7)).toContainText("Your change: Sent back");
  await expect(rows.last()).toContainText("No name yet");
  await open(page, "room turned off");
  await expect(page.locator("[data-closed]")).toHaveText("Your store is off while we look at reports.");
  await open(page, "room before buying opens");
  await expect(page.locator("[data-closed]")).toHaveText("Players will see your store when buying opens.");
});

test("one that came back says why, and Back goes to the inbox it was opened from", async ({ page }) => {
  await open(page, "extra sent back");
  await expect(page.locator("[data-why]")).toContainText("What players get isn't what you wrote. Change the words or your game. The hats are blue.");
  await expect(page.getByRole("link", { name: "Studio inbox" })).toHaveAttribute("href", "/make/inbox");
  await open(page, "extra live");
  await expect(page.getByRole("link", { name: "Store" })).toHaveAttribute("href", "/make/moss-runner/store");
  await expect(page.getByRole("link", { name: "Change Price" })).toHaveAttribute("href", /\/price\?onechange$/);
  // Only what a change changes is beside what players see.
  await open(page, "extra with a change");
  await expect(page.locator("[data-change-list] [data-part]")).toHaveCount(1);
  await expect(page.locator("[data-change-list]")).toContainText("$4.99 · You get about $3.18");
});

test("a season ends on one of three days or another, from today on, and nothing goes on without an answer", async ({ page }) => {
  await open(page, "question kind");
  const form = page.locator("[data-extra-question]"), next = page.getByRole("button", { name: "Next" });
  await next.click();
  await expect(form.getByRole("alert")).toHaveText("Pick what you're selling.");
  await page.getByRole("radio", { name: /A season pass/ }).click();
  await next.click();
  await expect(form.getByRole("alert")).toHaveText("Pick a day from today to a year from now.");
  const days = page.locator("[data-days]");
  await expect(days.locator(".rk-chip")).toHaveText(["January 31, 2027", "March 31, 2027", "June 30, 2027", "Another day"]);
  await days.getByText("March 31, 2027", { exact: true }).click();
  await expect(days).toContainText("Everything you add until March 31, 2027 is in the pass.");
  await days.getByText("Another day").click();
  // The calendar opens on the day that is picked, three months on.
  for (let n = 0; n < 3; n++) await days.locator(".cal .step").first().click();
  await expect(days.locator(".day").nth(21)).toBeDisabled();
  await days.locator(".day").nth(22).click();
  await expect(days).toContainText("Everything you add until December 23, 2026 is in the pass.");
});

test("a name that makes no code asks for one, and any other doesn't", async ({ page }) => {
  await open(page, "question name");
  const name = page.getByRole("textbox", { name: "Name" }), code = page.getByRole("textbox", { name: "Its code:" });
  await name.fill("Frog Island");
  await expect(code).toHaveCount(0);
  await name.fill("カエルの島");
  await expect(code).toBeVisible();
  await expect(page.locator("form")).toContainText("Give it a code yourself, like frog-island.");
});
