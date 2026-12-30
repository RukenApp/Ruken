// The Store room and one extra, where the catalogue test cannot see: each state is said, nothing is cut off, and a screen has one main action.
import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { LAYOUTS } from "../support/phone.ts";
import { waitForState } from "../support/wait.ts";
import { checkAxe } from "../journeys/inbox/check-page.ts";
import { storyHasSettled, storyPath, type StoryEntry } from "./support/story.ts";

const { entries } = JSON.parse(readFileSync("storybook-static/index.json", "utf8")) as {
  entries: Record<string, StoryEntry>;
};
const stories = Object.values(entries).filter(entry => entry.title === "Studio/Store");
/** The main button of each story of one extra, and of a game's home, that has one. Taking it out isn't one. */
const MAIN: Record<string, string> = {
  "extra check and send": "Send for a check",
  "extra failed": "Send for a check",
  "extra waiting": "Back to Store",
  "extra sent back": "Send for a check",
  "extra with a change": "Send for a check",
  "extra with a change sent back, long": "Send for a check",
  "extra taking it out": "Take it out",
  "home of a game that is off": "Put it back on Ruken",
};
const mainOf = (name: string) =>
  name.startsWith("question")
    ? name.endsWith("changing it")
      ? "Save"
      : "Next"
    : name.startsWith("room") && !["room failed", "room of a game that is off"].includes(name)
      ? "Add an extra"
      : MAIN[name];

for (const story of stories)
  test(`Studio store / ${story.name}`, async ({ page }) => {
    await page.goto(storyPath(story.id));
    await storyHasSettled(page);
    const card = page.getByRole("dialog"),
      main = ((await card.count()) ? card : page.locator(".studio")).locator(".button.main:visible"),
      label = mainOf(story.name);
    await expect(main).toHaveText(label ? [label] : []);
    for (const { viewport } of Object.values(LAYOUTS)) {
      await page.setViewportSize(viewport);
      expect(
        await page
          .locator(".studio :is(h1, b, .title, .value, .hint, .said)")
          .evaluateAll(all =>
            all
              .filter(one => one.scrollWidth > one.clientWidth + 1 && getComputedStyle(one).display !== "inline")
              .map(one => one.textContent),
          ),
      ).toEqual([]);
      await checkAxe(page);
    }
  });

const open = async (page: Parameters<typeof storyHasSettled>[0], name: string) => {
  await page.goto(storyPath(stories.find(story => story.name === name)!.id));
  await storyHasSettled(page);
};

test("the room says each extra's state, and what came of a change to it", async ({ page }) => {
  await open(page, "room ready");
  const states = await page
    .locator("[data-listing]")
    .evaluateAll(all => all.map(one => one.getAttribute("data-listing")));
  expect(states).toEqual(["live", "live", "waiting", "draft", "sent-back", "season-over", "out", "live", "draft"]);
  const rows = page.locator("[data-listing]");
  await expect(rows.first()).toContainText("A season pass · until March 31, 2027 · 31 sold · $98.58 to you after fees");
  await expect(rows.nth(1)).toContainText("Something to keep · 214 sold · $389.26 to you after fees");
  // The sales of this one aren't counted yet, so it has no amount.
  await expect(rows.nth(6)).toContainText("96 sold");
  await expect(rows.nth(6)).not.toContainText("to you");
  await expect(rows.nth(3)).toContainText("Something to keep · go on from question 4");
  await expect(rows.nth(7)).toContainText("Your change: Sent back");
  // Why one came back is under its own row, and under no other.
  await expect(rows.locator("[data-why]")).toHaveText(
    Array(2).fill("What players get isn't what you wrote. Change the words or your game. The hats are blue."),
  );
  await expect(rows.nth(4).locator("[data-why]")).toBeVisible();
  await expect(rows.last()).toContainText("No name yet");
});

