// What the catalogue test cannot see from boxes alone (spec criteria 4, 5 and 8, edge case "WebKit"): glass blurs on
// both engines, a corner falls back to round where squircle is not drawn, a press on a card's own edge leaves it open,
// and the staff room list opens and closes with keys and the gamepad on phones and tablets.
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { words } from "../../src/lib/words/en.ts";
import { viewportProblems } from "../support/layout.ts";
import { PAD, plugInPad, pressPad } from "../support/pad.ts";
import { LAYOUTS } from "../support/phone.ts";
import { pageHasSettled } from "../support/wait.ts";
import { storyHasSettled, storyPath, tabKey, type StoryEntry } from "./support/story.ts";

const entries = Object.values(
  (
    JSON.parse(readFileSync(join(process.cwd(), "storybook-static/index.json"), "utf8")) as {
      entries: Record<string, StoryEntry>;
    }
  ).entries,
);

async function open(page: Page, name: string, size = { width: 1440, height: 900 }): Promise<void> {
  const story = entries.find(entry => entry.type === "story" && entry.name === name);
  if (story === undefined) throw new Error(`No story named "${name}"`);
  await page.setViewportSize(size);
  await page.goto(storyPath(story.id));
  await storyHasSettled(page);
}

for (const [name, selector] of [
  ["IconButton, over a clip", "button"],
  ["Button, main over a clip", "button"],
  ["PlayButton, play over a clip", "button"],
  ["Card on glass", "dialog"],
] as const)
  test(`glass blurs: ${name}`, async ({ page }) => {
    await open(page, name);
    const look = await page
      .locator(`#storybook-root ${selector}`)
      .first()
      .evaluate(el => {
        const style = getComputedStyle(el) as CSSStyleDeclaration & { webkitBackdropFilter?: string };
        return { blur: `${style.backdropFilter} ${style.webkitBackdropFilter ?? ""}`, fill: style.backgroundImage };
      });
    expect(look.blur).toContain("blur");
    expect(look.fill).toContain("gradient");
  });

test("a corner is a squircle where the browser draws one, and plain round elsewhere", async ({ page }) => {
  await open(page, "Button, main, rest");
  const corner = await page
    .locator("#storybook-root button")
    .first()
    .evaluate(el => {
      const style = getComputedStyle(el) as CSSStyleDeclaration & { cornerShape?: string };
      return {
        squircle: CSS.supports("corner-shape", "squircle"),
        shape: style.cornerShape ?? "",
        radius: parseFloat(style.borderTopLeftRadius),
      };
    });
  expect(corner.radius).toBeGreaterThan(0);
  if (corner.squircle) expect(corner.shape).toMatch(/^(squircle|superellipse\(2\))$/);
});

test("keyboard focus leaves the card's own shadow and draws no ring around the dialog", async ({ page }) => {
  await open(page, "Card, open");
  const card = page.locator("dialog");
  await expect(card).toBeFocused();
  await page.keyboard.press(tabKey(page));
  await expect(card).not.toBeFocused();
  const shadow = await card.evaluate(el => getComputedStyle(el).boxShadow);
  expect(shadow).not.toBe("none");
  await card.focus();
  await expect(page.locator("dialog:focus-visible")).toBeFocused();
  await expect(card).toHaveCSS("outline-style", "none");
  await expect(card).toHaveCSS("box-shadow", shadow);
});

test("Tab draws the code ring around the boxes and leaves the input bare", async ({ page }) => {
  await open(page, "CodeBoxes, waiting");
  await page.keyboard.press(tabKey(page));
  const boxes = page.locator(".boxes");
  const input = boxes.locator("input");
  await expect(input).toBeFocused();
  await expect(input).toHaveCSS("outline-style", "none");
  await expect(input).toHaveCSS("box-shadow", "none");
  await expect(boxes).toHaveCSS("outline-style", "solid");
});

for (const name of ["Followed signed out", "FeedEnd"]) {
  test(name + " keeps the phone portrait inset", async ({ page }) => {
    await open(page, name, { width: 360, height: 640 });
    const inset = await page.locator(".screen.empty").evaluate(el => parseFloat(getComputedStyle(el).paddingTop));
    expect(inset).toBeGreaterThanOrEqual(145);
    expect(await viewportProblems(page)).toEqual([]);
  });
}

test("More ways shows the QR drawing on the QR code tile", async ({ page }) => {
  await open(page, "More ways");
  const tile = page.getByRole("button", { name: "QR code", exact: true });
  await expect(tile.locator('svg path[d*="M14 14"]')).toHaveCount(1);
});

test("a code pasted with a space in it fills all six boxes", async ({ page }) => {
  await open(page, "CodeBoxes, resent");
  const code = page.locator("input[autocomplete=one-time-code]");
  // A real cut and paste: setting the value would skip what the browser does to pasted words.
  await page.evaluate(() => document.body.append(document.createElement("textarea")));
  await page.locator("textarea").fill("419 027");
  await page.locator("textarea").press("ControlOrMeta+a");
  await page.locator("textarea").press("ControlOrMeta+x");
  await expect(page.locator("textarea")).toHaveValue("");
  await code.press("ControlOrMeta+v");
  await expect(code).toHaveValue("419027");
  await expect(page.locator(".code .box")).toHaveText([..."419027"]);
});

