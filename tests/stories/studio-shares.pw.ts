// Asking for new shares, and the rows about them on Money, where the catalogue test cannot see: when Ask everyone can be pressed, and what each press sends.
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { LAYOUTS } from "../support/phone.ts";
import { checkAxe } from "../journeys/inbox/check-page.ts";
import { storyHasSettled, storyPath, type StoryEntry } from "./support/story.ts";

const { entries } = JSON.parse(readFileSync("storybook-static/index.json", "utf8")) as { entries: Record<string, StoryEntry> };
const stories = Object.values(entries).filter(entry => entry.title === "Studio/Who gets a share");
/** The main button of each form. The rows on Money have none, because Money has its own. */
const MAIN: Record<string, string> = {
  "the form, asking": "Asking", "the form, it didn't send": "Try again", "the form, signed out": "Sign in",
};

const studio = (page: Page) => page.locator(".studio");
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const field = (page: Page, name: string) => page.getByLabel(name + "'s share, in percent");
async function open(page: Page, name: string) {
  await page.goto(storyPath(stories.find(story => story.name === name)!.id));
  await storyHasSettled(page);
}
async function answers(page: Page, ...said: (object | null)[]) {
  const sent: unknown[] = [];
  await page.route("**/api/money/shares", route => {
    sent.push(route.request().postDataJSON());
    const next = said.shift() ?? null;
    return next === null ? route.abort() : route.fulfill({ json: next });
  });
  return sent;
}

for (const story of stories)
  test(`Who gets a share / ${story.name}`, async ({ page }) => {
    await open(page, story.name);
    await expect(studio(page).locator(".button.main:visible")).toHaveText(story.name.startsWith("the form") ? [MAIN[story.name] ?? "Ask everyone"] : []);
    // Shares are never amounts.
    await expect(studio(page)).not.toContainText("$");
    for (const { viewport } of Object.values(LAYOUTS)) {
      await page.setViewportSize(viewport);
      expect(await page.locator(".studio :is(h1, h2, h3, p, span, strong, .button)").evaluateAll(all => all.filter(one => {
        const { left, right } = one.getBoundingClientRect();
        return left < 0 || right > innerWidth + 1 || one.scrollWidth > one.clientWidth + 1 && getComputedStyle(one).display !== "inline";
      }).map(one => one.textContent))).toEqual([]);
      await checkAxe(page);
    }
  });

test("lets nobody ask until the shares add up to 100, and says what is off", async ({ page }) => {
  await open(page, "the form");
  await expect(page.getByRole("status")).toHaveText("Adds up to 100%");
  await field(page, "Leo").fill("50");
  await expect(page.getByRole("status")).toHaveText("That's 110%. Take 10 off.");
  await expect(button(page, "Ask everyone")).toBeDisabled();
  await field(page, "Leo").fill("");
  await expect(page.getByRole("status")).toHaveText("That's 60%. Add 40 more.");
  await expect(page.getByRole("alert")).toHaveCount(0);
  await field(page, "Leo").fill("40.5");
  await expect(page.getByRole("alert")).toHaveText("Use whole numbers from 1 to 100.");
  await field(page, "Leo").fill("40");
  await expect(page.getByRole("alert")).toHaveCount(0);
  await expect(button(page, "Ask everyone")).toBeEnabled();
});

test("adds someone by their address with the keyboard, takes them out again, and sends what is on the page", async ({ page }) => {
  await open(page, "the form");
  const sent = await answers(page, null, { outcome: "person" }), address = page.getByLabel("Their Ruken address");
  await address.fill("https://ruken.io/@leo");
  await address.press("Enter");
  await expect(page.getByRole("alert")).toHaveText("They're already on the list.");
  await address.fill("not an address");
  await address.press("Enter");
  await expect(page.getByRole("alert")).toHaveText("You can't add that person. Check the address.");
  await address.fill("@Sam");
  await address.press("Enter");
  // The next thing to type is their percent.
  await expect(field(page, "@sam")).toBeFocused();
  await expect(address).toHaveValue("");
  await field(page, "@sam").fill("10");
  await field(page, "Pixel Fern").fill("50");
  await button(page, "Ask everyone").click();
  await expect(page.getByRole("alert")).toHaveText("It didn't send. Check your Wi-Fi or data, then try again.");
  await button(page, "Try again").click();
  await expect(page.getByRole("alert")).toHaveText("You can't add that person. Check the address.");
  const people = [{ handle: null, percent: 50 }, { handle: "leo", percent: 40 }, { handle: "sam", percent: 10 }];
  expect(sent).toEqual([{ people, instead: null }, { people, instead: null }]);
  await button(page, "Take @sam out").click();
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
  await expect(page.getByRole("status")).toHaveText("That's 90%. Add 10 more.");
  // The maker is always one of them.
  await expect(button(page, "Take Pixel Fern out")).toHaveCount(0);
});

test("leads to the ask that is there when the page knew of another one", async ({ page }) => {
  await open(page, "the form, changing an ask");
  await expect(studio(page)).toContainText("You already asked. If you ask again, the new ask takes its place, and everyone else has to answer again.");
  const sent = await answers(page, { outcome: "open", id: "b".repeat(24) });
  await button(page, "Ask everyone").click();
  await expect(page.getByRole("alert")).toHaveText("Something changed with your last ask. Look at it first.");
  await expect(button(page, "See the ask")).toBeVisible();
  await expect(button(page, "Ask everyone")).toHaveCount(0);
  expect(sent).toMatchObject([{ instead: "a".repeat(24) }]);
});

test("offers on Money only what the reader can do", async ({ page }) => {
  for (const [name, at, buttons] of [
    ["on Money, just the maker", "alone", ["Share the money"]], ["on Money, shared", "shared", ["Change shares"]], ["on Money, asked", "asked", ["See the ask"]],
    ["on Money, shared while nobody can ask", "alone", []], ["on Money, someone else's studio", "shared", []],
  ] as const) {
    await open(page, name);
    await expect(page.locator("[data-shares]"), name).toHaveAttribute("data-shares", at);
    await expect(page.locator("[data-shares] .button"), name).toHaveText([...buttons]);
  }
  await expect(page.getByRole("link", { name: "See that page" })).toHaveAttribute("href", /\/@pixelfern\/money$/);
  await open(page, "on Money, shared while nobody can ask");
  await expect(page.getByRole("link", { name: "See that page" })).toHaveCount(0);
});

test("says who gets what from next month, and who an ask waits for", async ({ page }) => {
  await open(page, "on Money, new shares from next month");
  await expect(page.locator("[data-shares] li")).toHaveText([/^You · now 60%\s*90%$/, / · new\s*10%$/, /^Leo · now 40%\s*0%$/]);
  await expect(studio(page)).toContainText("Everyone said yes. These shares start on February 1. Until then, the old ones stay.");
  await open(page, "on Money, asked");
  await expect(studio(page)).toContainText("Asked · waiting for Leo and Sam");
  await expect(studio(page)).toContainText("Until everyone says yes, the old shares stay.");
  await open(page, "on Money, the last ask is over");
  await expect(page.locator("[data-ended]")).toHaveText("Your last ask is over. It changed nothing. An ask ends when you take it back, or when someone in it closes their account.");
  await open(page, "on Money, asks that wait");
  await expect(page.locator("[data-asks] a")).toHaveText([/Everyone has to say yes\s*Look at it/, /You said yes/, /You said no/]);
  await expect(page.locator("[data-asks] a").first()).toHaveAttribute("href", "/studio/money/shares/" + "b".repeat(24));
});
