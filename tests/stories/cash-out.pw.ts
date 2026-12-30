// Ruken's cash-out where the catalogue test cannot see: what each press sends and says, and what isn't sent at all. The catalogue has no server, so its addresses are answered here.
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { LAYOUTS } from "../support/phone.ts";
import { storyHasSettled, storyPath, type StoryEntry } from "./support/story.ts";

const { entries } = JSON.parse(readFileSync("storybook-static/index.json", "utf8")) as {
  entries: Record<string, StoryEntry>;
};
const stories = Object.values(entries).filter(entry => entry.title === "Staff" && entry.name.startsWith("CashOut "));

async function open(page: Page, name: string) {
  await page.goto(storyPath(stories.find(story => story.name === name)!.id));
  await storyHasSettled(page);
}
/** What was sent to one of its addresses, each answered the same way. */
async function sends(page: Page, path: string, answer: { status?: number; json?: object }) {
  const sent: unknown[] = [];
  await page.route("**/api/staff/money/" + path, route => {
    sent.push(route.request().postDataJSON());
    return route.fulfill(answer);
  });
  return sent;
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

test("fills in all of it, says so when it is too much, and opens no card for that", async ({ page }) => {
  await open(page, "CashOut ready");
  const amount = page.getByRole("textbox", { name: "How much?" }),
    go = page.locator("[data-press=ask]");
  await go.click();
  await expect(page.getByText("Type an amount of money, like 500.")).toBeVisible();
  await amount.fill("7419.03");
  await go.click();
  await expect(page.getByText("Only $7,419.02 is ready.")).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("button", { name: "All of it ($7,419.02)" }).click();
  await expect(amount).toHaveValue("7419.02");
  await go.click();
  await expect(page.getByRole("dialog")).toContainText("Cash out $7,419.02 for Ruken?");
  await expect(page.getByRole("dialog")).toContainText("To Ruken's bank, ending 7781");
});

test("sends the amount, the place and the numbers, and says why when it's refused", async ({ page }) => {
  const sent = await sends(page, "cash-out", { status: 409, json: { says: "A cash-out is already waiting." } });
  await open(page, "CashOut asking");
  await page.getByRole("dialog").getByRole("button", { name: "Ask for a second yes" }).click();
  await expect(page.getByText("A cash-out is already waiting.")).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(sent).toEqual([{ cents: 500_000, way: "bank", code: "123456", alone: false }]);
});

test("keeps the card for numbers that don't count", async ({ page }) => {
  await sends(page, "cash-out", { status: 409, json: { code: "wrong" } });
  await open(page, "CashOut asking");
  await page.getByRole("dialog").getByRole("button", { name: "Ask for a second yes" }).click();
  await expect(page.getByRole("dialog").getByRole("button", { name: "Ask for a second yes" })).toBeDisabled();
});

test("stops the one that waits, and only with a reason", async ({ page }) => {
  const sent = await sends(page, "cash-out/next", {
    status: 409,
    json: { says: "Someone changed this while you had it open. This is how it is now." },
  });
  await open(page, "CashOut goes out next");
  await expect(page.locator("[data-note]")).toHaveText("Goes out next.");
  await page.locator("[data-press=stop]").click();
  const card = page.getByRole("dialog"),
    go = card.getByRole("button", { name: "Stop it" });
  await go.click();
  await expect(card).toContainText("Say why first.");
  expect(sent).toEqual([]);
  await card.getByRole("textbox").fill(" Rent is due first. ");
  await go.click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByText("Someone changed this while you had it open.")).toBeVisible();
  expect(sent).toEqual([{ stop: true, why: "Rent is due first." }]);
});

