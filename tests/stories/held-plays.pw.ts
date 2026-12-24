// The plays behind a held share, where the catalogue test cannot see: what a hold comes to before the press, that nobody is named without a why,
// and what the press sends. The catalogue has no server, so its addresses are answered here.
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { LAYOUTS } from "../support/phone.ts";
import { storyHasSettled, storyPath, type StoryEntry } from "./support/story.ts";

const { entries } = JSON.parse(readFileSync("storybook-static/index.json", "utf8")) as { entries: Record<string, StoryEntry> };
const stories = Object.values(entries).filter(entry => entry.title === "Staff" && entry.name.startsWith("HeldPlays"));
const long = (id: string) => id.padEnd(24, "0"), account = (page: Page, id: string) => page.locator(`[data-account="${long(id)}"]`), pick = (page: Page, id: string) => account(page, id).locator("[aria-pressed]"), card = (page: Page) => page.getByRole("dialog");

async function open(page: Page, name: string) {
  await page.goto(storyPath(stories.find(story => story.name === "HeldPlays " + name)!.id));
  await storyHasSettled(page);
}

for (const story of stories)
  test(`${story.name} fits at every size`, async ({ page }) => {
    await page.goto(storyPath(story.id));
    await storyHasSettled(page);
    for (const { viewport } of Object.values(LAYOUTS)) {
      await page.setViewportSize(viewport);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    }
  });

test("adds up what the ticked accounts brought, and leaves out one that is held", async ({ page }) => {
  await open(page, "a game");
  await expect(account(page, "a")).toContainText(/Made November 2, 2026\s*412\.5 hours · Brought \$180\.00/);
  await pick(page, "a").click();
  await pick(page, "c").click();
  await expect(page.locator(".bar").getByRole("status")).toHaveText("2 accounts ticked · $184.70");
  await expect(page.locator('[data-hold="ticked"]')).toHaveText("Hold $184.70");
  await open(page, "one is held already");
  await expect(account(page, "a")).toContainText("Held already");
  await expect(pick(page, "a")).toBeDisabled();
  await expect(page.locator('[data-hold="ticked"]')).toHaveText("Hold $140.00");
  await open(page, "all of it is held");
  await expect(page.locator("main")).toContainText("This money is held already.");
  await expect(page.locator('[data-hold="game"]')).toBeDisabled();
});

test("says whose an account is only behind a why", async ({ page }) => {
  await open(page, "a game");
  await expect(page.locator("[data-why-gate]")).toHaveCount(0);
  await account(page, "b").getByRole("button", { name: /Made/ }).click();
  await expect(page.locator("[data-why-gate]")).toHaveAttribute("data-state", "closed");
  await expect(page.getByRole("link", { name: "Open their account" })).toHaveCount(0);
  await open(page, "after the why");
  await expect(page.getByRole("link", { name: "Open their account" })).toHaveAttribute("href", "/staff/accounts/" + long("b"));
});

test("sends the reason a maker reads apart from staff's own note, and nothing before both are there", async ({ page }) => {
  const sent: unknown[] = [];
  await page.route("**/api/staff/money/holds", route => {
    sent.push(route.request().postDataJSON());
    return route.fulfill({ json: { cents: 32_000 } });
  });
  await open(page, "ticked");
  await page.locator('[data-hold="ticked"]').click();
  await expect(card(page)).toContainText("Don't write anyone's name here.");
  await card(page).getByRole("button", { name: "Hold it" }).click();
  await expect(card(page)).toContainText("Pick what they read, and write your note first.");
  await card(page).getByRole("radio", { name: "We're checking this month's plays." }).click();
  await card(page).getByRole("textbox").fill("Both only play at night.");
  await card(page).getByRole("button", { name: "Hold it" }).click();
  await expect(card(page)).toHaveCount(0);
  expect(sent).toEqual([{ studio: "fern", month: "2026-11", reason: "plays", note: "Both only play at night.", owed: 48_600, game: "jump", people: [long("a"), long("b")] }]);
});
