// Asking to be looked at again, and the second look, where the journeys can't go: answers that are lost, late or refused.
// The catalogue has no server, so they are made up here. tests/features/staff/look-again.pg.ts holds what the server does.
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { storyHasSettled, storyPath, type StoryEntry } from "./support/story.ts";

const { entries } = JSON.parse(readFileSync(join(process.cwd(), "storybook-static/index.json"), "utf8")) as { entries: Record<string, StoryEntry> };
async function open(page: Page, title: string, name: string) {
  const story = Object.values(entries).find((entry) => entry.type === "story" && entry.title === title && entry.name === name)!;
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto(storyPath(story.id));
  await storyHasSettled(page);
}

test("an ask whose answer was lost is sent again once, and keeps what was typed", async ({ page }) => {
  const sent: (string | null)[] = [];
  await page.route("**/api/appeals", (route) => {
    sent.push(route.request().postData());
    // The first one arrives and its answer doesn't, so the second finds it already asked.
    return sent.length === 1 ? route.abort() : route.fulfill({ status: 409 });
  });
  await open(page, "Cards/Shared cards", "LookAgain, open");
  const ask = page.getByRole("button", { name: "Ask us to look again" }), card = page.getByRole("dialog", { name: "Ask us to look again" });
  // The button says what a second press does once the first one failed.
  const again = card.getByRole("button", { name: "Try again" });
  await ask.click();
  await card.getByRole("textbox").fill("I drew it myself.");
  await card.getByRole("button", { name: "Send" }).click();
  await expect(card.getByRole("alert")).toBeVisible();
  await expect(card.getByRole("textbox")).toHaveValue("I drew it myself.");
  await again.click();
  await expect(card).toHaveCount(0);
  await expect(ask).toHaveCount(0);
  const line = page.getByRole("status");
  await expect(line).toHaveText("We'll look again. A different person looks. We'll tell you in your inbox.");
  await expect(line).toBeFocused();
  expect(sent).toEqual(Array(2).fill('{"kind":"page","words":"I drew it myself."}'));
});

test("an ask that was answered while the page was open says what the answer was", async ({ page }) => {
  await page.route("**/api/appeals", (route) => route.fulfill({ status: 409, json: { state: "kept" } }));
  await open(page, "Cards/Shared cards", "LookAgain, open");
  await page.getByRole("button", { name: "Ask us to look again" }).click();
  const card = page.getByRole("dialog");
  await card.getByRole("textbox").fill("I drew it myself.");
  await card.getByRole("button", { name: "Send" }).click();
  await expect(card).toHaveCount(0);
  await expect(page.getByRole("status")).toHaveText("We looked again. Our call stands.");
});

test("an ask says when it is one too many, and when there is nothing left to ask about", async ({ page }) => {
  let status = 429;
  await page.route("**/api/appeals", (route) => route.fulfill({ status }));
  await open(page, "Cards/Shared cards", "LookAgain, open");
  await page.setViewportSize({ width: 844, height: 390 });
  await page.getByRole("button", { name: "Ask us to look again" }).click();
  const card = page.getByRole("dialog");
  await card.getByRole("textbox").fill("I drew it myself.");
  await card.getByRole("button", { name: "Send" }).click();
  // In sight without scrolling, and the button doesn't say that a second press would help.
  await expect(card.getByRole("alert")).toBeInViewport({ ratio: 1 });
  await expect(card.getByRole("button", { name: "Try again" })).toHaveCount(0);
  await expect(card.getByRole("alert")).toHaveText("You've asked us to look again too many times today. Try again tomorrow.");
  status = 404;
  await card.getByRole("button", { name: "Send" }).click();
  await expect(card.getByRole("alert")).toHaveText("This changed while you were writing. Open this page again to see how it is now.");
  await expect(card.getByRole("textbox")).toHaveValue("I drew it myself.");
});

test("a refusal that says why is shown in its own words, beside the button", async ({ page }) => {
  await open(page, "Cards/Shared cards", "LookAgain, asked before");
  await page.setViewportSize({ width: 844, height: 390 });
  const card = page.getByRole("dialog"), alert = card.getByRole("alert");
  const said = "You can ask us to look again once each time we send a game back or take it down.";
  await expect(alert).toHaveText(said);
  await card.getByRole("button", { name: "Send" }).click();
  await expect(alert).toHaveText(said);
  await expect(alert).toBeInViewport({ ratio: 1 });
  await expect(card.getByRole("button", { name: "Try again" })).toHaveCount(0);
});

test("a second look leaves the list once it is answered, and the focus is on what happened", async ({ page }) => {
  const sent: string[] = [];
  let status = 0;
  await page.route("**/api/staff/appeals/*", (route) => {
    sent.push(route.request().method() + " " + route.request().postData());
    return status ? route.fulfill({ status, json: {} }) : route.abort();
  });
  await open(page, "Staff", "Appeals ready");
  const asks = page.locator("[data-look]"), card = page.getByRole("dialog"), said = page.getByRole("status");
  await expect(asks).toHaveCount(6);
  // The one Ava decided first has nothing to press.
  await expect(asks.last()).toContainText("You made the first call, so someone else has to look.");
  await expect(asks.last().locator("[data-go]")).toHaveCount(0);

  await asks.first().getByRole("button", { name: "Change the call" }).click();
  await expect(card).toContainText("If a strike paused the account, that strike goes too.");
  const change = card.getByRole("button", { name: "Change the call" });
  await change.click();
  await expect(card.getByRole("alert")).toHaveText("Say why first.");
  await card.getByRole("textbox").fill("It was a joke.");
  await change.click();
  await expect(card.getByRole("alert")).toHaveText("We couldn’t confirm your decision. Try again.");
  await expect(asks).toHaveCount(6);
  status = 200;
  await change.click();
  await expect(card).toHaveCount(0);
  await expect(asks).toHaveCount(5);
  await expect(said).toHaveText("Changed. We told them.");
  await expect(said).toBeFocused();

  // Someone else got to the next one first.
  status = 409;
  await asks.first().getByRole("button", { name: "Keep the call" }).click();
  await card.getByRole("textbox").fill("Same logo.");
  await card.getByRole("button", { name: "Keep the call" }).click();
  await expect(asks).toHaveCount(4);
  await expect(said).toHaveText("Someone changed this while you had it open. Open it again to see the latest.");
  await expect(said).toBeFocused();
  expect(sent).toEqual([...Array(2).fill('PUT {"do":"change","why":"It was a joke."}'), 'PUT {"do":"keep","why":"Same logo."}']);
});

test("closing the card of a second look gives the focus back to the button that opened it", async ({ page }) => {
  await open(page, "Staff", "Appeals ready");
  const keep = page.locator("[data-look]").nth(1).getByRole("button", { name: "Keep the call" });
  await keep.click();
  await page.getByRole("dialog").getByRole("button", { name: "Close", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(keep).toBeFocused();
});

test("closing the card gives the focus back to the button that asked, though the page shut that button away", async ({ page }) => {
  await open(page, "Cards/Shared cards", "LookAgain, open");
  const ask = page.getByRole("button", { name: "Ask us to look again" });
  await ask.click();
  await page.getByRole("dialog").getByRole("button", { name: "Close", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(ask).toBeFocused();
});
