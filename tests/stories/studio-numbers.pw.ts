// What a game reported, in Numbers: each fact is said, a group under 10 has no number, and nothing is cut off. The rest of Numbers
// is in the catalogue test.
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { checkAxe } from "../journeys/inbox/check-page.ts";
import { LAYOUTS } from "../support/phone.ts";
import { storyHasSettled, storyPath, type StoryEntry } from "./support/story.ts";

const { entries } = JSON.parse(readFileSync("storybook-static/index.json", "utf8")) as {
  entries: Record<string, StoryEntry>;
};
const card = (page: Page, name: string) => page.locator(`[data-reported="${name}"]`);

async function open(page: Page, name: string) {
  await page.goto(
    storyPath(Object.values(entries).find(entry => entry.title === "Studio/Adding a game" && entry.name === name)!.id),
  );
  await storyHasSettled(page);
}

for (const [name, cards] of [
  ["r-numbers", []],
  ["r-numbers nothing reported yet", ["achievements"]],
  ["r-numbers reports didn't load", ["failed"]],
  ["r-numbers small groups", ["achievements", "stats", "events"]],
  ["r-numbers with what the game reported", ["achievements", "stats", "events"]],
] as const)
  test(`Numbers / ${name}`, async ({ page }) => {
    await open(page, name);
    expect(
      await page.locator("[data-reported]").evaluateAll(all => all.map(one => one.getAttribute("data-reported"))),
    ).toEqual([...cards]);
    for (const [layout, { viewport }] of Object.entries(LAYOUTS)) {
      await page.setViewportSize(viewport);
      expect(
        await page
          .locator("[data-reported], [data-reported] *")
          .evaluateAll(all =>
            all
              .filter(one => one.scrollWidth > one.clientWidth + 1 && getComputedStyle(one).display !== "inline")
              .map(one => one.textContent),
          ),
        layout,
      ).toEqual([]);
      await checkAxe(page);
    }
  });

test("Numbers says what the game reported, and since when", async ({ page }) => {
  await open(page, "r-numbers with what the game reported");
  for (const said of ["Achievements", "Since it came out", "Coin Keeper · 64%", "Moon Jump · 2%"])
    await expect(card(page, "achievements")).toContainText(said);
  await expect(card(page, "stats")).toContainText("Since it came out");
  await expect(card(page, "stats").locator(".split")).toHaveText(["Best time1,100 people", "Coins640 people"]);
  await expect(card(page, "stats")).toContainText("The middle one is 2,155 · Lower is better");
  await expect(card(page, "stats")).toContainText("The middle one is 48 · Higher is better · Stopped");
  // These are of the days picked above.
  await expect(card(page, "events")).not.toContainText("Since it came out");
  await expect(card(page, "events")).toContainText("1,890 times");
  await expect(card(page, "events")).toContainText("40 times · Stopped");
});

test("a group under 10 has no number in Numbers, and a game nobody earned anything in says so", async ({ page }) => {
  await open(page, "r-numbers small groups");
  // From 10 people on, and before the 50th player, there is a name and no percent. Under 10 there is no name.
  await expect(card(page, "achievements").locator("b")).toHaveText([
    "The Keeper of Every Single Coin There Is",
    "Fewer than 10",
  ]);
  for (const name of ["stats", "events"]) {
    for (const row of await card(page, name).locator(".split b").all()) await expect(row).toHaveText("Fewer than 10");
    await expect(card(page, name)).not.toContainText(/The middle one|times ·|\d times/);
  }
  await open(page, "r-numbers nothing reported yet");
  await expect(card(page, "achievements")).toContainText("Nothing yet");
});

test("Numbers says what they earned after fees, or that it didn't load, and nothing to who gets none", async ({
  page,
}) => {
  const earned = page.locator("[data-earned]");
  for (const [name, said] of [
    ["r-numbers with what they earned", "$205.88 +31% From extras, after fees"],
    ["r-numbers with more given back than earned", "−$12,345.67 From extras, after fees"],
    ["r-numbers what they earned didn't load", "That didn't load."],
  ] as const) {
    await open(page, name);
    expect((await earned.locator(":scope > *").allTextContents()).join(" ")).toBe("You earned " + said);
    for (const [layout, { viewport }] of Object.entries(LAYOUTS)) {
      await page.setViewportSize(viewport);
      expect(await earned.evaluate(card => card.scrollWidth <= card.clientWidth + 1), layout).toBe(true);
    }
    await checkAxe(page);
  }
  await open(page, "r-numbers");
  await expect(earned).toHaveCount(0);
});

