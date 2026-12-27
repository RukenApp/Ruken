// Signing in from Australia, where new people join by email but a visitor's own number is from somewhere else, and what
// staff read about someone who lives there. No journey can say which country it opens the page from.
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { words } from "../../src/lib/words/en.ts";
import { words as emailWords } from "../../src/lib/words/email/en.ts";
import { storyHasSettled, storyPath, type StoryEntry } from "./support/story.ts";

const entries = Object.values(
  (JSON.parse(readFileSync(join(process.cwd(), "storybook-static/index.json"), "utf8")) as { entries: Record<string, StoryEntry> })
    .entries,
);
const w = words.gettingIn;

async function open(page: Page, title: string, name: string) {
  const story = entries.find(entry => entry.type === "story" && entry.title === title && entry.name === name);
  if (story === undefined) throw new Error(`No story named "${name}"`);
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto(storyPath(story.id));
  await storyHasSettled(page);
}
const button = (page: Page, name: string | RegExp) => page.getByRole("dialog").getByRole("button", { name, exact: true });
const way = (page: Page, name: string) => page.getByRole("group", { name: emailWords.way }).getByRole("button", { name }).click();
async function pickCountry(page: Page, name: string) {
  await button(page, /^Country code/).click();
  await page.getByRole("searchbox").fill(name);
  await page.locator(".choice").filter({ hasText: name }).first().click();
}

test("someone from the United States signs in with their phone number while in Australia", async ({ page }) => {
  const sent: unknown[] = [];
  await page.route("**/api/accounts/getting-in", route => {
    sent.push(route.request().postDataJSON());
    return route.fulfill({ json: { outcome: "wrongpw" } });
  });
  await open(page, "Accounts/GettingInSheets", "signin in australia");
  // Everyone who joined there did it with an email, so that is where it starts.
  await expect(page.getByLabel(words.field.email).and(page.locator("input"))).toBeVisible();
  await way(page, emailWords.ways.phone);
  const phone = page.getByLabel(words.field.phone, { exact: true });
  await phone.fill("3125550142");
  await page.getByLabel(w.password).and(page.locator("input")).fill("eight123");
  await button(page, w.signIn).click();
  await expect(page.locator('[data-sheet="signin"]')).toHaveAttribute("data-state", "wrongpw");
  expect(sent).toMatchObject([{ step: "signin", country: "US", phone: "3125550142" }]);

  // A number from Australia can't be anybody's. It says why, and sends nothing.
  await pickCountry(page, "Australia");
  await button(page, w.signIn).click();
  await expect(page.getByRole("alert")).toHaveText(emailWords.noTexts("Australia"));
  expect(sent).toHaveLength(1);
});

test("where they live stays Australia when they go on to join without typing a number", async ({ page }) => {
  await open(page, "Accounts/GettingInSheets", "signin in australia");
  await button(page, w.make).click();
  await expect(button(page, emailWords.live + ", Australia")).toBeVisible();
  await button(page, w.swap).click();
  await way(page, emailWords.ways.phone);
  await page.getByLabel(words.field.phone, { exact: true }).fill("3125550142");
  await button(page, w.make).click();
  // The number they typed goes with them, and so does its country.
  await expect(page.getByLabel(words.field.phone, { exact: true })).toHaveValue("3125550142");
  await expect(page.getByText(emailWords.noTexts("Australia"))).toHaveCount(0);
});

test("a teen on holiday in Australia isn't given it as where they live", async ({ page }) => {
  await open(page, "Accounts/GettingInSheets", "about minor in australia");
  await expect(button(page, w.country + ", United States")).toBeVisible();
});

test("staff aren't told to call 911 about someone in Australia", async ({ page }) => {
  await open(page, "Staff", "CareCards in Australia");
  const card = page.locator("[data-care]");
  await expect(card).toContainText("911 can't send help there");
  await expect(card).toContainText("ask the police in that country");
  await expect(card).not.toContainText("Call 911");
});