test("never says that one goes out next when it won't, and leads to the payout that holds it up", async ({ page }) => {
  for (const [name, note, state] of [
    ["CashOut won't go, less is ready", "Less is ready now, so this one won't go.", "Won't go"],
    [
      "CashOut won't go, another place",
      "The owner changed where Ruken's money goes, so this one won't go.",
      "Won't go",
    ],
    [
      "CashOut waits for an answer about another payout",
      "This one waits until Coinflow explains another payout.",
      "Waits",
    ],
    ["CashOut goes out next while payouts are off", null, "Waits"],
  ] as const) {
    await open(page, name);
    if (note) await expect(page.locator("[data-note]")).toHaveText(note);
    await expect(page.locator("[data-was=next]")).toContainText(state);
    await expect(page.getByText("Goes out next")).toHaveCount(0);
  }
  await open(page, "CashOut waits for an answer about another payout");
  await expect(page.locator("[data-odd]").getByRole("link", { name: "Open that payout" })).toHaveAttribute(
    "href",
    "/staff/money/payday?payout=pay",
  );
  await expect(page.locator("[data-odd]").getByRole("link", { name: "Open that cash-out" })).toHaveAttribute(
    "href",
    "/staff/money/cash-out?payout=older",
  );
});

test("takes more than a million dollars", async ({ page }) => {
  await open(page, "CashOut ready");
  await page.getByRole("textbox", { name: "How much?" }).fill("12,345,678.90");
  await page.locator("[data-press=ask]").click();
  await expect(page.getByText("Only $7,419.02 is ready.")).toBeVisible();
});

test("sends a wallet's address, and keeps the card when it's a wrong one", async ({ page }) => {
  const sent = await sends(page, "way", { status: 409, json: { says: "That isn't a wallet address. Copy it again." } });
  await open(page, "CashOut another wallet");
  const card = page.getByRole("dialog");
  await expect(card).toContainText("A cash-out still waits to go to the old one. It won't go once this changes.");
  // One that goes to the bank isn't ended by another wallet.
  await card.getByRole("radio", { name: "A bank" }).click();
  await expect(card).not.toContainText("A cash-out still waits");
  await card.getByRole("radio", { name: "A USDC wallet" }).click();
  await card.getByRole("button", { name: "Ask for a second yes" }).click();
  await expect(card).toContainText("That isn't a wallet address. Copy it again.");
  expect(sent).toEqual([
    { kind: "usdc", address: "0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed", code: "123456", alone: false },
  ]);
});

test("sends what is kept back in cents, and nothing that isn't an amount", async ({ page }) => {
  const sent = await sends(page, "reserve", { status: 404 });
  await open(page, "CashOut the owner");
  const costs = page.getByRole("textbox", { name: "For running costs, in US dollars" }),
    save = page.locator("[data-press=keep]");
  await expect(costs).toHaveValue("600");
  await costs.fill("a lot");
  await save.click();
  await expect(page.getByText("Type an amount of money, like 600. It can be 0.")).toBeVisible();
  expect(sent).toEqual([]);
  await costs.fill("0");
  await save.click();
  await expect.poll(() => sent).toEqual([{ costsCents: 0, backCents: 40_000 }]);
});

test("shows the whole address to whoever says yes to it, and offers no cash-out while one waits", async ({ page }) => {
  await open(page, "CashOut a new place waits for your yes");
  await expect(page.locator("[data-ask=way]")).toContainText("0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed");
  await open(page, "CashOut a new place, read only");
  await expect(page.locator("[data-ask=way]")).toContainText("To Ruken's USDC wallet, ending eAed");
  await expect(page.locator("[data-ask=way]")).not.toContainText("0x5aAe");
  // One that is on its way for sure holds up no other.
  await open(page, "CashOut on its way");
  await expect(page.locator("[data-press=ask]")).toBeVisible();
  for (const name of [
    "CashOut goes out next",
    "CashOut nobody can explain it",
    "CashOut asked",
    "CashOut read only",
    "CashOut nothing ready",
  ]) {
    await open(page, name);
    await expect(page.locator("[data-press=ask]")).toHaveCount(0);
  }
});
