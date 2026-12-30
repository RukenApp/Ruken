// Set up's presses, where the catalogue test cannot see. The catalogue has no server, so its answers are made up here.
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { storyHasSettled, storyPath, tabKey, type StoryEntry } from "./support/story.ts";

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
const NAMES = ["sign_ups", "buying", "payouts", "new_games", "ai_game_check", "ai_send_back", "ai_auto_hide"];
const off = { at: "2026-12-17T16:10:00Z", by: "Theo", why: "Too much at once" },
  own = {
    id: "ask",
    kind: "sign_ups",
    about: { id: "", name: null },
    by: "Theo",
    mine: true,
    why: "It is quiet again.",
    at: off.at,
    seat: "own",
  };
const services = {
  site: "working",
  database: "working",
  decisions: "resting",
  writer: "resting",
  pictures: "unchecked",
  links: "rules",
  looks: "unchecked",
};
/** The switches for new posts, for the owner, with nothing left to wait for but the first of them. */
const looks = (on: string[] = []) => ({
  owner: true,
  first: { days: 12, agreed: 20, of: 24, ready: false },
  rows: ["ai_looks", "ai_look_messages", "ai_look_hide", "ai_look_care"].map(name => ({
    name,
    on: on.includes(name),
    last: null,
    waits: name === "ai_looks" || on.includes("ai_looks") ? [] : ["first"],
  })),
});
const room = (stopped: string[], ask: object | null = null, on: string[] = []) => ({
  looks: looks(on),
  up: { checkedAt: Date.parse("2026-12-17T18:00Z"), services },
  asks: ask ? [ask] : [],
  sells: true,
  solo: false,
  switches: NAMES.map(name => ({ name, off: stopped.includes(name) ? off : null })),
});

/** Answers each press in turn, and keeps what was sent. */
async function answers(page: Page, ...all: { status?: number; json: object }[]) {
  const sent: unknown[] = [];
  await page.route(/\/api\/staff\/(?:ai\/)?switches\/[^/]+$/, async route => {
    const answer = all[sent.length]!;
    sent.push([new URL(route.request().url()).pathname.split("/").at(-1), route.request().postDataJSON()]);
    await route.fulfill(answer);
  });
  return sent;
}

test("turning something off takes a reason, says what people see, and moves only when it is done", async ({ page }) => {
  const sent = await answers(page, { status: 500, json: {} }, { json: room(["new_games"]) });
  await open(page, "SetUp up now");
  const row = page.locator('[data-switch="new_games"]'),
    press = row.getByRole("switch"),
    card = page.getByRole("dialog");
  await press.click();
  await expect(card).toContainText('Makers see: "Sending games is closed for a bit."');
  await expect(press).toHaveAttribute("aria-checked", "true");
  const go = card.getByRole("button", { name: "Turn it off" });
  await expect(go).toBeDisabled();
  await card.getByRole("radio", { name: "Something else" }).click();
  await go.click();
  await expect(card.getByText("Say why first.")).toBeVisible();
  expect(sent).toEqual([]);
  await card.getByRole("textbox").fill("A bad file.");
  await go.click();
  await expect(card.getByRole("alert")).toBeVisible();
  await expect(card.getByRole("textbox")).toHaveValue("A bad file.");
  await go.click();
  await expect(card).toHaveCount(0);
  await expect(press).toHaveAttribute("aria-checked", "false");
  await expect(press).toBeFocused();
  await expect(page.locator(".toast")).toContainText("Off: New games. It's in the record.");
  expect(sent).toEqual(Array(2).fill(["new_games", { off: true, reason: "other", why: "A bad file." }]));
});

test("the live streams switch explains who sees the change and comes back with one confirmation", async ({ page }) => {
  const streams = (stopped: boolean) => ({
    ...room([]),
    switches: [...room([]).switches, { name: "live_streams", off: stopped ? off : null }],
  });
  const sent = await answers(page, { json: streams(true) }, { json: streams(false) });
  await open(page, "SetUp live streams");
  const press = page.locator('[data-switch="live_streams"]').getByRole("switch"),
    card = page.getByRole("dialog");
  await press.click();
  await expect(card).toContainText("Your streams don't show on Ruken right now.");
  await card.getByRole("radio", { name: "Something is broken" }).click();
  await card.getByRole("button", { name: "Turn it off" }).click();
  await expect(press).toHaveAttribute("aria-checked", "false");
  await press.click();
  await expect(card).toContainText("Turn live streams back on?");
  await card.getByRole("button", { name: "Turn it on" }).click();
  await expect(press).toHaveAttribute("aria-checked", "true");
  expect(sent).toEqual([
    ["live_streams", { off: true, reason: "broken" }],
    ["live_streams", { off: false }],
  ]);
});

