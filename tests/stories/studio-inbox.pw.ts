// The Studio inbox, where the catalogue test cannot see: what it says of a check, and of news it has no words for yet.
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { storyHasSettled, storyPath, type StoryEntry } from "./support/story.ts";

const entries = Object.values(
  (
    JSON.parse(readFileSync(join(process.cwd(), "storybook-static/index.json"), "utf8")) as {
      entries: Record<string, StoryEntry>;
    }
  ).entries,
);

test("an answer about an extra or an achievement says which, and why it came back", async ({ page }) => {
  const story = entries.find(
    entry =>
      entry.type === "story" &&
      entry.title === "Studio/Adding a game" &&
      entry.name === "StudioInbox an extra passed and an achievement came back",
  );
  if (story === undefined) throw new Error("No story of a check");
  await page.goto(storyPath(story.id));
  await storyHasSettled(page);
  const news = page.locator("[data-studio-inbox] [data-news] .row");
  await expect(news).toHaveCount(3);
  await expect(news.nth(0)).toContainText("Moss Pass passed our check");
  await expect(news.nth(0).locator(".below")).toHaveCount(0);
  // Each opens its own screen in Studio.
  await expect(page.locator("[data-news]").getByRole("link")).toHaveCount(2);
  await expect(page.getByRole("link", { name: /Moss Pass/ })).toHaveAttribute(
    "href",
    `/make/moss-runner/store/${"a".repeat(24)}?inbox`,
  );
  await expect(page.getByRole("link", { name: /Dry feet/ })).toHaveAttribute(
    "href",
    `/make/moss-runner/achievements/${"b".repeat(24)}?inbox`,
  );
  await expect(news.nth(1)).toContainText("We sent Dry feet back");
  await expect(news.nth(1).locator(".below")).toContainText("Your words don't say how to earn it.");
});

async function open(page: Page, name: string) {
  const story = entries.find(
    entry => entry.type === "story" && entry.title === "Studio/Adding a game" && entry.name === name,
  );
  if (story === undefined) throw new Error("No story called " + name);
  await page.goto(storyPath(story.id));
  await storyHasSettled(page);
  return page.locator("[data-studio-inbox]");
}

test("money that waits for its reader is on top, and the rest is with the other news, the newest first", async ({
  page,
}) => {
  const inbox = await open(page, "StudioInbox money"),
    waits = inbox.locator("[data-needs]"),
    news = inbox.locator("[data-news] .row");
  await expect(waits.getByRole("link")).toHaveCount(2);
  await expect(waits.getByRole("link", { name: /wants to change shares/ })).toContainText("Look at it");
  await expect(waits.getByRole("link", { name: /Your bank said no/ })).toContainText("Fix it");
  await expect(news).toHaveCount(5);
  await expect(news).toContainText([
    /Ruken answered your money question/,
    /Where we pay you changed/,
    /We looked again and changed our call/,
    /We sent you \$82\.25/,
    /Your November statement is final/,
  ]);
  // The questions players ask are as they were.
  await expect(inbox.getByRole("link", { name: /Ava needs help/ })).toBeVisible();
  await expect(await open(page, "StudioInbox only money that waits")).toHaveAttribute("data-state", "ready");
  await expect(page.getByText("Nothing new")).toHaveCount(0);
});

test("says so when money didn't load, and still shows the rest", async ({ page }) => {
  const inbox = await open(page, "StudioInbox money didn't load");
  await expect(inbox.getByRole("alert")).toHaveText("Some news about your money didn't load.");
  await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
  await expect(inbox.getByRole("link", { name: /Ava needs help/ })).toBeVisible();
  // What did load is there, and so is the way to the questions after these.
  await open(page, "StudioInbox some money didn't load and there is more");
  await expect(inbox.locator("[data-money-failed]").getByRole("button", { name: "Try again" })).toBeVisible();
  await expect(inbox.getByRole("link", { name: /Your bank said no/ })).toBeVisible();
  await expect(inbox.getByRole("button", { name: "Show more" })).toBeVisible();
});

test("news of a kind it doesn't know is a plain row, and the rest of the inbox still shows", async ({ page }) => {
  const story = entries.find(
    entry =>
      entry.type === "story" &&
      entry.title === "Studio/Adding a game" &&
      entry.name === "StudioInbox news it has no words for",
  );
  if (story === undefined) throw new Error("No story of news with no words");
  await page.goto(storyPath(story.id));
  await storyHasSettled(page);
  const inbox = page.locator("[data-studio-inbox]"),
    news = inbox.locator("[data-news] .row");
  await expect(news).toHaveCount(3);
  for (const n of [0, 1]) await expect(news.nth(n)).toContainText("There's news from Ruken.");
  await expect(news.nth(2)).toContainText("We looked again and changed our call.");
  await expect(inbox.getByRole("link")).toHaveCount(2);
});
