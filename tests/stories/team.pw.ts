// The Staff room, where the catalogue test cannot see: what has the focus stays in sight, and what a press
// that got no answer, or came too late, leaves behind. The catalogue has no server, so its answers are made up here.
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { storyHasSettled, storyPath, tabKey, type StoryEntry } from "./support/story.ts";

const { entries } = JSON.parse(readFileSync(join(process.cwd(), "storybook-static/index.json"), "utf8")) as { entries: Record<string, StoryEntry> };

/** The focused control of the page, and how far it reaches under the top row or a message at the foot. */
const hidden = (page: Page) => page.evaluate(() => {
  const at = document.activeElement!;
  if (!at.closest("main")) return null;
  const box = at.getBoundingClientRect(), top = document.querySelector("header")!.getBoundingClientRect();
  const foot = document.querySelector(".toast")?.getBoundingClientRect().top ?? innerHeight;
  return { name: at.textContent!.trim(), under: Math.max(0, Math.round(box.bottom - foot), Math.round(top.bottom - box.top)) };
});

async function open(page: Page, name: string, width: number, height: number) {
  const story = Object.values(entries).find((entry) => entry.type === "story" && entry.title === "Staff" && entry.name === name)!;
  await page.setViewportSize({ width, height });
  await page.goto(storyPath(story.id));
  await storyHasSettled(page);
}

for (const name of ["Team ready", "Team added", "TeamPerson ready", "TeamPerson done", "FirstWeek mine", "FirstWeek theirs", "FirstWeek agreed", "Practice game", "Practice review",
  "Practice same as the team", "How ready", "How taken"])
  for (const [width, height] of [[360, 640], [844, 320], [667, 330]] as const)
    test(`no control that takes the focus on ${name} is covered at ${width}x${height}`, async ({ page }) => {
      await open(page, name, width, height);
      for (const key of [tabKey(page), tabKey(page).replace("Tab", "Shift+Tab")]) {
        const seen = [];
        for (let i = 0; i < 24; i++) {
          await page.keyboard.press(key);
          const at = await hidden(page);
          if (at) seen.push(at);
        }
        expect(seen.length).toBeGreaterThan(3);
        expect(seen.filter(({ under }) => under), key).toEqual([]);
      }
    });

for (const lost of ["never arrives", "breaks on the way"])
  test(`a press whose answer ${lost} isn't said to have changed nothing`, async ({ page }) => {
    await page.route("**/api/staff/people/*", (route) => lost === "never arrives" ? route.abort() : route.fulfill({ status: 500 }));
    await open(page, "TeamPerson ready", 360, 640);
    await page.getByRole("switch", { name: /^Money/ }).click();
    await expect(page.getByRole("status")).toHaveText("We couldn’t confirm your decision. Try again.");
  });

test("a press on an old page brings the person as they are now, and the next press is about that", async ({ page }) => {
  const sent: string[] = [], id = "b".repeat(24);
  const now = { id, name: "Kai", own: false, job: "money", firstWeek: false, paused: false, setUp: true, asked: false, left: null, version: "newer", shut: null,
    makesLeads: true, since: null, pausedAt: null, off: null, lastHere: null, now: Date.parse("2026-12-22T18:00Z"), ticks: [] };
  await page.route("**/api/staff/people/*", async (route) => {
    sent.push((route.request().postDataJSON() as { version: string }).version);
    await route.fulfill(sent.length === 1 ? { status: 409, json: { says: "Someone changed this. This is how it is now.", now } } : { json: { ...now, paused: true } });
  });
  await open(page, "TeamPerson ready", 360, 640);
  const card = page.getByRole("dialog"), pause = async () => {
    await page.getByRole("button", { name: "Pause for now" }).click();
    await card.getByRole("textbox").fill("Away until May");
    await card.getByRole("button", { name: "Pause Kai" }).click();
    await expect(card).toHaveCount(0);
  };
  await pause();
  await expect(page.getByRole("status")).toHaveText("Someone changed this. This is how it is now.");
  await expect(page.getByRole("main")).toContainText("Money");
  await expect(page.getByRole("button", { name: "Pause for now" })).toBeFocused();
  await pause();
  await expect(page.getByRole("button", { name: "Let them back in" })).toBeVisible();
  expect(sent).toEqual(["v", "newer"]);
});

test("a long name with no spaces stays inside the button that says it", async ({ page }) => {
  await open(page, "TeamAsk job for a long name", 360, 640);
  const button = page.getByRole("button", { name: /^Make Wolf/ });
  expect(await button.evaluate((el) => {
    const words = document.createRange(), box = el.getBoundingClientRect();
    words.selectNodeContents(el);
    return [...words.getClientRects()].every((line) => line.left >= box.left && line.right <= box.right);
  })).toBe(true);
});