test("a press that somebody else made first shows how it is now", async ({ page }) => {
  await answers(page, {
    status: 409,
    json: { says: "Someone changed this while you had it open.", now: room(["ai_auto_hide"]) },
  });
  await open(page, "SetUp some off");
  await page.locator('[data-switch="sign_ups"]').getByRole("switch").click();
  const card = page.getByRole("dialog");
  await card.getByRole("textbox").fill("It is quiet again.");
  await card.getByRole("button", { name: "Ask to turn it back on" }).click();
  await expect(card).toHaveCount(0);
  await expect(page.locator(".toast")).toContainText("Someone changed this while you had it open.");
  await expect(page.locator('[data-switch="sign_ups"]')).toHaveAttribute("data-state", "on");
  await expect(page.locator('[data-switch="ai_auto_hide"]')).toHaveAttribute("data-state", "off");
});

test("new sign-ups are asked for, and stay off until someone else says yes", async ({ page }) => {
  const sent = await answers(page, { json: room(["sign_ups"], own) });
  await open(page, "SetUp some off");
  const row = page.locator('[data-switch="sign_ups"]'),
    card = page.getByRole("dialog");
  await row.getByRole("switch").click();
  await expect(card).toContainText("Turning it back on needs a second yes.");
  await card.getByRole("button", { name: "Ask to turn it back on" }).click();
  await expect(card.getByText("Say why first.")).toBeVisible();
  await card.getByRole("textbox").fill("It is quiet again.");
  await card.getByRole("button", { name: "Ask to turn it back on" }).click();
  await expect(card).toHaveCount(0);
  await expect(row).toHaveAttribute("data-state", "on-asked");
  await expect(row.getByRole("switch")).toHaveAttribute("aria-checked", "false");
  await expect(page.getByRole("button", { name: "Take it back" })).toBeFocused();
  // The switch leads to the ask, and doesn't ask twice.
  await row.getByRole("switch").click();
  await expect(card).toHaveCount(0);
  expect(sent).toEqual([["sign_ups", { off: false, why: "It is quiet again." }]]);
});

test("an ask that waits comes before the switches", async ({ page }) => {
  await open(page, "SetUp asked");
  expect(
    await page.evaluate(() => {
      const ask = document.querySelector("[data-ask]")!,
        first = document.querySelector("[data-switch]")!;
      return !!(ask.compareDocumentPosition(first) & Node.DOCUMENT_POSITION_FOLLOWING);
    }),
  ).toBe(true);
});

