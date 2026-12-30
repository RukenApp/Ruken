// Money, where the catalogue test cannot see: the words each state says, what is never said to whom, and that nothing is cut off at any size.
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { LAYOUTS } from "../support/phone.ts";
import { checkAxe } from "../journeys/inbox/check-page.ts";
import { storyHasSettled, storyPath, type StoryEntry } from "./support/story.ts";

const { entries } = JSON.parse(readFileSync("storybook-static/index.json", "utf8")) as {
  entries: Record<string, StoryEntry>;
};
const stories = Object.values(entries).filter(entry => entry.title === "Studio/Money"),
  money = (page: Page) => page.locator('[data-money="page"]');
/** Each story that isn't in a state of its own name, and what its page says it is. */
const STATE: Record<string, [state: string, pay: string | null]> = {
  "nothing yet": ["nothing", "nothing"],
  "nothing yet, with a way to add a bank": ["nothing", "nothing"],
  "nothing yet, with a bank": ["nothing", "nothing"],
  off: ["nothing", "off"],
  "off, with shares and an ask": ["nothing", "off"],
  failed: ["failed", null],
  "only an ask": ["nothing", null],
  coming: ["coming", "ready"],
  "coming on another day than the 15th": ["coming", "ready"],
  paid: ["owed", "nothing"],
  paused: ["paused", "ready"],
  late: ["owed", "ready"],
  "payday is late": ["owed", "ready"],
  "payday was stopped": ["coming", "ready"],
  held: ["coming", "ready"],
  "held, and you can ask": ["coming", "ready"],
  "held, asked and answered": ["coming", "ready"],
  "held, too late to ask": ["coming", "ready"],
  "only an ask, answered": ["nothing", null],
  "asks, one of them answered": ["coming", "ready"],
  "sent, and not there after its payday": ["owed", "nothing"],
  "paid, but for a part that is held": ["owed", "nothing"],
  "paid, but for a part that went back": ["owed", "nothing"],
  "suspended, nothing yet": ["nothing", "suspended"],
  "under-18, while payday is paused": ["paused", "under-18"],
  "under-18, nothing yet": ["nothing", "nothing"],
  "shares asked": ["coming", "ready"],
  "shares that start next month": ["coming", "ready"],
  "two studios, long names and ten people": ["coming", "ready"],
  "one statement is missing": ["coming", "ready"],
  "nothing yet, with a link for fans": ["nothing", "nothing"],
  "with fans": ["coming", "ready"],
  "with fans, and a share in someone else's studio": ["coming", "ready"],
};
const PAY = [
  "suspended",
  "in-flight",
  "owes",
  "under-18",
  "no-way",
  "bank-no",
  "confirm",
  "checking",
  "check-no",
  "tax",
  "next-time",
  "small",
  "pay-no",
];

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
      expect(
        await page
          .locator(".studio :is(h1, h2, h3, p, b, small, strong, span, a, .button)")
          .evaluateAll(all =>
            all
              .filter(one => one.scrollWidth > one.clientWidth + 1 && getComputedStyle(one).display !== "inline")
              .map(one => one.textContent),
          ),
      ).toEqual([]);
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
  await expect(page.locator(".stat")).toHaveText([
    /Coming from December 15\s*\$353\.04\s*Cash to your bank, ending 4410/,
    /December so far\s*\$214\.60\s*Final from January 10/,
    /Pixel Fern this year\s*\$2,568\.55\s*Up to November/,
  ]);
  await expect(money(page)).toContainText("We pay from the 15th, once you're owed $25.");
  // An ask of someone else is the first thing under the title.
  await expect(page.locator("[data-asks]")).toHaveText(
    /Kite Loft wants to change shares\s*@kiteloft · Everyone has to say yes\s*Look at it/,
  );
  await expect(page.locator("[data-statements] li")).toHaveText([
    /November 2026 · final\s*\$588\.40/,
    /October 2026 · paid November 16\s*\$488\.95/,
  ]);
  await page.getByRole("button", { name: "Older months" }).click();
  await expect(page.locator("[data-statements] li")).toHaveCount(4);
  // The button is gone, so a keyboard goes on at the first of the new ones.
  await expect(page.getByRole("link", { name: "Open September 2026" })).toBeFocused();
  // A real minus, so it isn't missed.
  await expect(page.locator("[data-statements] li").last()).toHaveText(/August 2026 · final\s*−\$5\.00/);
  await open(page, "paid");
  await expect(page.locator(".stat").first()).toHaveText(
    /Paid on December 15\s*\$353\.04\s*Cash to your bank, ending 4410/,
  );
});

