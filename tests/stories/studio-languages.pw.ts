// The Languages room and one language line by line, where the catalogue test cannot see: what each says, nothing cut off, one main action a screen.
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { LAYOUTS } from "../support/phone.ts";
import { checkAxe } from "../journeys/inbox/check-page.ts";
import { storyHasSettled, storyPath, type StoryEntry } from "./support/story.ts";

const { entries } = JSON.parse(readFileSync("storybook-static/index.json", "utf8")) as {
  entries: Record<string, StoryEntry>;
};
const stories = Object.values(entries).filter(entry => entry.title === "Studio/Languages");
const ADD = "Add a language",
  SEND = "Send for a check";
/** The main button of each story that has one. Deleting is asked about on a card, whose yes is red. */
const MAIN: Record<string, string> = {
  "room ready": ADD,
  "room empty": ADD,
  "room without our AI": ADD,
  "room with ones for an Owner": ADD,
  "adding one": ADD,
  "adding one without our AI": ADD,
  "lines to look over": "3 lines left to look at",
  "lines to write": "5 lines left to write",
  "lines, writing one": "5 lines left to write",
  "lines our AI didn't finish": "4 lines left to look at",
  "lines all looked at": SEND,
  "lines failed": SEND,
  "lines, long": SEND,
  "lines sent back": SEND,
  "lines on the page with a change": SEND,
  "lines taking it off": "Take it off",
  "lines for an Owner to say yes to": "Yes, send it for a check",
  "lines for someone who can edit": "Ask an Owner to OK it",
  "lines sent back by an Owner": "Ask again",
};

for (const story of stories)
  test(`Studio languages / ${story.name}`, async ({ page }) => {
    await page.goto(storyPath(story.id));
    await storyHasSettled(page);
    const card = page.getByRole("dialog"),
      main = ((await card.count()) ? card : page.locator(".studio")).locator(".button.main:visible"),
      label = MAIN[story.name];
    await expect(main).toHaveText(label ? [label] : []);
    for (const { viewport } of Object.values(LAYOUTS)) {
      await page.setViewportSize(viewport);
      expect(
        await page
          .locator(".studio :is(h1, b, .title, .hint, .said, .go)")
          .evaluateAll(all =>
            all
              .filter(one => one.scrollWidth > one.clientWidth + 1 && getComputedStyle(one).display !== "inline")
              .map(one => one.textContent),
          ),
      ).toEqual([]);
      await checkAxe(page);
    }
  });

const open = async (page: Page, name: string) => {
  await page.goto(storyPath(stories.find(story => story.name === name)!.id));
  await storyHasSettled(page);
};

test("the room says what each language needs, by the name it calls itself", async ({ page }) => {
  await open(page, "room ready");
  const rows = page.locator("[data-language]");
  await expect(page.locator(".list li").first()).toContainText("Your words · the page and the store");
  expect(await rows.evaluateAll(all => all.map(one => one.getAttribute("data-listing")))).toEqual([
    "live",
    "draft",
    "waiting",
    "sent-back",
    "draft",
    "draft",
    "draft",
  ]);
  for (const [at, name, line] of [
    [0, "Français", "All done · checked by you"],
    [1, "Español", "Translated by AI · 3 lines for you to look at"],
    [3, "العربية", "Read why, then send it again"],
    [4, "한국어", "Our AI is translating your page"],
    [5, "Italiano", "Our AI didn't finish · 3 lines for you to write"],
    [6, "Português (Brasil)", "send it for a check"],
  ] as const) {
    await expect(rows.nth(at)).toContainText(name);
    await expect(rows.nth(at)).toContainText(line);
  }
  await expect(rows.nth(1)).toHaveAttribute("href", "/make/moss-runner/languages/es");
  await expect(rows.nth(3).locator("b")).toHaveAttribute("lang", "ar");
});

test("a maker finds a language by its own name or its English one, and none that is there already", async ({
  page,
}) => {
  await open(page, "adding one");
  const card = page.getByRole("dialog"),
    find = card.getByRole("searchbox"),
    add = card.locator(".button.main");
  await expect(card).toContainText("Our AI translates your page. You look it over before players see it.");
  await expect(card.getByText("Français", { exact: true })).toHaveCount(0);
  for (const [typed, name] of [
    ["germ", "Deutsch"],
    ["日本", "日本語"],
  ] as const) {
    await find.fill(typed);
    await expect(card.getByText(name, { exact: true })).toBeVisible();
  }
  await find.fill("klingon");
  await expect(card).toContainText("No language by that name. Try another.");
  await find.fill("dutch");
  await card.getByText("Nederlands", { exact: true }).click();
  await expect(add).toHaveText("Add Nederlands");
  await open(page, "adding one without our AI");
  await expect(card).toContainText("You write each line. We check it before players see it.");
});

test("each line stands beside its English, reads the way its language does, and can't be sent before it was looked at", async ({
  page,
}) => {
  await open(page, "lines to look over");
  const lines = page.locator("[data-line]"),
    send = page.locator(".foot .button");
  await expect(lines).toHaveCount(5);
  await expect(lines.first()).toContainText("Run through the mossy hills.");
  await expect(lines.first()).toContainText("Corre por las colinas");
  await expect(send).toBeDisabled();
  await expect(page.getByRole("button", { name: /^Looks right:/ })).toHaveCount(3);
  await open(page, "lines sent back");
  await expect(page.locator("[data-why]")).toContainText("The words say something else");
  await expect(lines.first().locator(".said").last()).toHaveCSS("direction", "rtl");
  await expect(page.getByRole("link", { name: "Studio inbox" })).toHaveAttribute("href", "/make/inbox");
  // A game that is off, and one that Ruken checks for someone who can edit, can only be read.
  for (const name of ["lines of a game that is off", "lines being checked, for someone who can edit"]) {
    await open(page, name);
    await expect(page.locator("#langcheck .button")).toHaveCount(0);
  }
});

test("a line that didn't save says so and keeps what was typed", async ({ page }) => {
  await open(page, "lines, writing one");
  const box = page.getByRole("textbox", { name: "Deutsch" });
  await page.route("**/api/make/**", route =>
    route.fulfill({
      status: 400,
      contentType: "application/json",
      body: JSON.stringify({ problem: "Write it in plain letters." }),
    }),
  );
  await box.fill("Windige Klippen");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.locator("#langcheck")).toContainText("Write it in plain letters.");
  await expect(box).toHaveValue("Windige Klippen");
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(page.getByRole("button", { name: "Write it: Windy cliffs" })).toBeFocused();
});

test("the game's home says how many languages its page is in", async ({ page }) => {
  const tile = page.getByRole("link", { name: /^Languages/ });
  for (const [name, line] of [
    ["home", "Page in 2 of 4 languages"],
    ["home with none yet", "Your page in more languages"],
    ["home failed", "Your languages didn't load"],
  ] as const) {
    await open(page, name);
    await expect(tile).toHaveAttribute("href", "/make/moss-runner/languages");
    await expect(tile).toContainText(line);
  }
});