test("a second yes turns new sign-ups on, and gives the switch the focus", async ({ page }) => {
  await page.route("**/api/staff/asks/*", route => route.fulfill({ json: { standing: null } }));
  await open(page, "SetUp second yes");
  await page.getByRole("button", { name: "Yes, turn it on" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Yes, turn it on" }).click();
  const row = page.locator('[data-switch="sign_ups"]');
  await expect(row).toHaveAttribute("data-state", "on");
  await expect(row.getByRole("switch")).toBeFocused();
  await expect(page.locator("[data-ask]")).toHaveCount(0);
  await expect(page.locator(".toast")).toContainText("On again: New sign-ups. It's in the record.");
});

test("buying comes back by its own second yes, and leaves another ask as it is", async ({ page }) => {
  const answered: string[] = [];
  await page.route("**/api/staff/asks/*", route => {
    answered.push(new URL(route.request().url()).pathname.split("/").at(-1)!);
    return route.fulfill({ json: { standing: null } });
  });
  await open(page, "SetUp two asks");
  const row = page.locator('[data-switch="buying"]'),
    ask = page.locator(`[data-ask="${"b".repeat(24)}"]`),
    card = page.getByRole("dialog");
  // The switch leads to its own ask, not to the first one.
  await row.getByRole("switch").click();
  await expect(ask.getByRole("button", { name: "Yes, turn it on" })).toBeFocused();
  await expect(card).toHaveCount(0);
  await page.keyboard.press("Enter");
  await expect(card).toContainText("Theo asks: turn buying back on?");
  await card.getByRole("button", { name: "Yes, turn it on" }).click();
  await expect(row).toHaveAttribute("data-state", "on");
  await expect(row.getByRole("switch")).toBeFocused();
  await expect(page.locator(".toast")).toContainText("On again: Buying. It's in the record.");
  await expect(page.locator('[data-switch="sign_ups"]')).toHaveAttribute("data-state", "on-asked");
  await expect(page.locator("[data-ask]")).toHaveCount(1);
  expect(answered).toEqual(["b".repeat(24)]);
});

test("turning buying off says what players see, and nothing of a store while nothing is sold", async ({ page }) => {
  await open(page, "SetUp turning off buying");
  const card = page.getByRole("dialog"),
    says = 'Players see: "Buying is off for a bit."';
  await expect(card).toContainText(says);
  await expect(card).toContainText("Turning it back on needs a second yes.");
  await open(page, "SetUp nothing sold yet");
  const row = page.locator('[data-switch="buying"]');
  await expect(row).toContainText("Nobody can buy extras yet, so this does nothing for now.");
  await row.getByRole("switch").click();
  await expect(card).toContainText("Turn buying off?");
  await expect(card).not.toContainText(says);
});

test("a switch for new posts that waits can't be pressed, and says what for", async ({ page }) => {
  await open(page, "SetUp new posts wait");
  const row = page.locator('[data-look="ai_looks"]');
  await expect(row).toHaveAttribute("data-state", "waits");
  await expect(row).toContainText(
    "Not yet. There's no key for the AI that checks posts. Our AI has no monthly limit. Set one in Our AI. The Privacy page doesn't tell people yet.",
  );
  await expect(page.locator("[data-look]").getByRole("switch")).toHaveCount(0);
  // Nor by anyone but the owner, whatever it waits for.
  await open(page, "SetUp up now");
  await expect(page.getByText("Only the owner can turn these on or off.")).toBeVisible();
  await expect(page.locator("[data-look]").getByRole("switch")).toHaveCount(0);
});

test("what a switch for new posts does, what it waits for and since when it is off are three lines, the last one red", async ({
  page,
}) => {
  await open(page, "SetUp new posts turned off");
  const row = (name: string) => page.locator(`[data-look="${name}"]`),
    since = /^Off since December 17, 2026, .* · by Theo: "Too much at once"$/;
  const reads =
    "Our AI looks at each review, answer, talk, reply, name, line, page address, link and picture, and lists what it isn't sure about in Held";
  await expect(row("ai_looks").getByText(reads, { exact: true })).toBeVisible();
  await expect(
    row("ai_look_messages").getByText('Not yet. "Check new posts" goes on first.', { exact: true }),
  ).toBeVisible();
  for (const name of ["ai_looks", "ai_look_messages"]) {
    await expect(row(name).getByText(since)).toBeVisible();
    await expect(row(name).getByText(since)).toHaveCSS("color", "rgb(255, 170, 155)");
  }
  // One that is on says nothing of when it was off.
  await open(page, "SetUp new posts on");
  await expect(row("ai_looks")).not.toContainText("Off since");
});

test("the card that turns a check on says once that it goes in the record", async ({ page }) => {
  for (const story of ["SetUp turning new posts on", "SetUp hiding ready", "SetUp hiding sooner with no why"]) {
    await open(page, story);
    const said = await page.getByRole("dialog").innerText();
    expect(said, story).toContain("This one needs only your yes.");
    expect(said.split("This goes in the record.").length - 1, story).toBe(1);
  }
});

test("while our own data doesn't answer, nothing says that a report or a new picture gets through", async ({
  page,
}) => {
  await open(page, "SetUp database down");
  const up = page.locator("[data-up] > div");
  await expect(up.first()).toContainText("Our data");
  for (const name of ["Checks of new posts", "Picture checks"])
    await expect(up.filter({ hasText: name }).locator(".line")).toHaveText("Not switched on");
  await expect(page.locator("[data-up]")).not.toContainText("People can still report posts");
});

test("a Lead reads the switches for new posts as they are, and has none to press", async ({ page }) => {
  await open(page, "SetUp new posts on, lead");
  await expect(page.locator('[data-look="ai_looks"]')).toHaveAttribute("data-state", "on");
  await expect(page.locator("[data-look]")).toHaveCount(4);
  await expect(page.getByText("Only the owner can turn these on or off.")).toBeVisible();
  await expect(page.locator("[data-look]").getByRole("switch")).toHaveCount(0);
});

for (const [name, says] of [
  ["SetUp up now", "Not switched on. People can still report posts"],
  ["SetUp new posts on", "Working"],
  ["SetUp new posts by the free checker", "Only our free checker for now"],
  ["SetUp nothing checks new posts", "Not working. People can still report posts"],
] as const)
  test(`Is everything working? says who checks new posts: ${name}`, async ({ page }) => {
    await open(page, name);
    await expect(page.locator("[data-up] > div", { hasText: "Checks of new posts" })).toContainText(says);
  });

test("the owner turns the checks of new posts on, then hiding sooner than planned by saying why", async ({ page }) => {
  const sent = await answers(
    page,
    { json: room([], null, ["ai_looks"]) },
    { status: 500, json: {} },
    { json: room([], null, ["ai_looks", "ai_look_hide"]) },
  );
  await open(page, "SetUp new posts can go on");
  const row = (name: string) => page.locator(`[data-look="${name}"]`),
    card = page.getByRole("dialog"),
    go = card.getByRole("button", { name: "Turn it on" });
  await row("ai_looks").getByRole("switch").click();
  await expect(card).toContainText("It hides one only when it could harm a child, and that goes to you first.");
  await go.click();
  await expect(card).toHaveCount(0);
  await expect(row("ai_looks")).toHaveAttribute("data-state", "on");
  await expect(row("ai_looks").getByRole("switch")).toBeFocused();
  await expect(page.locator(".toast")).toContainText("On: Check new posts. It's in the record.");
  await expect(row("ai_look_hide")).toContainText("Days so far: 12. Staff agreed with 20 of 24 it would have hidden.");
  await row("ai_look_hide").getByRole("switch").click();
  await expect(page.getByRole("dialog", { name: "Let our AI hide clearly bad posts?" })).toBeVisible();
  await go.click();
  await expect(card.getByText("Say why first.")).toBeVisible();
  expect(sent).toHaveLength(1);
  await card.getByRole("textbox").fill("I read every card.");
  await go.click();
  await expect(card.getByRole("alert")).toBeVisible();
  await expect(card.getByRole("textbox")).toHaveValue("I read every card.");
  await go.click();
  await expect(card).toHaveCount(0);
  await expect(row("ai_look_hide")).toHaveAttribute("data-state", "on");
  expect(sent).toEqual([
    ["ai_looks", { off: false }],
    ...Array(2).fill(["ai_look_hide", { off: false, why: "I read every card." }]),
  ]);
});

test("Set up says that hiding stopped itself, and why", async ({ page }) => {
  await open(page, "SetUp hiding stopped itself");
  await expect(page.locator('[data-look="ai_look_hide"] [data-off]')).toContainText(
    'by itself: "Staff put back more than 1 in 10 of what our AI hid"',
  );
  await expect(page.locator('[data-look="ai_looks"] [data-off]')).toHaveCount(0);
});

test("closing the card of a switch for new posts changes nothing, and gives it the focus back", async ({ page }) => {
  const sent = await answers(page);
  await open(page, "SetUp new posts on");
  const press = page.locator('[data-look="ai_looks"]').getByRole("switch"),
    card = page.getByRole("dialog");
  await press.click();
  await expect(card).toContainText("The other three go off too.");
  await expect(card.getByRole("button", { name: "Turn it off" })).toBeDisabled();
  await card.getByRole("button", { name: "Close" }).click();
  await expect(card).toHaveCount(0);
  await expect(press).toBeFocused();
  await expect(press).toHaveAttribute("aria-checked", "true");
  expect(sent).toEqual([]);
});

for (const [width, height] of [
  [360, 640],
  [820, 1180],
  [844, 390],
  [1440, 900],
] as const)
  test(`every control in Set up can be reached with keys and is seen at ${width}x${height}`, async ({ page }) => {
    await open(page, "SetUp second yes", width, height);
    const seen = new Set<string>(),
      covered: string[] = [];
    for (let i = 0; i < 30; i++) {
      await page.keyboard.press(tabKey(page));
      const at = await page.evaluate(() => {
        const on = document.activeElement!;
        if (!on.closest("main")) return null;
        const box = on.getBoundingClientRect(),
          top = document.querySelector("[data-staff-room] header")!.getBoundingClientRect();
        return {
          name: on.textContent!.trim(),
          low: box.height < 44,
          hidden: box.top < top.bottom - 1 || box.bottom > innerHeight + 1,
        };
      });
      if (!at) continue;
      seen.add(at.name);
      if (at.hidden || at.low) covered.push(at.name);
    }
    expect([seen.size, covered]).toEqual([11, []]);
    await page.locator('[data-switch="ai_send_back"]').getByRole("switch").focus();
    await page.keyboard.press("Space");
    await expect(page.getByRole("dialog")).toContainText("Turn AI send-backs off?");
  });