test("promises no day while something is in the way, and none to someone under 18", async ({ page }) => {
  for (const name of ["late", "payday is late", "paused", "next-time, while a statement is late", ...PAY]) {
    await open(page, name);
    await expect(money(page), name).not.toContainText("Coming from");
  }
  await open(page, "payday is late");
  await expect(money(page)).toContainText("Payday is late. Your money is safe, and we'll tell you when it's sent.");
  await expect(page.locator(".stat").first()).toHaveText(/Waiting\s*\$353\.04/);
  await open(page, "payday was stopped");
  await expect(money(page)).toContainText("Payday is late.");
  await expect(page.locator(".stat").first()).toHaveText(/Coming from January 15\s*\$353\.04/);
  await open(page, "next-time, while a statement is late");
  await expect(page.locator("[data-card]")).toHaveText(
    /Your money waits\s*Your bank or wallet came too late for December 15\. Your money is safe\./,
  );
  for (const name of ["under-18", "under-18, nothing yet", "under-18, while payday is paused"]) {
    await open(page, name);
    await expect(money(page)).not.toContainText(/we pay|payday|\bbank\b|wallet/i);
  }
});

test("says why money waits, and one thing about it at a time", async ({ page }) => {
  await open(page, "sent, and not there after its payday");
  await expect(page.locator(".stat").first()).toHaveText(/On its way\s*\$353\.04/);
  await open(page, "paid, but for a part that is held");
  await expect(page.locator("[data-statements] li").first()).toContainText("November 2026 · part of your share waits");
  await expect(page.locator("[data-held]")).toContainText("Why: We're checking this month's plays.");
  await open(page, "paid, but for a part that went back");
  await expect(page.locator("[data-statements] li").first()).toContainText(
    "November 2026 · money went back to the makers' pool",
  );
  await expect(page.locator("[data-fake]")).toHaveText(
    /We looked, and the plays weren't real\. \$412\.00 went back to the makers' pool\.\s*November 2026/,
  );
  await open(page, "suspended, nothing yet");
  await expect(money(page)).toContainText("No money yet");
  await expect(money(page)).not.toContainText("Your money waits");
  // The pool of a month that is late isn't added on a 10th any more.
  await open(page, "late");
  await expect(money(page)).toContainText("The makers' pool is added when a month's statement is final.");
});

test("an ask that was answered no longer stands first", async ({ page }) => {
  await open(page, "asks, one of them answered");
  await expect(page.locator("[data-asks]")).toHaveText([
    /Kite Loft wants to change shares\s*@kiteloft · Everyone has to say yes\s*Look at it/,
    /Moss Works wants to change shares\s*@mossworks · You said yes/,
  ]);
  // The studio is before it.
  expect(
    await page.evaluate(() =>
      [...document.querySelectorAll("[data-asks], [data-studio]")].map(one => one.hasAttribute("data-asks")),
    ),
  ).toEqual([true, false, true]);
  await expect(page.locator("[data-asks] a").last()).toHaveAttribute("href", "/studio/money/shares/" + "b".repeat(24));
});

test("has the link for fans under the maker's own studio, and nowhere without one", async ({ page }) => {
  const card = page.locator("[data-fans]");
  await open(page, "with fans");
  await expect(card).toContainText(/Fans you brought\s*4 · \$8\.80 in November 2026/);
  await expect(card.getByRole("heading", { level: 2, name: "Bring a fan" })).toBeVisible();
  // As drawn: how they're paid, the link, and then the statements.
  expect(await page.locator("[data-studio] h2").allTextContents()).toEqual([
    "Who gets a share",
    "How you're paid",
    "Bring a fan",
    "Statements",
  ]);
  await open(page, "with fans, and a share in someone else's studio");
  await expect(card).toHaveCount(1);
  await expect(
    page.locator("[data-studio]").first().getByRole("heading", { level: 3, name: "Bring a fan" }),
  ).toBeVisible();
  await open(page, "nothing yet, with a link for fans");
  await expect(card.getByRole("button", { name: "Your link", exact: true })).toBeVisible();
  await expect(card).not.toContainText("$");
  for (const name of ["nothing yet", "coming", "off, with shares and an ask"]) {
    await open(page, name);
    await expect(money(page), name).not.toContainText(/\bfans?\b/i);
  }
});

