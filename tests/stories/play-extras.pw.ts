// Extras on the paused card (spec slice 9, section 5): every state at the four layouts, and the ways through it by key. What a game
// may do is in tests/journeys/store/extras-playing.pw.ts.
import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { checkAxe } from "../journeys/inbox/check-page.ts";
import { padReachesEverything, plugInPad } from "../support/pad.ts";
import { LAYOUTS } from "../support/phone.ts";
import { waitForState } from "../support/wait.ts";
import { storyHasSettled, storyPath, type StoryEntry } from "./support/story.ts";

const { entries } = JSON.parse(readFileSync("storybook-static/index.json", "utf8")) as {
  entries: Record<string, StoryEntry>;
};
const states: Record<string, string> = {
  extras: "ready",
  "extras long": "ready",
  "extras buying off": "ready",
  "extras in a test": "ready",
  "extras loading": "loading",
  "extras failed": "failed",
};
const paused = (page: Page) => page.locator("[data-play-card]"),
  screen = (page: Page) => page.locator("[data-play-screen]");
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

async function open(page: Page, name: string) {
  await page.goto(
    storyPath(Object.values(entries).find(entry => entry.title === "Play/PlayScreen" && entry.name === name)!.id),
  );
  await expect(page.locator("[data-extras]")).toHaveAttribute("data-extras", states[name]!);
  await storyHasSettled(page);
}

for (const name of Object.keys(states))
  test(`Play / ${name}`, async ({ page }) => {
    await open(page, name);
    for (const [layout, { viewport }] of Object.entries(LAYOUTS)) {
      await page.setViewportSize(viewport);
      for (const way of ["Back", "Keep playing", ...(name === "extras in a test" ? [] : ["The whole store"])])
        await expect(button(page, way), layout).toBeInViewport({ ratio: 1 });
      // Every name and price is whole, also a name of 40 letters.
      expect(
        await paused(page)
          .locator(".extra :is(b, .act > *)")
          .evaluateAll(all => all.filter(one => one.scrollWidth > one.clientWidth + 1).map(one => one.textContent)),
        layout,
      ).toEqual([]);
      await checkAxe(page);
    }
  });

test("Extras sells what can be bought, and says what is theirs", async ({ page }) => {
  await open(page, "extras");
  await expect(paused(page).locator(".act")).toHaveText(["Buy · $4.99", "Buy · $2.99", "You have this"]);
  // The pass says only its price here, so a screen reader hears which one it is from its name.
  await expect(button(page, "Buy · $4.99")).toHaveAccessibleDescription(/Moss Pass/);
  await open(page, "extras buying off");
  await expect(paused(page)).toContainText("Buying is off for a bit.");
  await expect(paused(page).locator(".act button")).toHaveCount(0);
  await open(page, "extras failed");
  await button(page, "Try again").click();
  await expect(page.locator("[data-extras]")).toHaveAttribute("data-extras", "failed");
  await expect(paused(page)).toBeFocused();
});

test("Escape goes back one step at a time, and Keep playing is one press from the game", async ({ page }) => {
  await open(page, "extras");
  const buy = button(page, "Buy · $2.99");
  await buy.focus();
  await page.keyboard.press("Enter");
  await expect(screen(page)).toHaveAttribute("data-buying", "open");
  await expect(page.getByRole("dialog", { name: "Buy Frog Island" })).toBeFocused();
  await expect(page.getByRole("dialog", { name: "Buy Frog Island" })).toContainText("This can't be refunded.");
  // A game didn't open this one.
  await expect(page.getByText("Moss Runner opened this.")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(screen(page)).not.toHaveAttribute("data-buying");
  await waitForState(paused(page), "extras");
  await expect(buy).toBeFocused();
  await page.keyboard.press("Escape");
  await waitForState(paused(page), "open");
  await button(page, "Extras").click();
  await button(page, "Keep playing").click();
  await waitForState(screen(page), "playing");
});

test("the gamepad gets into the list on a sideways phone, where none of its buttons show at first", async ({
  page,
}) => {
  await plugInPad(page);
  await page.setViewportSize(LAYOUTS.sideways.viewport);
  await open(page, "extras");
  await padReachesEverything(page);
});

test("what was paid for goes straight back to the game, and says so there", async ({ page }) => {
  await page.route("**/api/extras/*/buy", route => route.fulfill({ json: { state: "yours" } }));
  await open(page, "extras");
  await button(page, "Buy · $2.99").click();
  await button(page, "Apple Pay").click();
  await waitForState(screen(page), "playing");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.locator("[data-play-note]")).toContainText("You got Frog Island");
});

test("a maker's test says so before, on and after the card, and asks Ruken for nothing", async ({ page }) => {
  const asked: string[] = [];
  page.on("request", request => {
    if (new URL(request.url()).pathname.startsWith("/api/")) asked.push(request.url());
  });
  await open(page, "extras in a test");
  await expect(paused(page)).toContainText("This is a test. Nobody pays.");
  await expect(button(page, "The whole store")).toHaveCount(0);
  await button(page, "Buy · $2.99").click();
  await expect(page.getByRole("dialog", { name: "Buy Frog Island" })).toContainText("This is a test. Nobody pays.");
  await expect(page.getByText(/can't be refunded/)).toHaveCount(0);
  await button(page, "Apple Pay").click();
  await waitForState(screen(page), "playing");
  await expect(page.locator("[data-play-note]")).toContainText("You got Frog Island");
  await expect(page.locator("[data-play-note]")).toContainText("Only a test. Nothing is kept.");
  expect(asked).toEqual([]);
});