test("a seventh number changes nothing, wherever it is typed", async ({ page }) => {
  await open(page, "CodeBoxes, resent");
  const code = page.locator("input[autocomplete=one-time-code]");
  await code.press("1");
  await page.keyboard.type("23456");
  await expect(code).toHaveValue("123456");
  for (const at of [0, 3, 6]) {
    await code.evaluate((el: HTMLInputElement, caret) => el.setSelectionRange(caret, caret), at);
    await page.keyboard.type("9");
    await expect(code).toHaveValue("123456");
    expect(await code.evaluate((el: HTMLInputElement) => el.selectionStart)).toBe(at);
  }
  await expect(page.locator(".code .box")).toHaveText([..."123456"]);
  // A number in the way can still be taken out and typed again, where the caret is.
  await code.evaluate((el: HTMLInputElement) => el.setSelectionRange(3, 3));
  await page.keyboard.press("Backspace");
  await page.keyboard.type("78");
  await expect(code).toHaveValue("127456");
});

async function expectMessageAboveActions(page: Page, messageSelector: string): Promise<void> {
  expect(await viewportProblems(page)).toEqual([]);
  const message = (await page.locator(messageSelector).boundingBox())!;
  const actions = (await page.locator("dialog .actions").boundingBox())!;
  expect(message.y + message.height).toBeLessThanOrEqual(actions.y);
}

async function expectNoDialogScroll(page: Page): Promise<void> {
  const { scrollHeight, clientHeight } = await page.locator("dialog").evaluate(dialog => ({
    scrollHeight: dialog.scrollHeight,
    clientHeight: dialog.clientHeight,
  }));
  expect(scrollHeight).toBeLessThanOrEqual(clientHeight);
}

for (const size of [
  { width: 360, height: 540 },
  { width: 360, height: 640 },
  { width: 844, height: 320 },
  { width: 1440, height: 900 },
]) {
  test(`signed-out sharing fits at ${size.width}x${size.height}`, async ({ page }) => {
    await open(page, "ShareCard signed out", size);
    const copy = (await page.getByRole("button", { name: "Copy link", exact: true }).boundingBox())!;
    expect(copy.height).toBeGreaterThanOrEqual(54);
    expect(copy.height).toBeLessThanOrEqual(58);
    await expectMessageAboveActions(page, "dialog .share p");
    if (size.height === 540 || size.height === 320) await expectNoDialogScroll(page);
  });
}

for (const size of [
  { width: 844, height: 320 },
  { width: 667, height: 300 },
  { width: 844, height: 390 },
  { width: 667, height: 375 },
  { width: 360, height: 540 },
  { width: 360, height: 640 },
]) {
  test(`SignInAskCard fits over the feed at ${size.width}x${size.height}`, async ({ page }) => {
    await open(page, "SignInAskCard", size);
    // The card's code comes after the feed behind it, so the card may still be rising when the feed has settled.
    await pageHasSettled(page, "dialog[open]");
    await expectMessageAboveActions(page, 'dialog [data-state="ask"]');
    if (size.height <= 320) await expectNoDialogScroll(page);
  });
}

async function expectGameNameTarget(page: Page, failed: boolean): Promise<void> {
  const game = (await page.getByRole("heading").getByRole("button", { name: "Orbit" }).boundingBox())!;
  expect(game.width).toBeGreaterThanOrEqual(48);
  expect(game.height).toBeGreaterThanOrEqual(48);
  const neighbors = [".follow", ".play", "header.top", "nav.menu"];
  if (failed) neighbors.push(".failure");
  for (const selector of neighbors) {
    const box = (await page.locator(selector).boundingBox())!;
    const across = Math.min(game.x + game.width, box.x + box.width) - Math.max(game.x, box.x);
    const down = Math.min(game.y + game.height, box.y + box.height) - Math.max(game.y, box.y);
    expect(Math.min(across, down), `game name overlaps ${selector}`).toBeLessThanOrEqual(0);
  }
}

const feedSizes = [
  ...Object.values(LAYOUTS).map(({ viewport }) => viewport),
  { width: 360, height: 540 },
  { width: 844, height: 320 },
  { width: 640, height: 680 },
  { width: 1024, height: 640 },
];

for (const size of feedSizes) {
  test(`feed game name has a clear tap target at ${size.width}x${size.height}`, async ({ page }) => {
    await open(page, "Fresh playing", size);
    await expectGameNameTarget(page, false);
    expect(await viewportProblems(page)).toEqual([]);
  });
}

