// One game's store off and on, where the catalogue test cannot see. The catalogue has no server, so its answers are made up here.
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PAD, plugInPad, pressPad } from "../support/pad.ts";
import { storyHasSettled, storyPath, type StoryEntry } from "./support/story.ts";

const { entries } = JSON.parse(readFileSync(join(process.cwd(), "storybook-static/index.json"), "utf8")) as {
  entries: Record<string, StoryEntry>;
};
async function open(page: Page, name: string, width = 360, height = 640) {
  const story = Object.values(entries).find(
    entry => entry.type === "story" && entry.title === "Staff" && entry.name === name,
  )!;
  await page.setViewportSize({ width, height });
  await page.goto(storyPath(story.id));
  await storyHasSettled(page);
}
const off = { by: "Ava", at: "2026-12-17T17:00Z", why: "It never unlocks." };
/** Answers each press in turn, and keeps what was sent. */
async function answers(page: Page, ...all: { status?: number; json: object }[]) {
  const sent: unknown[] = [];
  await page.route("**/api/staff/games/*/store", async route => {
    const answer = all[sent.length]!;
    sent.push(route.request().postDataJSON());
    await route.fulfill(answer);
  });
  return sent;
}
const tileOf = (page: Page) => page.locator("[data-game-store]");

test("a store that couldn't be turned off keeps the typed why, and the next try works", async ({ page }) => {
  const sent = await answers(page, { status: 500, json: {} }, { json: { off } });
  await open(page, "CaseScreen store on");
  const tile = tileOf(page),
    card = page.getByRole("dialog");
  await tile.getByRole("button", { name: "Turn its store off" }).click();
  const go = card.getByRole("button", { name: "Turn its store off" }),
    why = card.getByRole("textbox");
  await go.click();
  await expect(card.getByRole("alert")).toHaveText("Say why first.");
  await expect(why).toBeFocused();
  expect(sent).toEqual([]);
  await why.fill(off.why);
  await go.click();
  await expect(card.getByRole("alert")).toBeVisible();
  await expect(why).toHaveValue(off.why);
  await expect(tile).toHaveAttribute("data-game-store", "on");
  await go.click();
  await expect(card).toHaveCount(0);
  await expect(tile).toHaveAttribute("data-game-store", "off");
  await expect(tile.getByRole("status")).toContainText("Store off · by Ava");
  await expect(tile.getByRole("button", { name: "Turn its store on" })).toBeFocused();
  expect(sent).toEqual(Array(2).fill({ off: true, why: off.why }));
});

test("a store somebody else turned on first shows as on, and one that couldn't be turned on says so", async ({
  page,
}) => {
  const sent = await answers(
    page,
    { status: 500, json: {} },
    { status: 409, json: { says: "Someone changed this while you had it open.", now: { off: null } } },
  );
  await open(page, "CaseScreen store off");
  const tile = tileOf(page);
  await tile.getByRole("button", { name: "Turn its store on" }).click();
  await expect(tile.getByRole("alert")).toBeVisible();
  await expect(tile).toHaveAttribute("data-game-store", "off");
  await tile.getByRole("button", { name: "Turn its store on" }).click();
  await expect(tile).toHaveAttribute("data-game-store", "on");
  await expect(tile.getByRole("alert")).toHaveCount(0);
  await expect(tile.getByRole("button", { name: "Turn its store off" })).toBeFocused();
  expect(sent).toEqual(Array(2).fill({ off: false, at: "2026-12-17T16:12Z" }));
});

test("a store that was turned off again since the page opened stays off, and shows the newer stop", async ({
  page,
}) => {
  const newer = { by: "Ava", at: "2026-12-17T17:30Z", why: "New reports came in." };
  const sent = await answers(
    page,
    { status: 409, json: { says: "Someone changed this while you had it open.", now: { off: newer } } },
    { json: { off: null } },
  );
  await open(page, "CaseScreen store off");
  const tile = tileOf(page),
    on = tile.getByRole("button", { name: "Turn its store on" });
  await on.click();
  await expect(tile.getByRole("alert")).toContainText("Someone changed this");
  await expect(tile).toHaveAttribute("data-game-store", "off");
  await expect(tile.getByRole("status")).toContainText(newer.why);
  await on.click();
  await expect(tile).toHaveAttribute("data-game-store", "on");
  expect(sent).toEqual([
    { off: false, at: "2026-12-17T16:12Z" },
    { off: false, at: newer.at },
  ]);
});

test("someone who decides reports turns the store off from the reports of the game", async ({ page }) => {
  const sent = await answers(page, { json: { off } });
  await open(page, "ReportCase store on");
  const tile = tileOf(page),
    card = page.getByRole("dialog");
  await tile.getByRole("button", { name: "Turn its store off" }).click();
  await expect(card).toContainText("A payment that has started can still finish.");
  await card.getByRole("textbox").fill(off.why);
  await card.getByRole("button", { name: "Turn its store off" }).click();
  await expect(card).toHaveCount(0);
  await expect(tile).toHaveAttribute("data-game-store", "off");
  await expect(page.getByRole("button", { name: "Leave it up" })).toBeEnabled();
  expect(sent).toEqual([{ off: true, why: off.why }]);
});

test("a store that is off opens with no report left, to be turned on again, and there is nothing else to decide", async ({
  page,
}) => {
  const sent = await answers(page, { json: { off: null } });
  await open(page, "ReportCase store off, no reports");
  const tile = tileOf(page);
  await expect(page.getByText("No reports.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Your call" })).toHaveCount(0);
  await tile.getByRole("button", { name: "Turn its store on" }).click();
  await expect(tile).toHaveAttribute("data-game-store", "on");
  expect(sent).toEqual([{ off: false, at: "2026-12-17T16:12Z" }]);
});

test("someone who only checks games reads that a store is off, and has no button for it", async ({ page }) => {
  await open(page, "CaseScreen store off, not theirs");
  await expect(tileOf(page)).toContainText("Players keep what they bought.");
  await expect(tileOf(page).getByRole("button")).toHaveCount(0);
});

test("a gamepad opens the card and closes it, and lands back on the button", async ({ page }) => {
  await plugInPad(page);
  await open(page, "CaseScreen store on");
  const press = tileOf(page).getByRole("button", { name: "Turn its store off" }),
    card = page.getByRole("dialog");
  await press.focus();
  await pressPad(page, PAD.a);
  await expect(card).toBeVisible();
  await pressPad(page, PAD.b);
  await expect(card).toHaveCount(0);
  await expect(press).toBeFocused();
});