test("the rest of Numbers still shows when what the game reported didn't load", async ({ page }) => {
  await open(page, "r-numbers reports didn't load");
  await expect(card(page, "failed")).toContainText("That didn't load.");
  await expect(page.locator(".metrics .panel")).toHaveCount(5);
});

for (const name of [
  "r-numbers with money and reviews",
  "r-numbers with little money and few reviews",
  "r-numbers money and reviews didn't load",
  "r-numbers deeper",
  "r-numbers deeper with few",
  "r-numbers deeper with nothing yet",
  "r-numbers 12 months",
  "r-numbers no numbers yet",
  "r-numbers spreadsheet ready",
  "r-numbers spreadsheet failed",
])
  test(`Numbers / ${name} fits every layout`, async ({ page }) => {
    await open(page, name);
    for (const [layout, { viewport }] of Object.entries(LAYOUTS)) {
      await page.setViewportSize(viewport);
      expect(
        await page
          .locator("#r-numbers *")
          .evaluateAll(all =>
            all
              .filter(
                one =>
                  one.scrollWidth > one.clientWidth + 1 &&
                  !["inline", "contents"].includes(getComputedStyle(one).display),
              )
              .map(one => one.outerHTML.slice(0, 200)),
          ),
        layout,
      ).toEqual([]);
      await checkAxe(page);
    }
  });

test("Numbers says what brought players and how each clip did, with a longer bar for a bigger number", async ({
  page,
}) => {
  await open(page, "r-numbers deeper");
  const deeper = (name: string) => page.locator(`[data-deeper="${name}"]`),
    wide = async (name: string) =>
      deeper(name)
        .locator(".hb i")
        .evaluateAll(bars => bars.map(bar => bar.getBoundingClientRect().width));
  await expect(page.locator("[data-daily]")).toContainText("Saturday was your best day: 250 people.");
  await expect(deeper("clips").locator("li")).toHaveText([
    /^\s*Upright clip 1\s*Best\s*Shown 8,200 times · 12% tapped Play\s*$/,
    /Upright clip 2.*8% tapped Play/,
    /Wide clip 1.*5% tapped Play/,
  ]);
  await expect(deeper("places")).toContainText("United Kingdom");
  await expect(page.locator("[data-retention]")).toContainText(
    "Games like Moss Runner: about 30% come back the next day.",
  );
  for (const name of ["feed", "sources"]) {
    const bars = await wide(name);
    expect(bars).toHaveLength(4);
    expect(bars).toEqual([...bars].sort((a, b) => b - a));
  }
});

test("a small group has no number and no bar, and Numbers says since when it counts", async ({ page }) => {
  await open(page, "r-numbers deeper with few");
  await expect(page.locator("[data-since]")).toHaveText("We started counting these on Dec 20, 2026.");
  const search = page.locator('[data-deeper="sources"] li').nth(1);
  await expect(search).toHaveText(/Search\s*Fewer than 10/);
  await expect(search.locator("i")).toHaveCount(0);
  await expect(page.locator('[data-deeper="clips"] li').first()).toContainText(
    "Shown 41 times · Fewer than 10 tapped Play",
  );
  await open(page, "r-numbers deeper with nothing yet");
  await expect(page.getByText("Nothing to show yet.")).toHaveCount(4);
});

test("Numbers says what made the money, the most first, and how the score moved", async ({ page }) => {
  await open(page, "r-numbers with money and reviews");
  const made = page.locator("[data-made]"),
    scored = page.locator("[data-scored]");
  await expect(made.getByRole("listitem")).toHaveText([
    /Moss Pass\s*\$98\.58\s*31 sold/,
    /Play time from members\s*\$51\.30\s*Your share of the members' pool/,
    /Frog Island\s*\$40\.04\s*22 sold/,
    /Night Mode\s*\$15\.96\s*14 sold/,
  ]);
  await expect(scored.locator(".split")).toHaveText(["Score now4.6 · up from 4.5", "New reviews14", "All reviews128"]);
  await open(page, "r-numbers with little money and few reviews");
  await expect(made.getByRole("listitem")).toHaveText([/−\$3\.19\s*0 sold/]);
  await expect(scored).toContainText("It has a score from 3 reviews on.");
  await open(page, "r-numbers money and reviews didn't load");
  // The amount on top has said so already.
  await expect(made).toHaveCount(0);
  await expect(scored).toContainText("That didn't load.");
});

test("a live game nobody played yet has one big button to share it", async ({ page }) => {
  await open(page, "r-numbers no numbers yet");
  await page.getByRole("button", { name: "Share Moss Runner" }).click();
  await expect(page.getByRole("dialog")).toContainText("Moss Runner");
});