for (const size of [
  ...feedSizes,
  { width: 768, height: 801 },
  { width: 667, height: 375 },
  { width: 667, height: 300 },
  { width: 1080, height: 660 },
  { width: 1133, height: 590 },
  { width: 1024, height: 520 },
  { width: 1100, height: 600 },
  { width: 600, height: 501 },
  { width: 601, height: 640 },
]) {
  test(`failed clip controls stay clear of the feed controls at ${size.width}x${size.height}`, async ({ page }) => {
    await open(page, "Clip failed", size);
    await expectGameNameTarget(page, true);
    if (size.height >= 352) await expect(page.locator(".failure p")).toBeVisible();
    await expect(page.getByRole("button", { name: "Try again", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Next game" })).toBeVisible();
    expect(await viewportProblems(page)).toEqual([]);
    const card = (await page.locator(".failure").boundingBox())!;
    const top = (await page.locator("header.top").boundingBox())!;
    const info = (await page.locator(".info").boundingBox())!;
    expect(card.y).toBeGreaterThanOrEqual(top.y + top.height);
    expect(card.y + card.height <= info.y || card.x >= info.x + info.width).toBe(true);
    await expect(page.locator(".info p")).toHaveCount(0);
  });
}

for (const [name, selector] of [
  ["Clip failed", ".failure"],
  ["ShareCard signed out", "dialog"],
] as const) {
  test(name + " uses solid felt", async ({ page }) => {
    await open(page, name);
    const card = page.locator(selector);
    await expect(card).toHaveCSS("background-color", "rgb(17, 47, 44)");
    await expect(card).toHaveCSS("background-image", "none");
    await expect(card).toHaveCSS("backdrop-filter", "none");
    if (name === "Clip failed") await expect(page.locator("video")).toHaveCSS("filter", /blur\(18px\)/);
  });
}

test("feed tabs and Follow tint the clip beneath them", async ({ page }) => {
  await open(page, "Fresh playing");
  await expect(page.getByRole("tablist")).toHaveCSS("background-image", /linear-gradient\(rgba\(8, 30, 27, 0.52\)/);
  await expect(page.locator(".follow")).toHaveCSS("background-color", "rgba(0, 40, 30, 0.45)");
  await expect(page.locator(".follow")).toHaveCSS("backdrop-filter", /blur/);
});

for (const size of [
  { width: 360, height: 540 },
  { width: 844, height: 320 },
  { width: 667, height: 300 },
  { width: 1024, height: 520 },
]) {
  test(`signed-out tabs fit on solid felt at ${size.width}x${size.height}`, async ({ page }) => {
    await open(page, "Your turn signed out", size);
    expect(await viewportProblems(page)).toEqual([]);
    const tabs = page.getByRole("tablist");
    await expect(tabs).toHaveCSS("background-color", "rgb(0, 79, 70)");
    await expect(tabs).toHaveCSS("backdrop-filter", "none");
    await expect(tabs.getByRole("tab", { selected: true })).toHaveCSS("background-color", "rgb(255, 255, 255)");
  });
}

test("a press on the card's own edge leaves it open; a press on the dim closes it", async ({ page }) => {
  await open(page, "Card, open");
  const card = page.locator("dialog");
  const box = await card.boundingBox();
  if (box === null) throw new Error("No card on screen");
  await page.mouse.click(box.x + 8, box.y + box.height / 2);
  await expect(card).toHaveAttribute("data-state", "open");
  await page.mouse.click(5, 5);
  await expect(card).toHaveAttribute("data-state", "closed");
});

test("the room list opens with keys, puts the focus on the room you are in, and Escape closes it back to Rooms", async ({
  page,
}) => {
  await open(page, "RoomList, closed", { width: 820, height: 1180 });
  await page.keyboard.press(tabKey(page));
  await page.keyboard.press("Enter");
  const rooms = page.locator("nav.rooms");
  await expect(rooms).toHaveAttribute("data-state", "open");
  // The focus lands on the room the person is in, not on the first button of the list.
  await expect(rooms.locator("[aria-current=page]")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(rooms).toHaveAttribute("data-state", "closed");
  await expect(page.getByRole("button", { name: "Rooms" })).toBeFocused();
});

test("a maker whose answer is being checked reads that it is the answer, not the review", async ({ page }) => {
  await open(page, "ReviewsRoom being checked");
  await expect(page.getByText("Your answer: We're checking this post", { exact: true })).toBeVisible();
});

for (const [name, quiet] of [
  ["CaseScreen ready", "Send it back"],
  ["PostCase review ready", "Take it down"],
  ["HelpCase ready", "Take it down"],
] as const)
  test(`a quiet button stands out from its tile: ${name}`, async ({ page }) => {
    await open(page, name);
    await expect(page.getByRole("button", { name: quiet })).toHaveCSS("background-color", "rgb(17, 47, 44)");
    await expect(page.locator(".tile", { has: page.getByRole("button", { name: quiet }) })).toHaveCSS(
      "background-color",
      "rgb(0, 79, 70)",
    );
  });

for (const [name, quiet] of [
  ["Record ready", "Show older"],
  ["Record more failed", "Try again"],
] as const)
  test(`a quiet button stands out from the card of lines: ${name}`, async ({ page }) => {
    await open(page, name);
    await expect(page.locator("section").getByRole("button", { name: quiet })).toHaveCSS(
      "background-color",
      "rgb(17, 47, 44)",
    );
  });

for (const [name, why] of [
  ["Record too many to save", "One file holds up to 1,000 lines. Search or pick a filter first."],
  ["Record own too many to save", "One file holds up to 1,000 lines. Search first."],
] as const)
  test(`the save button says why it is off, beside it: ${name}`, async ({ page }) => {
    await open(page, name);
    const save = page.getByRole("button", { name: "Save as a file" });
    await expect(save).toBeDisabled();
    await expect(save).toHaveAccessibleDescription(why);
    await expect(page.getByText(why)).toBeInViewport();
  });

test("the Record's filters stay where they are while lines load", async ({ page }) => {
  const tops: number[] = [];
  for (const name of ["Record ready", "Record loading", "Record none like this"]) {
    await open(page, name, { width: 360, height: 640 });
    if (name !== "Record ready") await expect(page.getByRole("button", { name: "Save as a file" })).toBeDisabled();
    tops.push((await page.getByRole("radio", { name: "Everything" }).boundingBox())!.y);
  }
  expect(new Set(tops).size, String(tops)).toBe(1);
});

test("a line of the Record from an earlier day says the day in full, and fits a small phone", async ({ page }) => {
  await open(page, "Record ready", { width: 360, height: 640 });
  const line = page.locator("li[data-line]", { hasText: "Sam took Bog Bash down" });
  await expect(line).toContainText("December 21, 2026 · 4:30 PM CST");
  expect(await line.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  await expect(page.locator("li[data-line]").first()).not.toContainText("2026");
});

test("a small phone shows a whole line of the Record, and says who sees what under the lines", async ({ page }) => {
  await open(page, "Record ready", { width: 360, height: 640 });
  await expect(page.locator("li[data-line]").first()).toBeInViewport({ ratio: 1 });
  await expect(page.locator("header", { hasText: "Everything staff and the AI did" })).not.toContainText("Leads");
  await expect(page.locator("section ~ .note")).toContainText("Everyone else sees only their own.");
});

for (const name of ["CaseScreen own", "ListingCase own", "ReportCase own", "PostCase own", "HelpCase own"])
  test(`the decision card says it is not theirs: ${name}`, async ({ page }) => {
    await open(page, name);
    const card = page.locator(".tile", { hasText: "so someone else decides." });
    await expect(card.getByRole("heading")).toHaveText("Not your call");
    await expect(card.getByRole("button")).toHaveCount(0);
  });

test("a reported game shows what players see, and leaving it up comes first", async ({ page }) => {
  await open(page, "ReportCase ready", { width: 360, height: 640 });
  await expect(page.locator(".tile", { hasText: "What players see" })).toContainText("Everyone jumps in the bog.");
  await expect(page.getByRole("link", { name: "Open its page and play it" })).toHaveAttribute("href", "#bog-bash");
  await expect(page.getByRole("img", { name: "Picture 1" })).toBeVisible();
  const call = page.locator(".tile", { hasText: "Your call" }).getByRole("button");
  await expect(call).toHaveText(["Leave it up", "Take it down"]);
  await expect(call.nth(1)).toHaveClass(/quiet/);
  await open(page, "ReportCase off Ruken");
  await expect(page.locator(".staff")).toContainText("It isn't on Ruken right now");
  await expect(page.getByRole("link", { name: "Open its page and play it" })).toHaveCount(0);
});

for (const [name, buttons] of [
  ["CaseScreen reported by them", ["Let it in", "Send it back"]],
  ["ReportCase only leave up", ["Leave it up"]],
] as const)
  test(`the decision card says why Take it down is missing: ${name}`, async ({ page }) => {
    await open(page, name);
    const card = page.locator(".tile", { hasText: "Your call" });
    await expect(card.getByRole("button")).toHaveText([...buttons]);
    await expect(card).toContainText("You reported this game, so someone else takes it down.");
  });

test("a mark on a report leaves its title the width of the row on a phone", async ({ page }) => {
  await open(page, "ReportsList sorted", { width: 360, height: 640 });
  const row = page.locator("[data-report-row]", { hasText: "Look again" }).first();
  const [all, words] = await Promise.all(
    ["button.row", ".words"].map(part => row.locator(part).evaluate(el => el.clientWidth)),
  );
  expect(words).toBeGreaterThan(all! * 0.75);
});

test("an account shows the line of a press that was just made", async ({ page }) => {
  const line = { id: "new", action: "account.note", by: "Kai", at: "2026-12-22T18:00Z" };
  await page.route("**/api/staff/notes", route =>
    route.fulfill({ json: { id: "n", words: "They called.", by: "Kai", at: line.at } }),
  );
  await page.route("**/api/staff/accounts/*/happened", route => route.fulfill({ json: [line] }));
  await open(page, "StaffNote asking");
  const card = page.getByRole("dialog");
  await card.getByRole("textbox").fill("They called.");
  await card.getByRole("button", { name: "Save" }).click();
  await expect(page.locator(".tile", { hasText: "What happened" })).toContainText(/Kai wrote a note on/);
});

test("someone with strikes can still be added to staff, and the card says how many first", async ({ page }) => {
  await open(page, "AddPerson with strikes");
  const card = page.getByRole("dialog");
  await expect(card.locator("[data-strikes]")).toHaveText("2 strikes");
  await expect(card.getByRole("button", { name: "Add them" })).toBeEnabled();
});

test("Look again has a heading with its whole name on a phone", async ({ page }) => {
  await open(page, "Appeals ready", { width: 360, height: 640 });
  await expect(page.getByRole("heading", { level: 1, name: "Look again" })).toBeInViewport({ ratio: 1 });
});

test("the staff list says whose calls wait to be looked over", async ({ page }) => {
  await open(page, "Team ready");
  await expect(page.getByRole("link", { name: /^Rae/ })).toContainText("2 calls to look over");
});

test("saving How we do it with nothing changed sends nothing", async ({ page }) => {
  let sent = 0;
  await page.route("**/api/staff/how/*", route => {
    sent++;
    return route.fulfill({ status: 500 });
  });
  await open(page, "How ready");
  await page.locator('[data-do="edit"]').click();
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.locator('[data-do="edit"]')).toBeFocused();
  expect(sent).toBe(0);
});

test("Let it in asks once, and sends nothing until then", async ({ page }) => {
  let sent = 0;
  await page.route("**/api/staff/games/*", route => {
    sent++;
    return route.fulfill({ json: { says: "It's in." } });
  });
  await open(page, "CaseScreen ready");
  const call = page.locator(".tile", { hasText: "Your call" }),
    card = page.getByRole("dialog");
  await call.getByRole("button", { name: "Let it in" }).click();
  await expect(card).toContainText("Sure?");
  await expect(card).toContainText("Players see");
  expect(sent).toBe(0);
  await card.getByRole("button", { name: "Let it in" }).click();
  await expect(page.getByRole("status")).toHaveText("It's in.");
  expect(sent).toBe(1);
});

for (const [name, asks] of [
  ["ListingCase extra", "Let Sky levels in? Your yes counts right away."],
  ["ListingCase change", "Let the changes to Sky levels in? Your yes counts right away."],
  ["ListingCase achievement", "Let Dry feet in? Your yes counts right away."],
  ["ListingCase version", "Let Uncensored version in? Players can pick it right away."],
] as const)
  test(`letting in what a maker adds asks once too, and sends nothing until then: ${name}`, async ({ page }) => {
    const sent: unknown[] = [];
    await page.route("**/api/staff/listings/*", route => {
      sent.push(route.request().postDataJSON());
      return route.fulfill({ json: { says: "Accepted." } });
    });
    await open(page, name);
    const call = page.locator(".tile", { hasText: "Your call" }),
      card = page.getByRole("dialog");
    await call.getByRole("button", { name: "Let it in" }).click();
    await expect(card).toContainText("Sure?");
    await expect(card).toContainText(asks);
    await card.getByRole("button", { name: "Close", exact: true }).click();
    await expect(card).toHaveCount(0);
    expect(sent).toEqual([]);
    await call.getByRole("button", { name: "Let it in" }).click();
    await card.getByRole("button", { name: "Let it in" }).click();
    await expect(card).toHaveCount(0);
    await expect(page.getByRole("status")).toHaveText("Accepted.");
    await expect(page.getByRole("status")).toBeFocused();
    expect(sent).toEqual([{ version: 2, decision: "accepted" }]);
  });

test("a game's languages are read together and let in with one yes, each by its own answer, and one that can't go in is named", async ({
  page,
}) => {
  const sent: [string, unknown][] = [],
    changed = "The maker changed this. Look at the new one.";
  await page.route("**/api/staff/listings/*", route => {
    const id = route.request().url().split("/").at(-1)![0]!;
    sent.push([id, route.request().postDataJSON()]);
    return id === "j"
      ? route.fulfill({ status: 409, json: { says: changed } })
      : route.fulfill({ json: { says: "Accepted." } });
  });
  await open(page, "LanguagesCase ready");
  const call = page.locator(".tile", { hasText: "Your call" }),
    card = page.getByRole("dialog"),
    language = (code: string) => page.locator(`[data-language=${code}]`);
  await expect(language("ja")).toContainText("Hop across the pond.");
  await expect(language("ja").locator("[lang=ja]")).toHaveText([
    "池を飛び越えよう。",
    "池を渡ろう。",
    "パーティー帽子",
  ]);
  await call.getByRole("button", { name: "Let all 3 in" }).click();
  await expect(card).toContainText("Sure?");
  await expect(card).toContainText("Arabic (العربية), Japanese (日本語), Russian (Русский)");
  await card.getByRole("button", { name: "Close", exact: true }).click();
  await expect(card).toHaveCount(0);
  expect(sent).toEqual([]);
  await call.getByRole("button", { name: "Let all 3 in" }).click();
  await card.getByRole("button", { name: "Let all 3 in" }).click();
  await expect(card).toHaveCount(0);
  await expect(page.getByRole("status")).toHaveText("2 are in. These didn't go in: Japanese (日本語).");
  await expect(page.getByRole("status")).toBeFocused();
  // Each on the version that was read.
  expect(sent).toEqual([
    ["l", { version: 1, decision: "accepted" }],
    ["j", { version: 2, decision: "accepted" }],
    ["r", { version: 1, decision: "accepted" }],
  ]);
  await expect(language("ja").getByRole("alert")).toHaveText(changed);
  await expect(page.getByRole("alert")).toHaveCount(1);
  await expect(language("ru")).toContainText("Accepted.");
  await expect(page.getByRole("button", { name: /^(Let|Send)/ })).toHaveCount(0);
  await expect(call.getByRole("button", { name: "To check" })).toBeVisible();
});

test("a language whose answer never came is never said to be out, because it may be in", async ({ page }) => {
  await page.route("**/api/staff/listings/*", route =>
    route.request().url().endsWith("j".repeat(24)) ? route.abort() : route.fulfill({ json: { says: "Accepted." } }),
  );
  await open(page, "LanguagesCase asking");
  await page.getByRole("dialog").getByRole("button", { name: "Let all 3 in" }).click();
  await expect(page.getByRole("status")).toHaveText(
    "2 are in. We can't tell if these went in: Japanese (日本語). Look in To check.",
  );
  await expect(page.getByRole("alert")).toHaveText(/may or may not be in/);
});

test("the language of the page can't be changed while the answers go out, which would stop the rest", async ({
  page,
}) => {
  let go = () => {};
  const held = new Promise<void>(done => (go = done));
  await page.route("**/api/staff/listings/*", async route => {
    await held;
    await route.fulfill({ json: { says: "Accepted." } });
  });
  await open(page, "LanguagesCase asking");
  const card = page.getByRole("dialog");
  await card.getByRole("button", { name: "Let all 3 in" }).click();
  await card.getByRole("button", { name: /Language/ }).click();
  await expect(card).toHaveCount(1);
  await expect(card).toContainText("Sure?");
  go();
  await expect(page.getByRole("status")).toHaveText("All 3 are in.");
});

test("the maker of a game's languages can't let them in", async ({ page }) => {
  await open(page, "LanguagesCase own");
  await expect(page.getByRole("button", { name: /^(Let|Send)/ })).toHaveCount(0);
});

test("a game's languages stand in one row of To check", async ({ page }) => {
  await open(page, "ToCheck languages together");
  await expect(page.locator(".tile", { hasText: "Waiting" }).locator(".row")).toHaveCount(3);
  await expect(page.getByRole("button", { name: /^2 languages/ })).toContainText("Frog Hop");
});

for (const [name, said, buttons] of [
  ["CaseScreen decided", /Sam let .+ in/, 0],
  ["CaseScreen sent back by Ruken", /Ruken sent .+ back/, 0],
  ["CaseScreen let in, and out", /Sam let .+ in/, 1],
] as const)
  test(`a decided game says what was decided, by whom and when: ${name}`, async ({ page }) => {
    await open(page, name);
    const card = page.locator(".tile", { has: page.locator("[data-decision]") });
    await expect(card).toContainText(said);
    // Kept as 9:40 PM in UTC, which is 3:40 PM in Chicago.
    await expect(card).toContainText("3:40");
    await expect(card.getByRole("button")).toHaveCount(buttons);
  });

test("the decision card of a game whose newest files didn't copy has no buttons, and says who has to fix them", async ({
  page,
}) => {
  await open(page, "CaseScreen files not copied");
  const card = page.locator(".tile", { hasText: "Your call" });
  await expect(card).toContainText("The newest files didn't copy. The maker has to fix them first.");
  await expect(card.getByRole("button")).toHaveCount(0);
});

for (const [name, why] of [
  ["season over", "This season is already over."],
  ["no game", "There's no version of this game to play"],
] as const)
  test(`an extra that can't go in can only be sent back, and says why: ${name}`, async ({ page }) => {
    await open(page, "ListingCase " + name);
    const card = page.locator(".tile", { hasText: "Your call" });
    await expect(card).toContainText(why);
    await expect(card.getByRole("button")).toHaveText(["Send it back"]);
    await expect(page.getByRole("button", { name: "Play it yourself" })).toHaveCount(name === "no game" ? 0 : 1);
  });

test("an extra whose game lost its last version meanwhile says why it can't go in, and can still be sent back", async ({
  page,
}) => {
  const says =
    "There's no version of this game to play, so it can't go in yet. Send it back, or wait for the game's files.";
  await page.route("**/api/staff/listings/*", route => route.fulfill({ status: 400, json: { says } }));
  await open(page, "ListingCase let in");
  const card = page.getByRole("dialog");
  await card.getByRole("button", { name: "Let it in" }).click();
  await expect(card.getByRole("alert")).toHaveText(says);
  await card.getByRole("button", { name: "Close", exact: true }).click();
  await expect(page.getByRole("alert")).toHaveCount(0);
  await page.getByRole("button", { name: "Send it back" }).click();
  await expect(page.getByRole("dialog").getByRole("textbox", { name: "Tell the maker more" })).toBeVisible();
});

test("a changed extra shows its new price beside the one in the store", async ({ page }) => {
  await open(page, "ListingCase change");
  const tile = (title: string) =>
    page.locator("[data-listing] .tile").filter({ has: page.getByRole("heading", { name: title, exact: true }) });
  await expect(tile("Waiting")).toContainText("$4.99");
  await expect(tile("In the store now")).toContainText("$2.99");
  await expect(page.locator(".tile", { hasText: "What changed" })).toContainText("Picture · Price");
  // Its new picture is blurred until a tap, as every picture that waits is. The one players see already isn't.
  const look = tile("Waiting").locator("[data-blur]");
  await expect(look).toHaveAttribute("data-blur", "on");
  await look.click();
  await expect(look).toHaveAttribute("data-blur", "off");
  await expect(tile("In the store now").locator("img")).toHaveCount(1);
  await expect(tile("In the store now").locator("[data-blur]")).toHaveCount(0);
});

for (const [name, version] of [
  ["extra", "This is the version players have now."],
  ["game not out", "The game isn't out yet."],
] as const)
  test(`the check says which version of the game is played: ${name}`, async ({ page }) => {
    await open(page, "ListingCase " + name);
    await expect(page.locator(".staff")).toContainText(version);
  });

test("a game that can't be opened says what the server said, or that it didn't work", async ({ page }) => {
  let answer: object | undefined = { says: "It changed since you looked. Look again." };
  await page.route("**/api/staff/listings/*", route =>
    route.fulfill(answer ? { status: 409, json: answer } : { status: 404 }),
  );
  await open(page, "ListingCase extra");
  const play = page.getByRole("button", { name: "Play it yourself" });
  await play.click();
  await expect(page.getByRole("alert")).toHaveText("It changed since you looked. Look again.");
  answer = undefined;
  await play.click();
  await expect(page.getByRole("alert")).toHaveText("That didn't work. Try again.");
});

test("an extra its maker changed meanwhile says so, and takes no other press", async ({ page }) => {
  const sent: unknown[] = [],
    says = "The maker changed this. Look at the new one.";
  await page.route("**/api/staff/listings/*", route => {
    sent.push(route.request().postDataJSON());
    return route.fulfill({ status: 409, json: { says } });
  });
  await open(page, "ListingCase send back");
  const card = page.getByRole("dialog"),
    send = card.getByRole("button", { name: "Send it back" });
  await send.click();
  await expect(card.getByRole("alert")).toHaveText("Pick a reason.");
  await card.getByRole("switch", { name: "Something else" }).click();
  await send.click();
  await expect(card.getByRole("alert")).toHaveText("Say what's wrong in your own words.");
  expect(sent).toEqual([]);
  await card.getByRole("textbox", { name: "Tell the maker more" }).fill("The clouds are missing.");
  await send.click();
  await expect(card).toHaveCount(0);
  await expect(page.getByRole("status")).toHaveText(says);
  await expect(page.getByRole("status")).toBeFocused();
  await expect(page.locator(".tile", { hasText: "Your call" }).getByRole("button")).toHaveText(["To check"]);
  expect(sent).toEqual([
    { version: 2, decision: "sent_back", reasons: ["something_else"], note: "The clouds are missing." },
  ]);
});

for (const name of ["PageCase ready", "PostCase review ready", "HelpCase ready"])
  test(`a reported thing leads to the account of whoever wrote it: ${name}`, async ({ page }) => {
    await open(page, name);
    await expect(page.getByRole("link", { name: "Open their account" })).toHaveAttribute(
      "href",
      /^\/staff\/accounts\/[a-z0-9]{24}$/,
    );
  });

test("a help message reported again meanwhile asks to be opened again, and takes no other press", async ({ page }) => {
  await page.route("**/api/staff/help/*", route => route.fulfill({ status: 409 }));
  await open(page, "HelpCase confirming");
  const card = page.getByRole("dialog");
  await card.getByRole("radio").first().click();
  await card.getByRole("button", { name: "Take it down" }).click();
  await expect(card).toHaveCount(0);
  await expect(page.getByRole("status")).toHaveText("Something changed. Open it again to see the latest.");
  await expect(page.getByRole("status")).toBeFocused();
  await expect(page.locator(".tile", { hasText: "Your call" }).getByRole("button")).toHaveCount(0);
});

for (const name of ["CaseScreen send back", "ListingCase send back", "PostCase take down", "HelpCase confirming"])
  test(`a long card scrolls under its title, with its button in view: ${name}`, async ({ page }) => {
    await open(page, name, { width: 844, height: 390 });
    const body = page.locator("dialog .body");
    await expect(body).toHaveCSS("overflow-y", "auto");
    expect(await body.evaluate(el => el.scrollHeight > el.clientHeight)).toBe(true);
    await expect(page.locator("dialog .actions .button")).toBeInViewport({ ratio: 1 });
  });

test("the room list fills its column on a computer", async ({ page }) => {
  await open(page, "StaffShell queue", { width: 1440, height: 900 });
  const list = (await page.locator("nav.rooms").boundingBox())!,
    beside = (await page.locator("main").boundingBox())!;
  expect(list.width).toBe(280);
  expect(beside.x).toBeGreaterThanOrEqual(280);
});

test("the gamepad's Back closes the open room list", async ({ page }) => {
  await plugInPad(page);
  await open(page, "RoomList, open", { width: 820, height: 1180 });
  const rooms = page.locator("nav.rooms");
  await expect(rooms).toHaveAttribute("data-state", "open");
  await pressPad(page, PAD.down);
  await pressPad(page, PAD.b);
  await expect(rooms).toHaveAttribute("data-state", "closed");
});

for (const [name, want] of [
  ["Switch, on", "on"],
  ["Switch, off", "off"],
  ["Switch, saving", "saving"],
  ["Switch, didn't save", "failed"],
] as const)
  test(`the switch's root says ${want}, and the whole row is the control: ${name}`, async ({ page }) => {
    await open(page, name);
    await expect(page.locator("#storybook-root .rk-switch")).toHaveAttribute("data-state", want);
    await expect(page.locator(".rk-switch > [role=switch]")).toContainText(/\S/);
  });

test("a glass card is one glass surface: its action row draws no panel of its own", async ({ page }) => {
  await open(page, "Card on glass", { width: 844, height: 390 });
  const row = await page.locator("dialog .actions").evaluate(el => {
    const look = getComputedStyle(el);
    return { image: look.backgroundImage, colour: look.backgroundColor, blur: look.backdropFilter };
  });
  expect(row).toEqual({ image: "none", colour: "rgba(0, 0, 0, 0)", blur: "none" });
});

test("the menu bar on a computer shows the short mark R, over a clip and on a solid page", async ({ page }) => {
  for (const name of ["MenuBar, over a clip", "MenuBar, feed lit"]) {
    await open(page, name);
    await expect(page.locator(".mark .wordmark"), name).toHaveText("R");
    // It leads to the front page, and stands as clear of the bar's edge as any button.
    const mark = page.getByRole("navigation").getByRole("link", { name: "Ruken", exact: true });
    await expect(mark, name).toHaveAttribute("href", "/?home");
    const [link, letter] = [await mark.boundingBox(), await page.locator(".mark .wordmark").boundingBox()];
    expect(link!.width, name).toBeGreaterThanOrEqual(44);
    expect(link!.height, name).toBeGreaterThanOrEqual(44);
    expect(letter!.x - link!.x, name).toBeGreaterThanOrEqual(12);
  }
});

for (const name of ["NoConnectionCard, still off", "Switch, didn't save"]) {
  test(name + " has readable error text on a raised panel", async ({ page }) => {
    await open(page, name);
    const ratio = await page.locator("#storybook-root .bad").evaluate(el => {
      const luminance = (color: string) =>
        (color.match(/\d+/g) ?? []).reduce((sum, part, i) => {
          const n = Number(part) / 255;
          return sum + ([0.2126, 0.7152, 0.0722][i] ?? 0) * (n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4);
        }, 0);
      const panel = el.closest(".card, .rk-switch") as HTMLElement;
      if (panel.matches(".rk-switch")) panel.style.background = "var(--felt-raised)";
      return (
        (luminance(getComputedStyle(el).color) + 0.05) / (luminance(getComputedStyle(panel).backgroundColor) + 0.05)
      );
    });
    expect(ratio).toBeGreaterThanOrEqual(4.5);
  });
}

test.describe("in California", () => {
  test.use({ timezoneId: "America/Los_Angeles" });
  test("Accounts/Settings tells when each session and computer was used by the device's own clock", async ({
    page,
  }) => {
    await open(page, "sdev", { width: 360, height: 640 });
    const stamp = "Dec 19, 2026, 7:30 AM";
    expect(await page.locator(".device .line").allTextContents()).toEqual([
      stamp + " · Unknown location",
      stamp + " · Texas",
      stamp + " · Texas",
    ]);
    await expect(page.getByText("Last used on " + stamp, { exact: true })).toBeVisible();
  });
});

test("Accounts/Settings starts an older yes to Shows what people like off, as the cookie card does, and keeps the other answer", async ({
  page,
}) => {
  await open(page, "scook older yes", LAYOUTS.phone.viewport);
  await expect(page.getByRole("switch", { name: words.cookies.breaks.title })).toBeChecked();
  await expect(page.getByRole("switch", { name: words.cookies.likes.title })).not.toBeChecked();
});

test("Accounts/Settings gives the link location only once and shows the command as plain text", async ({ page }) => {
  await open(page, "LinkComputerPage warning", { width: 360, height: 540 });
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("Lisbon, Portugal", { exact: false })).toHaveCount(1);
  await expect(dialog.getByRole("alert")).toContainText("You're in Texas, US.");
  await expect(dialog).not.toContainText("`");
  await expect(dialog).not.toContainText("what you earn");
  await open(page, "LinkComputerPage reads money, warning", { width: 360, height: 540 });
  await expect(dialog.getByText("It can see what you earn too.", { exact: true })).toBeVisible();
});

async function checkCardPress(page: Page, input: "mouse" | "touch") {
  // A phone, where the rows run past the buttons. On a computer the whole card fits.
  await open(page, "settings", LAYOUTS.phone.viewport);
  const rows = page.locator("dialog[open] button.row");
  const cookies = rows.filter({ hasText: "Cookies" });
  const next = rows.nth((await rows.allTextContents()).findIndex(text => text.includes("Cookies")) + 1);
  const actions = (await page.locator("dialog[open] .actions").boundingBox())!;
  // Leave just the top of the row exposed. Moving it on focus would put the release over another row.
  await cookies.evaluate((row, top) => {
    row.closest("dialog")!.scrollBy({ top: row.getBoundingClientRect().top - top + 20, behavior: "instant" });
    row.addEventListener("click", () => (row.dataset.clicked = "yes"), { once: true });
  }, actions.y);
  const box = (await cookies.boundingBox())!;
  expect(box.y).toBeLessThan(actions.y - 4);
  expect(box.y + box.height).toBeGreaterThan(actions.y);
  const x = box.x + box.width / 2;
  const y = actions.y - 4;
  if (input === "touch") {
    await page.touchscreen.tap(x, y);
  } else {
    await page.mouse.move(x, y);
    await page.mouse.down();
    expect((await cookies.boundingBox())!.y).toBe(box.y);
    await page.mouse.up();
  }
  await expect(cookies).toHaveAttribute("data-clicked", "yes");
  expect((await cookies.boundingBox())!.y).toBe(box.y);

  // WebKit does not focus a button on mouse press.
  await cookies.focus();
  await page.keyboard.press(tabKey(page));
  await expect(next).toBeFocused();
  const focused = (await next.boundingBox())!;
  expect(focused.y + focused.height).toBeLessThanOrEqual(actions.y);
}

test("Card keeps a pressed row still and scrolls the next keyboard focus above its actions", async ({ page }) => {
  await checkCardPress(page, "mouse");
});

test.describe("Card on a touch phone", () => {
  test.use({ hasTouch: true, isMobile: true });

  test("Card keeps a tapped row still and scrolls the next keyboard focus above its actions", async ({ page }) => {
    await checkCardPress(page, "touch");
  });
});
