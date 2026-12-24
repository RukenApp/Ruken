// One ask for new shares, where the catalogue test cannot see: one main action a screen, what each side may read, and what each answer leads to.
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { LAYOUTS } from "../support/phone.ts";
import { checkAxe } from "../journeys/inbox/check-page.ts";
import { storyHasSettled, storyPath, type StoryEntry } from "./support/story.ts";

const { entries } = JSON.parse(readFileSync("storybook-static/index.json", "utf8")) as { entries: Record<string, StoryEntry> };
const stories = Object.values(entries).filter(entry => entry.title === "Studio/An ask for shares");
/** Where each story stands, and its main button. */
const SHOWS: Record<string, [at: string, main: string]> = {
  "yours to answer": ["mine-to-answer", "Yes, that's fine"], "yours to answer, once people are paid": ["mine-to-answer", "Yes, that's fine"], "losing a share": ["mine-to-answer", "Yes, that's fine"],
  "ten people with long names": ["mine-to-answer", "Yes, that's fine"], "you said yes": ["yes", "Back to Studio"], "you said yes, with ten people": ["yes", "Back to Studio"], "you said no": ["no", "Back to Studio"],
  "changing an answer": ["mine-to-answer", "Yes, that's fine"], "everyone said yes": ["agreed", "Back to Studio"], "everyone said yes long ago": ["agreed", "Back to Studio"], "an answer that came too late": ["agreed", "Back to Studio"],
  "taken back": ["taken-back", "Back to Studio"], "a yes that didn't send": ["mine-to-answer", "Try again"], "a no that didn't send": ["mine-to-answer", "Yes, that's fine"], "too many answers": ["mine-to-answer", "Yes, that's fine"],
  "signed out": ["mine-to-answer", "Sign in"], "you asked": ["yes", "Back to Studio"], "you asked, and someone said no": ["yes", "Ask again"], "you asked, and two said no": ["yes", "Ask again"],
  "you asked, and it didn't send": ["yes", "Back to Studio"], "you asked, and everyone said yes": ["agreed", "Back to Studio"], "you took it back": ["taken-back", "Back to Studio"],
};

const studio = (page: Page) => page.locator("[data-ask]");
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
async function open(page: Page, name: string) {
  await page.goto(storyPath(stories.find(story => story.name === name)!.id));
  await storyHasSettled(page);
}
/** Answers each press in turn, with an outcome, a status or nothing at all, and says what was sent. */
async function answers(page: Page, ...said: (string | number | null)[]) {
  const sent: string[] = [];
  await page.route("**/api/money/shares/*", route => {
    const request = route.request(), next = said.shift() ?? null;
    sent.push(`${request.method()} ${String((request.postDataJSON() as { answer: string }).answer)}`);
    return next === null ? route.abort() : typeof next === "number" ? route.fulfill({ status: next }) : route.fulfill({ json: { outcome: next } });
  });
  return sent;
}

for (const story of stories)
  test(`An ask for shares / ${story.name}`, async ({ page }) => {
    await open(page, story.name);
    const [at, main] = SHOWS[story.name]!;
    await expect(studio(page)).toHaveAttribute("data-ask", at);
    await expect(studio(page).locator(".button.main:visible")).toHaveText([main]);
    // No amount is anywhere near an ask.
    await expect(studio(page)).not.toContainText("$");
    for (const { viewport } of Object.values(LAYOUTS)) {
      await page.setViewportSize(viewport);
      expect(await page.locator(".studio :is(h1, h2, p, span, strong, .button)").evaluateAll(all => all.filter(one => {
        const { left, right } = one.getBoundingClientRect();
        return left < 0 || right > innerWidth + 1 || one.scrollWidth > one.clientWidth + 1 && getComputedStyle(one).display !== "inline";
      }).map(one => one.textContent))).toEqual([]);
      await checkAxe(page);
    }
  });

