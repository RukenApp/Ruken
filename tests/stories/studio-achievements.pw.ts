// The Achievements room, one achievement and its questions, where the catalogue test cannot see: what each says, nothing cut off, one main action a screen.
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { LAYOUTS } from "../support/phone.ts";
import { checkAxe } from "../journeys/inbox/check-page.ts";
import { storyHasSettled, storyPath, type StoryEntry } from "./support/story.ts";

const { entries } = JSON.parse(readFileSync("storybook-static/index.json", "utf8")) as {
  entries: Record<string, StoryEntry>;
};
const stories = Object.values(entries).filter(entry => entry.title === "Studio/Achievements");
const SEND = "Send for a check";
/** The main button of each story that has one. Retiring and deleting are asked about on a card, whose yes is red. */
const MAIN: Record<string, string> = {
  "room ready": "Add an achievement",
  "room empty": "Add an achievement",
  "achievement waiting": "Back to Achievements",
  "achievement sent back": SEND,
  "achievement changed after it was sent": SEND,
  "achievement failed": SEND,
  "achievement with a change": SEND,
  "achievement with a change sent back, long": SEND,
  "question name": "Next",
  "question name, going on": "Next",
  "question name with no code in it": "Next",
  "question how": "Next",
  "question secret": SEND,
  "question how, changing it": "Save",
  "home of a game that is off": "Put it back on Ruken",
  "room with ones for an Owner": "Add an achievement",
  "achievement for an Owner to say yes to": "Yes, send it for a check",
  "achievement for someone who can edit": "Ask an Owner to OK it",
  "achievement sent back by an Owner": "Ask again",
  "achievement being checked, for someone who can edit": "Back to Achievements",
};

for (const story of stories)
  test(`Studio achievements / ${story.name}`, async ({ page }) => {
    await page.goto(storyPath(story.id));
    await storyHasSettled(page);
    const card = page.getByRole("dialog"),
      main = ((await card.count()) ? card : page.locator(".studio")).locator(".button.main:visible"),
      label = MAIN[story.name];
    await expect(main).toHaveText(label ? [label] : []);
    for (const { viewport } of Object.values(LAYOUTS)) {
      await page.setViewportSize(viewport);
      expect(
        await page
          .locator(".studio :is(h1, b, .title, .hint, .said)")
          .evaluateAll(all =>
            all
              .filter(one => one.scrollWidth > one.clientWidth + 1 && getComputedStyle(one).display !== "inline")
              .map(one => one.textContent),
          ),
      ).toEqual([]);
      await checkAxe(page);
    }
  });

const open = async (page: Page, name: string) => {
  await page.goto(storyPath(stories.find(story => story.name === name)!.id));
  await storyHasSettled(page);
};

test("the room says who has each one, how it is earned, and where a maker goes on", async ({ page }) => {
  await open(page, "room ready");
  const rows = page.locator("[data-listing]");
  expect(await rows.evaluateAll(all => all.map(one => one.getAttribute("data-listing")))).toEqual([
    "live",
    "live",
    "waiting",
    "draft",
    "draft",
    "sent-back",
    "live",
    "retired",
  ]);
  await expect(rows.first()).toContainText("64%");
  await expect(rows.first()).toContainText("Grab 100 coins · coin-keeper");
  await expect(rows.nth(1)).toContainText("Secret: Moon Jump");
  await expect(rows.nth(1).locator(".rare")).toHaveText(/^Fewer than 10\s*have it$/);
  await expect(rows.nth(1)).toContainText("Hidden until a player earns it · moon-jump");
  // Nobody can earn one that waits, so it isn't "New" yet.
  await expect(rows.nth(2)).not.toContainText("New");
  await expect(rows.nth(3)).toContainText("go on from question 2");
  await expect(rows.nth(4)).toContainText("go on from question 3");
  await expect(rows.nth(5).locator("[data-why]")).toContainText("Say which level it is in.");
  await expect(rows.nth(6)).toContainText("Your change: Sent back");
  await expect(rows.last()).toContainText("Players who have it keep it");
  // A code that can still change, and one nobody new can earn, have nothing to copy.
  expect(await rows.evaluateAll(all => all.map(one => !!one.querySelector("button.copy")))).toEqual([
    true,
    true,
    true,
    false,
    false,
    true,
    true,
    false,
  ]);
});

test("an empty room says how a game tells Ruken, as a full one does", async ({ page }) => {
  for (const room of ["room empty", "room ready"]) {
    await open(page, room);
    await expect(page.getByRole("link", { name: "How your game tells Ruken" })).toHaveAttribute(
      "href",
      "/make/moss-runner/kit?achievements",
    );
  }
});

test("one that is live on a new game is New, one that waits says so once, and a question leaves Delete clear of its foot", async ({
  page,
}) => {
  const screen = page.locator("[data-achievement-screen]");
  await open(page, "achievement new to players");
  await expect(screen).toContainText("New");
  await open(page, "achievement waiting");
  await expect(screen).not.toContainText("New");
  await expect(screen.getByText(/waiting for a check/i)).toHaveCount(1);
  await page.setViewportSize(LAYOUTS.phone.viewport);
  for (const name of ["question name, going on", "question how", "question secret"]) {
    await open(page, name);
    const last = (await page.getByRole("button", { name: "Delete this achievement" }).boundingBox())!,
      { y } = (await page.locator(".foot").boundingBox())!;
    expect(last.y + last.height, name).toBeLessThanOrEqual(y);
  }
});