test("two studios' statements have links of their own", async ({ page }) => {
  await open(page, "two studios, long names and ten people");
  const names = await page
    .locator("[data-statements] a")
    .evaluateAll(all => all.map(one => one.getAttribute("aria-label")));
  expect(new Set(names).size).toBe(names.length);
});

test("offers a bank only when there is a page for it, and never while nobody can be paid", async ({ page }) => {
  for (const name of ["off", "nothing yet", "no-way, before there is a page to add a bank", "only an ask"]) {
    await open(page, name);
    await expect(page.getByRole("button", { name: /bank|wallet|fix/i }), name).toHaveCount(0);
  }
  for (const name of ["off", "off, with shares and an ask"]) {
    await open(page, name);
    await expect(money(page), name).not.toContainText(/\bbank|wallet|Coinflow|USDC/);
  }
  // Shares can be asked for before anyone can be paid.
  await expect(page.locator("[data-asks] a")).toHaveCount(1);
  await expect(money(page).getByRole("button")).toHaveText(["Change shares"]);
  for (const [name, go] of [
    ["nothing yet, with a way to add a bank", "Add a bank"],
    ["no-way", "Add a bank"],
    ["bank-no", "Fix it"],
    ["confirm", "Look at it"],
    ["check-no", "Try again"],
    ["check-no, never checked", "Open the form"],
    ["tax", "Fill it in"],
  ] as const) {
    await open(page, name);
    await expect(page.getByRole("button", { name: go, exact: true }), name).toHaveCount(1);
  }
});

test("leads to the bank and the tax form also while there is no money yet", async ({ page }) => {
  await open(page, "nothing yet, with a bank");
  await expect(money(page)).toContainText("Cash to your bank, ending 4410");
  await expect(page.getByRole("button", { name: "Change", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Tax form done" })).toHaveAttribute("href", "/studio/money/tax");
  // Only a form that is done has the row. Until then the card on top leads to it.
  await open(page, "tax");
  await expect(page.getByRole("link", { name: "Tax form done" })).toHaveCount(0);
});

test("someone only an ask names reads no amount and no percent", async ({ page }) => {
  await open(page, "only an ask");
  await expect(money(page)).not.toContainText(/[$%]/);
  await expect(page.locator("[data-shares], [data-statements], .stat")).toHaveCount(0);
});

test("shows the new shares beside the old ones until they start", async ({ page }) => {
  await open(page, "shares that start next month");
  await expect(page.locator("[data-shares] li")).toHaveText([
    /You · now 60%\s*50%/,
    /Leo · now 40%\s*waits until Leo adds a bank or wallet\s*40%/,
    /Sam · new\s*10%/,
  ]);
  await expect(page.locator("[data-shares]")).toContainText(
    "These shares start on January 1. Until then, the old ones stay.",
  );
  await open(page, "shares asked");
  await expect(page.locator("[data-shares]")).toContainText("Asked · waiting for Leo and Sam");
});

test("asks about held money, but not while a question about it waits or once it is too late", async ({ page }) => {
  const held = page.locator("[data-held]"),
    ask = page.getByRole("button", { name: "Ask about $412.00", exact: true });
  await open(page, "held, and you can ask");
  // By key: Safari gives a clicked button no focus, so there it has none to get back.
  await ask.press("Enter");
  const card = page.getByRole("dialog", { name: "Ask about this money" });
  await expect(card).toContainText("$412.00 waits while we look");
  await page.keyboard.press("Escape");
  await expect(card).toHaveCount(0);
  await expect(ask).toBeFocused();
  await open(page, "held, asked and answered");
  await expect(held.locator("[data-asked]")).toHaveText([
    /You asked: Which plays\?\s*Ruken answered · December 14\s*Forty accounts/,
    /You asked: When will you know\?\s*Asked · waiting for an answer/,
  ]);
  await expect(ask).toHaveCount(0);
  await open(page, "held, too late to ask");
  await expect(held).toContainText("You can ask for 90 days after a statement is final. That time is over.");
  await expect(ask).toHaveCount(0);
});
