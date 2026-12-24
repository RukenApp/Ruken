// One case at a time, for what a person sees first and what they can press yet. The catalogue has no server, so the addresses
// a press sends to are answered here.
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { LAYOUTS } from "../support/phone.ts";
import { storyHasSettled, storyPath, type StoryEntry } from "./support/story.ts";

const { entries } = JSON.parse(readFileSync(join(process.cwd(), "storybook-static/index.json"), "utf8")) as { entries: Record<string, StoryEntry> };
const PHONE = { width: 360, height: 640 };
async function open(page: Page, name: string, size: { width: number; height: number } = PHONE, title = "Staff") {
  const story = Object.values(entries).find((entry) => entry.type === "story" && entry.title === title && entry.name === name);
  if (!story) throw new Error(`No story named "${name}"`);
  await page.setViewportSize(size);
  await page.goto(storyPath(story.id));
  await storyHasSettled(page);
}

for (const [name, count] of [["PageCase ready", 1], ["PageCase owner took it down", 2], ["CaseScreen ready", 1], ["CaseScreen picture on news", 2]] as const)
  test(`no picture somebody has to judge shows clear before a tap: ${name}`, async ({ page }) => {
    await open(page, name);
    // What players see already, and the still of a clip that is up, are clear.
    const looks = page.locator("main [data-blur]");
    await expect(looks).toHaveCount(count);
    for (const look of await looks.all()) await expect(look).toHaveAttribute("data-blur", "on");
    if (name.startsWith("PageCase")) await expect(page.locator("main img")).toHaveCount(count);
    await looks.first().click();
    await expect(looks.first()).toHaveAttribute("data-blur", "off");
  });

for (const [layout, { viewport }] of Object.entries(LAYOUTS))
  test(`what the scan flagged is right over "Let it in" on a ${layout}`, async ({ page }) => {
    await open(page, "CaseScreen ready", viewport);
    const said = page.getByText("Says it plays without internet, but its files name play.example.com."), go = page.getByRole("button", { name: "Let it in" });
    await expect(said).toHaveCount(1);
    await go.scrollIntoViewIfNeeded();
    await expect(said).toBeInViewport({ ratio: 1 });
    const [above, below] = [(await said.boundingBox())!, (await go.boundingBox())!];
    expect(below.y - (above.y + above.height)).toBeGreaterThan(0);
    expect(below.y - (above.y + above.height)).toBeLessThan(40);
    await expect(page.locator("main")).toContainText("The maker says: uses no other websites");
    // With nothing left to decide it is with the files, and one's own game has no call to make.
    for (const story of ["CaseScreen files not copied", "CaseScreen own"]) {
      await open(page, story, viewport);
      await expect(said).toHaveCount(1);
      await expect(page.locator("[data-flagged]")).toHaveCount(0);
    }
  });

for (const [layout, { viewport }] of Object.entries(LAYOUTS)) {
  test(`a card's title has the first line but for the globe and Close on a ${layout}`, async ({ page }) => {
    for (const story of ["PageCase take down", "CaseScreen send back", "AccountCall strike asking"]) {
      await open(page, story, viewport);
      const card = page.getByRole("dialog"), globe = card.getByRole("button", { name: "Language English" });
      const small = viewport.width <= 600 || viewport.height <= 500;
      await expect(globe.locator(".word")).toBeVisible({ visible: !small });
      const [title, lang, close] = [(await card.getByRole("heading").first().boundingBox())!, (await globe.boundingBox())!, (await card.getByRole("button", { name: "Close", exact: true }).boundingBox())!];
      if (!small) continue;
      expect(title.x + title.width, story).toBeLessThanOrEqual(lang.x);
      expect(lang.x + lang.width, story).toBeLessThanOrEqual(close.x);
      // One line, two at most, level with the buttons.
      expect(Math.abs(title.y + title.height / 2 - (close.y + close.height / 2)), story).toBeLessThan(12);
      // The language still opens from it.
      await globe.click();
      await expect(page.getByRole("dialog", { name: "Language" })).toBeVisible();
    }
  });

  test(`a strike asks why before it says what happens on a ${layout}`, async ({ page }) => {
    await open(page, "AccountCall strike asking", viewport);
    const card = page.getByRole("dialog"), y = async (name: string) => (await card.getByRole("heading", { name, exact: true }).boundingBox())!.y;
    expect(await y("Why?")).toBeLessThan(await y("What happens"));
    await expect(card.getByRole("radio").first()).toBeInViewport({ ratio: 1 });
  });

  test(`the parts to send back stand close, and fade out where more follow, on a ${layout}`, async ({ page }) => {
    await open(page, "CaseScreen send back", viewport);
    const card = page.getByRole("dialog"), parts = card.getByRole("switch");
    const [first, second] = [(await parts.nth(0).boundingBox())!, (await parts.nth(1).boundingBox())!];
    expect(second.y - first.y).toBeLessThanOrEqual(56);
    expect(await card.locator(".scrolls").evaluate((el) => getComputedStyle(el).maskImage)).toContain("gradient");
    await parts.last().focus();
    await expect(parts.last()).toBeInViewport({ ratio: 1 });
    await expect(card.getByRole("button", { name: "Send it back" })).toBeInViewport({ ratio: 1 });
  });
}

