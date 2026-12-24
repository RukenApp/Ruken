// Money, where the catalogue test cannot see: the words each state says, what is never said to whom, and that nothing is cut off at any size.
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { LAYOUTS } from "../support/phone.ts";
import { checkAxe } from "../journeys/inbox/check-page.ts";
import { storyHasSettled, storyPath, type StoryEntry } from "./support/story.ts";

const { entries } = JSON.parse(readFileSync("storybook-static/index.json", "utf8")) as { entries: Record<string, StoryEntry> };
const stories = Object.values(entries).filter(entry => entry.title === "Studio/Money"), money = (page: Page) => page.locator('[data-money="page"]');
/** Each story that isn't in a state of its own name, and what its page says it is. */
const STATE: Record<string, [state: string, pay: string | null]> = {
  "nothing yet": ["nothing", "nothing"], "nothing yet, with a way to add a bank": ["nothing", "nothing"], off: ["nothing", "off"], failed: ["failed", null], "only an ask": ["nothing", null],
  coming: ["coming", "ready"], "coming on another day than the 15th": ["coming", "ready"], paid: ["owed", "nothing"], paused: ["paused", "ready"], late: ["owed", "ready"], held: ["coming", "ready"],
  "under-18, nothing yet": ["nothing", "nothing"], "shares asked": ["coming", "ready"], "shares that start next month": ["coming", "ready"], "two studios, long names and ten people": ["coming", "ready"],
};
const PAY = ["suspended", "in-flight", "owes", "under-18", "no-way", "bank-no", "confirm", "checking", "check-no", "tax", "next-time", "small"];

async function open(page: Page, name: string) {
  await page.goto(storyPath(stories.find(story => story.name === name)!.id));
  await storyHasSettled(page);
}

for (const story of stories)
  test(`Money / ${story.name}`, async ({ page }) => {
    await open(page, story.name);
    if (!story.name.startsWith("the Studio's home")) {
      const [state, pay] = STATE[story.name] ?? ["owed", PAY.find(one => story.name.split(",")[0] === one)!];
      await expect(money(page)).toHaveAttribute("data-state", state);
      expect(await money(page).getAttribute("data-pay")).toBe(pay);
    }
    for (const { viewport } of Object.values(LAYOUTS)) {
      await page.setViewportSize(viewport);
      expect(await page.locator(".studio :is(h1, h2, h3, p, b, small, strong, span, a, .button)").evaluateAll(all => all.filter(one =>
        one.scrollWidth > one.clientWidth + 1 && getComputedStyle(one).display !== "inline").map(one => one.textContent))).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await checkAxe(page);
    }
  });

test("there is a story for each state a pay can be in", () => {
  const all = stories.map(story => STATE[story.name]?.[1] ?? PAY.find(one => story.name === one)).filter(Boolean);
  expect([...new Set(all)].sort()).toEqual([...PAY, "nothing", "off", "ready"].sort());
});

test("says when the money comes, from where, and what a month made so far", async ({ page }) => {
  await open(page, "coming");
  await expect(page.locator(".stat")).toHaveText([/Coming on December 15\s*\$353\.04\s*Cash to your bank, ending 4410/, /December so far\s*\$214\.60\s*Final on January 10/, /Pixel Fern this year\s*\$2,568\.55\s*Up to November/]);
  await expect(money(page)).toContainText("We pay on the 15th, once you're owed $25.");
  // An ask of someone else is the first thing under the title.
  await expect(page.locator("[data-asks]")).toHaveText(/Kite Loft wants to change shares\s*Everyone has to say yes/);
  await expect(page.locator("[data-statements] li")).toHaveText([/November 2026 · final\s*\$588\.40/, /October 2026 · paid November 16\s*\$488\.95/]);
  await page.getByRole("button", { name: "Older months" }).click();
  await expect(page.locator("[data-statements] li")).toHaveCount(4);
  // A real minus, so it isn't missed.
  await expect(page.locator("[data-statements] li").last()).toHaveText(/August 2026 · final\s*−\$5\.00/);
  await open(page, "paid");
  await expect(page.locator(".stat").first()).toHaveText(/Paid on December 15\s*\$353\.04\s*Cash to your bank, ending 4410/);
});

test("promises no day while something is in the way, and none to someone under 18", async ({ page }) => {
  for (const name of ["late", "paused", ...PAY]) {
    await open(page, name);
    await expect(money(page), name).not.toContainText("Coming on");
  }
  for (const name of ["under-18", "under-18, nothing yet"]) {
    await open(page, name);
    await expect(money(page)).not.toContainText(/we pay|payday|\bbank\b|wallet/i);
  }
});

test("offers a bank only when there is a page for it, and never while nobody can be paid", async ({ page }) => {
  for (const name of ["off", "nothing yet", "no-way, before there is a page to add a bank", "only an ask"]) {
    await open(page, name);
    await expect(page.getByRole("button", { name: /bank|wallet|fix/i }), name).toHaveCount(0);
  }
  await open(page, "off");
  await expect(money(page)).not.toContainText(/\bbank|wallet|Coinflow|USDC/);
  for (const [name, go] of [["nothing yet, with a way to add a bank", "Add a bank"], ["no-way", "Add a bank"], ["bank-no", "Fix it"], ["confirm", "Look at it"], ["check-no", "Try again"], ["check-no, never checked", "Open the form"], ["tax", "Fill it in"]] as const) {
    await open(page, name);
    await expect(page.getByRole("button", { name: go, exact: true }), name).toHaveCount(1);
  }
});

test("someone only an ask names reads no amount and no percent", async ({ page }) => {
  await open(page, "only an ask");
  await expect(money(page)).not.toContainText(/[$%]/);
  await expect(page.locator("[data-shares], [data-statements], .stat")).toHaveCount(0);
});

test("shows the new shares beside the old ones until they start", async ({ page }) => {
  await open(page, "shares that start next month");
  await expect(page.locator("[data-shares] li")).toHaveText([/You · now 60%\s*50%/, /Leo · now 40%\s*waits until Leo adds a bank or wallet\s*40%/, /Sam · new\s*10%/]);
  await expect(page.locator("[data-shares]")).toContainText("These shares start on January 1. Until then, the old ones stay.");
  await open(page, "shares asked");
  await expect(page.locator("[data-shares]")).toContainText("Asked · waiting for Leo and Sam");
});