test("the game's home, the room and an extra say the same about a store no player sees, and a game that is off can only be read", async ({
  page,
}) => {
  for (const [closed, line] of [
    ["turned off", "Your store is off while we look at reports."],
    ["before buying opens", "Players will see your store when buying opens."],
    ["of a game that is off", "Your game is off Ruken, so its store is too. Put the game back first."],
  ] as const)
    for (const screen of ["home", "room", "extra"]) {
      await open(page, `${screen} ${closed}`);
      await expect(
        screen === "home" ? page.getByRole("link", { name: /^Store/ }) : page.locator("[data-closed]"),
      ).toContainText(line);
    }
  await expect(page.locator("[data-extra-screen]")).toContainText("$4.99 · You get about $3.18");
  await expect(page.locator("section.studio .button")).toHaveCount(0);
  await expect(page.getByRole("link", { name: /^Change/ })).toHaveCount(0);
});

test("a game's home leads to its store while a new game waits, while it is off, and when its extras didn't load", async ({
  page,
}) => {
  for (const [name, line, tiles] of [
    ["of a new game that waits", "0 in the store · 1 waiting for a check", 2],
    ["of a game that is off", "Put the game back first.", 2],
    ["failed", "Your store didn't load", 9],
  ] as const) {
    await open(page, "home " + name);
    const store = page.getByRole("link", { name: /^Store/ });
    await expect(store).toHaveAttribute("href", "/make/moss-runner/store");
    await expect(store).toContainText(line);
    await expect(page.locator(".tile")).toHaveCount(tiles);
  }
});

test("on a phone the last row of a question stays at its foot, with what is wrong above the buttons", async ({
  page,
}) => {
  for (const name of ["question price", "question what players get", "extra check and send"])
    for (const [layout, { viewport }] of Object.entries(LAYOUTS)) {
      await page.setViewportSize(viewport);
      await open(page, name);
      const foot = page.locator(".foot"),
        pinned = layout === "phone" || layout === "sideways";
      await expect(foot).toHaveCSS("position", pinned ? "sticky" : "static");
      if (!pinned) continue;
      // Chromium counts a whole bar as 99.9% in view when the page under it isn't a whole number of pixels tall, so its edges are measured.
      const { y: top, height: tall } = (await foot.boundingBox())!;
      expect(top).toBeGreaterThanOrEqual(0);
      expect(Math.round(top + tall)).toBeLessThanOrEqual(viewport.height);
      // Twelve prices are longer than any phone.
      if (name === "question price") {
        await foot.getByRole("button", { name: "Next" }).click();
        await expect(foot.getByRole("alert")).toBeInViewport({ ratio: 1 });
        const { y, height } = (await foot.boundingBox())!;
        expect(Math.round(y + height)).toBe(viewport.height);
      }
      // The last thing on the page scrolls clear of it.
      const last = page.getByRole("button", { name: "Delete this extra" });
      await last.evaluate(one => one.scrollIntoView({ block: "end" }));
      await expect
        .poll(async () => {
          const box = (await last.boundingBox())!,
            { y } = (await foot.boundingBox())!;
          return box.y + box.height <= y;
        })
        .toBe(true);
    }
});

test("sends what the page showed, says when that changed, and gives the focus to the heading once Send is gone", async ({
  page,
}) => {
  await open(page, "extra check and send");
  const send = page.getByRole("button", { name: "Send for a check" }),
    heading = page.getByRole("heading", { level: 1 });
  let said: Record<string, unknown> = {},
    changed = true;
  await page.route("**/extras/*/state", route => {
    said = route.request().postDataJSON();
    const { shown } = said as { shown: object };
    return changed
      ? route.fulfill({ status: 409, json: { problem: "This changed while you were here. Load the page again." } })
      : route.fulfill({ json: { ...shown, state: "waiting", words: "Waiting for a check" } });
  });
  await send.click();
  await expect(page.getByRole("alert")).toHaveText("This changed while you were here. Load the page again.");
  expect(said).toMatchObject({
    action: "send",
    shown: { code: "cave-levels", name: "Cave Levels", kind: "keep", priceCents: 299, youGetCents: 182, lastDay: null },
  });
  await expect(heading).not.toBeFocused();
  changed = false;
  await send.click();
  await expect(heading).toHaveText("Cave Levels is waiting for a check");
  await expect(heading).toBeFocused();
  // Its heading says it, so nothing else does.
  await expect(page.locator("[data-extra-screen]").getByText(/waiting for a check/i)).toHaveCount(1);
});