test("closing an account for good shows the way to it first, and the second card says whose and why again", async ({ page }) => {
  await open(page, "Safety ready");
  const ask = page.locator("[data-ask]").first(), way = ask.getByRole("link", { name: "Open the account" }), yes = ask.getByRole("button", { name: "Yes, close it" });
  expect((await way.boundingBox())!.y).toBeLessThan((await yes.boundingBox())!.y);
  const reason = await ask.getByText("Their reason:").textContent();
  await yes.click();
  const card = page.getByRole("dialog", { name: "Close Dana Marsh's account for good?" });
  await expect(card).toContainText("Theo asks · ");
  await expect(card).toContainText(reason!.trim());
  await expect(card).toContainText("They're signed out everywhere");
});

test("the room list says how many child safety cases to report, with room round both lines", async ({ page }) => {
  await open(page, "ChildSafety to report", LAYOUTS.computer.viewport);
  const row = page.locator("nav.rooms .room", { hasText: "Child safety" }), line = row.locator("small");
  await expect(line).toHaveText("2 to report");
  const [box, name] = [(await row.boundingBox())!, (await row.locator(".name").boundingBox())!];
  expect(name.y - box.y).toBeGreaterThanOrEqual(8);
  expect(box.y + box.height - (name.y + name.height)).toBeGreaterThanOrEqual(8);
  // The Desk still says since when.
  await expect(page.locator("main")).toContainText("2 to report, the first locked");
});

for (const [name, said] of [["CaseScreen AI resting", "Ruken AI is resting, so this one is yours to decide."], ["ReportCase AI hasn't looked", "Our AI hasn't looked."]] as const)
  test(`with nothing from our AI there is one quiet line under the call: ${name}`, async ({ page }) => {
    await open(page, name);
    const line = page.locator("p[data-ai]"), call = page.locator(".tile", { has: page.getByRole("heading", { name: "Your call" }) });
    await expect(line).toHaveText(said);
    await expect(page.locator(".tile [data-ai], [data-ai] .tile")).toHaveCount(0);
    const [box, over] = [(await line.boundingBox())!, (await call.boundingBox())!];
    expect(box.y).toBeGreaterThanOrEqual(over.y + over.height);
  });

test("no screen counts reports there are none of", async ({ page }) => {
  await open(page, "ReportCase nothing left");
  await expect(page.locator("main")).not.toContainText("0 reports");
  await expect(page.getByRole("heading", { name: "Your call" })).toBeVisible();
  await open(page, "HelpCase ready", PHONE, "GetHelp");
  await expect(page.locator("main")).toContainText("1 report");
  await expect(page.locator("main")).not.toContainText("0 reports");
});

for (const [name, title] of [["PageCase ready", "Staff"], ["HelpCase ready", "GetHelp"]] as const)
  test(`the top row stands over the two columns of ${name}`, async ({ page }) => {
    await open(page, name, { width: 1900, height: 1000 }, title);
    const [back, main, side, language] = await Promise.all([page.getByRole("button", { name: "Back", exact: true }).first(), page.locator("main h1").last(), page.locator("main aside"),
      page.getByRole("button", { name: "Language" }).first()].map(async (one) => (await one.boundingBox())!));
    expect(Math.abs(back!.x - main!.x)).toBeLessThan(4);
    expect(Math.abs(language!.x + language!.width - (side!.x + side!.width))).toBeLessThan(4);
  });