test("one that came back says why, and Back goes where they came from", async ({ page }) => {
  await open(page, "achievement sent back");
  await expect(page.locator("[data-why]")).toContainText("Your words don't say how to earn it.");
  await expect(page.getByRole("link", { name: "Studio inbox" })).toHaveAttribute("href", "/make/inbox");
  await expect(page.getByRole("link", { name: "Change How to earn it" })).toHaveAttribute("href", /\/how\?inbox$/);
  await open(page, "achievement live");
  await expect(page.locator(".studio")).toContainText("64% of players have it.");
  await expect(page.getByRole("link", { name: "Achievements" })).toHaveAttribute(
    "href",
    "/make/moss-runner/achievements",
  );
  await expect(page.getByRole("link", { name: "Change How to earn it" })).toHaveAttribute("href", /\/how$/);
  // A percent would tell how few they are.
  await open(page, "achievement few players have");
  await expect(page.locator(".studio")).toContainText("Fewer than 10 have it");
  await expect(page.locator(".studio")).not.toContainText("%");
  // Only what a change changes is beside what players see.
  await open(page, "achievement with a change");
  await expect(page.locator("[data-change-list] [data-part]")).toHaveCount(1);
  await expect(page.locator("[data-change-list]")).toContainText("Grab 200 coins");
  await open(page, "achievement retired");
  await expect(page.locator(".studio").getByRole("button")).toHaveCount(0);
  await expect(page.getByRole("link")).toHaveCount(1);
});

test("the game's home leads to its achievements only where a game may have them, and while it is off they can only be read", async ({
  page,
}) => {
  const tile = page.getByRole("link", { name: /^Achievements/ }),
    off = "Your game is off Ruken, so nobody can check this. Put the game back first.";
  for (const [name, line] of [
    ["home", "12 live · 2 waiting for a check"],
    ["home of a game that is off", off],
    ["home failed", "Your achievements didn't load"],
  ] as const) {
    await open(page, name);
    await expect(tile).toHaveAttribute("href", "/make/moss-runner/achievements");
    await expect(tile).toContainText(line);
  }
  await open(page, "home with nothing kept yet");
  await expect(page.getByRole("link", { name: /^Store/ })).toBeVisible();
  await expect(tile).toHaveCount(0);
  for (const name of ["room", "achievement"]) {
    await open(page, name + " of a game that is off");
    await expect(page.locator("[data-closed]")).toHaveText(off);
    await expect(page.locator(".studio .button")).toHaveCount(0);
  }
  await expect(page.locator("[data-change-list]")).toContainText("Grab 200 coins");
  await expect(page.getByRole("link", { name: /^Change/ })).toHaveCount(0);
});

test("the code follows the name, and a name that makes none asks for one", async ({ page }) => {
  await open(page, "question name");
  const name = page.getByRole("textbox", { name: "Name" }),
    code = page.getByRole("textbox", { name: "Its code:" }),
    made = page.locator("[data-code]");
  await expect(made).toHaveCount(0);
  await name.fill("Golden Leaf!");
  await expect(made).toHaveText("Its code: golden-leaf · Your game sends this when a player earns it.");
  await name.fill("カエルの友だち");
  await expect(made).toHaveCount(0);
  await expect(code).toBeVisible();
});

test("the last question saves its answer, then sends what the page showed, and a refusal stays on the page", async ({
  page,
}) => {
  const asked: [string, unknown][] = [];
  await page.route("**/api/make/**", async route => {
    asked.push([
      route.request().method() + " " + new URL(route.request().url()).pathname,
      route.request().postDataJSON(),
    ]);
    if (route.request().method() === "PATCH") return route.fulfill({ json: {} });
    return route.fulfill({ status: 409, json: { problem: "Send your game for a check first." } });
  });
  await open(page, "question secret");
  await page.getByRole("radio", { name: /Yes, keep it secret/ }).click();
  await page.getByRole("button", { name: "Send for a check" }).click();
  await expect(page.getByRole("alert")).toHaveText("Send your game for a check first.");
  const at = "/api/make/moss-runner/achievements/Golden%20Leaf";
  expect(asked).toEqual([
    ["PATCH " + at, { secret: true }],
    [
      "POST " + at + "/state",
      {
        action: "send",
        shown: expect.objectContaining({
          code: "golden-leaf",
          name: "Golden Leaf",
          how: "Find every golden leaf in world 2",
          secret: true,
        }),
      },
    ],
  ]);
});

test("the card that retires one says that a change beside it goes too, and only then", async ({ page }) => {
  const card = page.getByRole("dialog"),
    goes = "Your change to it is deleted too.";
  await open(page, "achievement retiring one with a change");
  await expect(card).toContainText("You can't bring it back. " + goes);
  await open(page, "achievement retiring it");
  await expect(card).toContainText("You can't bring it back.");
  await expect(card).not.toContainText(goes);
});

test("retiring gives the focus to the heading, and nothing is left to press", async ({ page }) => {
  await page.route("**/api/make/**", route =>
    route.fulfill({
      json: {
        id: "Coin Keeper",
        code: "coin-keeper",
        codeFixed: true,
        name: "Coin Keeper",
        how: "Grab 100 coins",
        secret: false,
        state: "retired",
        words: "Retired",
        percent: 64,
        change: null,
      },
    }),
  );
  await open(page, "achievement live");
  await page.getByRole("button", { name: "Retire this achievement" }).click();
  await expect(page.getByRole("dialog")).toContainText(
    "Players who have it keep it. Nobody new can earn it. You can't bring it back.",
  );
  await page.getByRole("button", { name: "Retire it" }).click();
  await expect(page.locator("[data-achievement-screen]")).toHaveAttribute("data-listing", "retired");
  await expect(page.getByRole("heading", { name: "Coin Keeper" })).toBeFocused();
  await expect(page.locator(".studio").getByRole("button")).toHaveCount(0);
});