test("after Send the heading is clear of the top row, wherever the page was scrolled to", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 480 });
  await open(page, "extra check and send");
  const send = page.getByRole("button", { name: "Send for a check" }),
    heading = page.getByRole("heading", { level: 1 });
  // The top row lies over the page's top.
  const row = (await page.locator("[data-room-top]").boundingBox())!.height;
  await page.route("**/extras/*/state", route =>
    route.fulfill({
      json: {
        ...(route.request().postDataJSON() as { shown: object }).shown,
        state: "waiting",
        words: "Waiting for a check",
      },
    }),
  );
  await send.evaluate(one => window.scrollTo(0, one.getBoundingClientRect().bottom));
  expect((await heading.boundingBox())!.y).toBeLessThan(row);
  await send.click();
  await expect(heading).toBeFocused();
  await expect.poll(async () => (await heading.boundingBox())!.y).toBeGreaterThanOrEqual(row);
  await expect(heading).toBeInViewport({ ratio: 1 });
});

test("an answered one says nothing is missing, and an empty room says that nobody gets a refund", async ({ page }) => {
  await open(page, "extra check and send");
  await expect(page.locator("[data-extra-screen]")).not.toContainText("Not finished");
  expect(await page.locator("[data-part]").evaluateAll(all => all.at(-1)!.getAttribute("data-part"))).toBe("code");
  await expect(page.locator("[data-part=code]")).toContainText(/^\s*Code\s*cave-levels/);
  for (const room of ["room empty", "room ready"]) {
    await open(page, room);
    await expect(page.locator("[data-store-room]")).toContainText(
      "Players can't get refunds on extras, so we check each one before it goes in the store.",
    );
  }
});

test("on a phone what a price pays stays in view once it is picked", async ({ page }) => {
  await page.setViewportSize(LAYOUTS.phone.viewport);
  await open(page, "question price");
  for (const price of ["$0.99", "$39.99"]) {
    await page.getByRole("button", { name: price }).click();
    await expect(page.getByText(/^You get about .* you keep 70%/)).toBeInViewport({ ratio: 1 });
  }
});

test("one that came back says why, and Back goes to the inbox it was opened from", async ({ page }) => {
  await open(page, "extra sent back");
  await expect(page.locator("[data-why]")).toContainText(
    "What players get isn't what you wrote. Change the words or your game. The hats are blue.",
  );
  await expect(page.getByRole("link", { name: "Studio inbox" })).toHaveAttribute("href", "/make/inbox");
  await open(page, "extra live");
  await expect(page.getByRole("link", { name: "Store" })).toHaveAttribute("href", "/make/moss-runner/store");
  await expect(page.getByRole("link", { name: "Change Price" })).toHaveAttribute("href", /\/price\?onechange$/);
  // Only what a change changes is beside what players see.
  await open(page, "extra with a change");
  await expect(page.locator("[data-change-list] [data-part]")).toHaveCount(1);
  await expect(page.locator("[data-change-list]")).toContainText("$4.99 · You get about $3.18");
});