test("shows each person's share before and after, and says what a share is", async ({ page }) => {
  await open(page, "yours to answer");
  await expect(page.locator("[data-people] li")).toHaveText(["Pixel Fern60% → 50%", "You (Leo)40%, the same", "Sam0% → 10%"]);
  await expect(studio(page)).toContainText("Pixel Fern makes games on Ruken. A share is your part of the money those games make.");
  await expect(studio(page)).toContainText("Nobody pays yet: Ruken is free in the public beta.");
  await expect(studio(page)).toContainText("People can see your share on this studio's money page.");
  await open(page, "yours to answer, once people are paid");
  await expect(studio(page)).not.toContainText("Nobody pays yet");
  await open(page, "losing a share");
  await expect(page.locator("[data-people] li").last()).toHaveText("You (Leo)40% → 0%");
  await expect(studio(page)).toContainText("You won't have a share any more.");
  await expect(studio(page)).not.toContainText("People can see your share");
});

test("tells who asked what each person said, and nobody else", async ({ page }) => {
  await open(page, "you asked, and someone said no");
  await expect(page.locator("[data-waiting] li")).toHaveText(["You (Pixel Fern)Yes", "LeoSaid no", "SamYes"]);
  await expect(page.locator("[data-waiting]")).toContainText("Leo said no, so the old shares stay. Talk to Leo, then ask again.");
  await open(page, "you asked, and two said no");
  await expect(page.locator("[data-waiting]")).toContainText("Leo and Sam said no, so the old shares stay.");
  for (const name of ["yours to answer", "you said yes", "you said no"]) {
    await open(page, name);
    await expect(page.locator("[data-waiting]"), name).toHaveCount(0);
  }
});

test("sends one answer a press, and tries the same one again with its own button", async ({ page }) => {
  await open(page, "yours to answer");
  const sent = await answers(page, null, 500, "open");
  await button(page, "No, keep it as it is").click();
  await expect(page.getByRole("alert")).toHaveText("It didn't send. Check your Wi-Fi or data, then try again.");
  // The yes is still a yes, so nobody sends the other answer by trying again.
  await expect(button(page, "Yes, that's fine")).toBeVisible();
  await button(page, "Try again").click();
  await expect(page.getByRole("alert")).toBeVisible();
  await button(page, "Yes, that's fine").click();
  await expect(page.getByRole("alert")).toHaveCount(0);
  expect(sent).toEqual(["PUT no", "PUT no", "PUT yes"]);
});

test("keeps an answer until another one is pressed", async ({ page }) => {
  await open(page, "you said yes");
  const sent = await answers(page, "open");
  await expect(page.getByRole("status")).toHaveText("You said yes. Waiting for Sam.");
  await button(page, "Change my answer").click();
  await expect(studio(page)).toHaveAttribute("data-ask", "mine-to-answer");
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
  expect(sent).toEqual([]);
  await button(page, "No, keep it as it is").click();
  await expect(studio(page)).toHaveAttribute("data-ask", "yes");
  expect(sent).toEqual(["PUT no"]);
});

test("says that an ask was taken back when it is gone by the time they answer", async ({ page }) => {
  await open(page, "yours to answer");
  await answers(page, 404);
  await button(page, "Yes, that's fine").click();
  await expect(studio(page)).toHaveAttribute("data-ask", "taken-back");
  await expect(page.getByRole("status")).toHaveText("This ask was taken back. The shares stay as they are.");
  await expect(page.locator("[data-people]")).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
});

test("offers to sign in once someone is signed out", async ({ page }) => {
  await open(page, "yours to answer");
  await answers(page, 401);
  await button(page, "Yes, that's fine").click();
  await expect(page.getByRole("alert")).toHaveText("You're signed out, so nothing was saved. Sign in, then try again.");
  await expect(studio(page).locator(".button")).toHaveText(["Sign in"]);
});

test("lets who asked ask again after a no, and take it back at any time", async ({ page }) => {
  await open(page, "you asked, and someone said no");
  const sent = await answers(page, "open", "taken_back");
  await button(page, "Ask again").click();
  await expect(studio(page)).toHaveAttribute("data-state", "ready");
  await expect.poll(() => sent).toEqual(["PUT again"]);
  await button(page, "Take it back").click();
  await expect.poll(() => sent).toEqual(["PUT again", "PUT take_back"]);
  // While nobody has said no there is nothing to ask again.
  await open(page, "you asked");
  await expect(button(page, "Ask again")).toHaveCount(0);
  await expect(button(page, "Take it back")).toBeVisible();
});