test("a season ends on one of three days or another, from today on, and nothing goes on without an answer", async ({
  page,
}) => {
  await open(page, "question kind");
  const form = page.locator("[data-extra-question]"),
    next = page.getByRole("button", { name: "Next" });
  await next.click();
  await expect(form.getByRole("alert")).toHaveText("Pick what you're selling.");
  await page.getByRole("radio", { name: /A season pass/ }).click();
  await next.click();
  await expect(form.getByRole("alert")).toHaveText("Pick a day from today to a year from now.");
  const days = page.locator("[data-days]");
  await expect(days.locator(".rk-chip")).toHaveText([
    "January 31, 2027",
    "March 31, 2027",
    "June 30, 2027",
    "Another day",
  ]);
  await days.getByText("March 31, 2027", { exact: true }).click();
  await expect(days).toContainText("Everything you add until March 31, 2027 is in the pass.");
  await days.getByText("Another day").click();
  // The calendar opens on the day that is picked, three months on.
  for (let n = 0; n < 3; n++) await days.locator(".cal .step").first().click();
  await expect(days.locator(".day").nth(21)).toBeDisabled();
  await days.locator(".day").nth(22).click();
  await expect(days).toContainText("Everything you add until December 23, 2026 is in the pass.");
  // A year on is the last day the server takes.
  for (let n = 0; n < 12; n++) await days.locator(".cal .step").last().click();
  await expect(days.locator(".day").nth(23)).toBeDisabled();
  await days.locator(".day").nth(22).click();
  await expect(days).toContainText("Everything you add until December 23, 2027 is in the pass.");
});

test("finishing later keeps a season pass whose day isn't picked yet", async ({ page }) => {
  await open(page, "question kind");
  let said: unknown;
  await page.route("**/api/make/moss-runner/extras", route => {
    said = route.request().postDataJSON();
    return route.fulfill({ json: { id: "new" } });
  });
  await page.getByRole("radio", { name: /A season pass/ }).click();
  await page.getByRole("button", { name: "Finish later" }).click();
  await expect.poll(() => said).toEqual({ kind: "pass" });
  await expect(page.getByRole("alert")).toHaveCount(0);
});

test("once a picture is saved or removed there is nothing to cancel, so the button says Back", async ({ page }) => {
  const uploaded = Promise.withResolvers<void>();
  await page.route("**/api/make/moss-runner/extras/**", async route => {
    const put = route.request().method() === "PUT";
    if (put) await uploaded.promise;
    await route.fulfill({
      json: {
        id: "island",
        state: "in_store",
        change: { state: "draft", picture: put ? "/media/pictures/moss/1.png" : null },
      },
    });
  });
  const leave = page.locator(".foot .button").first(),
    heading = page.getByRole("heading", { level: 1 });
  await open(page, "question what players get, changing it");
  await expect(leave).toHaveText("Cancel");
  await page.getByRole("button", { name: "Remove the picture" }).click();
  await expect(leave).toHaveText("Back");
  await expect(page.locator("[data-picture]")).toHaveAttribute("data-picture", "none");
  // The button that was pressed is gone.
  await expect(heading).toBeFocused();
  await open(page, "question what players get, changing it");
  await page.getByRole("button", { name: "Change the picture" }).focus();
  await page
    .locator("input[type=file]")
    .setInputFiles({ name: "moss.png", mimeType: "image/png", buffer: Buffer.from("moss") });
  // A browser takes the focus from what is shut away only when it next draws, so an answer before that would lose none.
  await waitForState(page.locator("[data-extra-question]"), "saving");
  await page.evaluate(
    () =>
      new Promise<void>(done => {
        requestAnimationFrame(() => requestAnimationFrame(() => done()));
      }),
  );
  uploaded.resolve();
  await expect(leave).toHaveText("Back");
  // The button is still there, but it was shut away while the picture was on its way.
  await expect(heading).toBeFocused();
});

test("a name that makes no code asks for one, and any other doesn't", async ({ page }) => {
  await open(page, "question name");
  const name = page.getByRole("textbox", { name: "Name" }),
    code = page.getByRole("textbox", { name: "Its code:" });
  await name.fill("Frog Island");
  await expect(code).toHaveCount(0);
  await name.fill("カエルの島");
  await expect(code).toBeVisible();
  await expect(page.locator("form")).toContainText("Give it a code yourself, like frog-island.");
  // The server says when a code is fixed: one that was sent, though it is a draft again and nothing says why it came back.
  await open(page, "question name of one that was sent");
  await name.fill("カエルの島");
  await expect(page.getByRole("button", { name: "Next" })).toBeVisible();
  await expect(code).toHaveCount(0);
});
