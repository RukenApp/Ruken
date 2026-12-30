// Asking to be looked at again, and the second look, where the journeys can't go: answers that are lost, late or refused.
// The catalogue has no server, so they are made up here. tests/features/staff/look-again.pg.ts holds what the server does.
import { expect, test, type Locator, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { storyHasSettled, storyPath, type StoryEntry } from "./support/story.ts";

const { entries } = JSON.parse(readFileSync(join(process.cwd(), "storybook-static/index.json"), "utf8")) as {
  entries: Record<string, StoryEntry>;
};
async function open(page: Page, title: string, name: string) {
  const story = Object.values(entries).find(
    entry => entry.type === "story" && entry.title === title && entry.name === name,
  )!;
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto(storyPath(story.id));
  await storyHasSettled(page);
}

test("an ask whose answer was lost is sent again once, and keeps what was typed", async ({ page }) => {
  const sent: (string | null)[] = [];
  await page.route("**/api/appeals", route => {
    sent.push(route.request().postData());
    // The first one arrives and its answer doesn't, so the second finds it already asked.
    return sent.length === 1 ? route.abort() : route.fulfill({ status: 409 });
  });
  await open(page, "Cards/Shared cards", "LookAgain, open");
  const ask = page.getByRole("button", { name: "Ask us to look again" }),
    card = page.getByRole("dialog", { name: "Ask us to look again" });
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
  await expect(line).toHaveText("We'll look again. We'll tell you in your inbox.");
  await expect(line).toBeFocused();
  expect(sent).toEqual(Array(2).fill('{"kind":"page","as":"me","words":"I drew it myself."}'));
});

test("an ask that was answered while the page was open says what the answer was", async ({ page }) => {
  await page.route("**/api/appeals", route => route.fulfill({ status: 409, json: { state: "kept" } }));
  await open(page, "Cards/Shared cards", "LookAgain, open");
  await page.getByRole("button", { name: "Ask us to look again" }).click();
  const card = page.getByRole("dialog");
  await card.getByRole("textbox").fill("I drew it myself.");
  await card.getByRole("button", { name: "Send" }).click();
  await expect(card).toHaveCount(0);
  await expect(page.getByRole("status")).toHaveText("We looked again. Our call stands.");
});

test("an ask says when it is one too many, and when there is nothing left to ask about", async ({ page }) => {
  for (const [status, said] of [
    [429, "You've asked us to look again too many times today. Try again tomorrow."],
    [404, "This changed while you were writing. Open this page again to see how it is now."],
  ] as const) {
    await page.route("**/api/appeals", route => route.fulfill({ status }));
    await open(page, "Cards/Shared cards", "LookAgain, open");
    await page.setViewportSize({ width: 844, height: 390 });
    await page.getByRole("button", { name: "Ask us to look again" }).click();
    const card = page.getByRole("dialog");
    await card.getByRole("textbox").fill("I drew it myself.");
    await card.getByRole("button", { name: "Send" }).click();
    // In sight without scrolling, and there is no second press that could help, whatever the words.
    await expect(card.getByRole("alert")).toHaveText(said);
    await expect(card.getByRole("alert")).toBeInViewport({ ratio: 1 });
    await expect(card.getByRole("button", { name: "Send" })).toBeDisabled();
    await expect(card.getByRole("textbox")).toHaveValue("I drew it myself.");
    await expect(card).toBeFocused();
    await card.getByRole("textbox").fill("I drew every line of it.");
    await expect(card.getByRole("button", { name: "Send" })).toBeDisabled();
    await page.unroute("**/api/appeals");
  }
});

test("a refusal that says why is shown in its own words, beside the button", async ({ page }) => {
  await open(page, "Cards/Shared cards", "LookAgain, asked before");
  await page.setViewportSize({ width: 844, height: 390 });
  const card = page.getByRole("dialog"),
    alert = card.getByRole("alert");
  const said = "You can ask us to look again once each time we send a game back or take it down.";
  await expect(alert).toHaveText(said);
  await expect(alert).toBeInViewport({ ratio: 1 });
  await expect(card.getByRole("button", { name: "Send" })).toBeDisabled();
});

test("a refusal about the words can be sent again with other words", async ({ page }) => {
  await open(page, "Cards/Shared cards", "LookAgain, too long");
  const card = page.getByRole("dialog"),
    send = card.getByRole("button", { name: "Send" });
  await card.getByRole("textbox").fill("It has no ads at all.");
  await send.click();
  await expect(card.getByRole("alert")).toBeVisible();
  await expect(send).toBeEnabled();
  await expect(card.getByRole("button", { name: "Try again" })).toHaveCount(0);
});

// A refused picture and a refused link are in tests/journeys/people/checks.pw.ts.
for (const [title, name, under] of [
  ["Profiles/MakerPage", "own page taken down by Ruken", page => page.getByRole("heading", { level: 1 })],
  ["Profiles/PageEditor", "taken down by Ruken", page => page.locator("[data-page-down] ~ *").first()],
  ["Games/Reviews", "taken-down form", page => page.getByRole("button", { name: "Delete my review" })],
  ["Games/Reviews", "taken-down review", page => page.locator("[data-review-list] ~ *").first()],
  ["Games/Reviews", "taken-down answer", page => page.locator("[data-review-list] ~ *").first()],
  ["Games/Talks", "TalkThread taken down", page => page.getByRole("button", { name: "Delete" })],
  ["Games/Talks", "TalkThread own reply taken down", page => page.getByText("That worked!")],
] as [string, string, (page: Page) => Locator][]) {
  test(`what is under Ask us to look again stays where it is when the button comes: ${title}, ${name}`, async ({
    page,
  }) => {
    let answer = () => {};
    const waits = new Promise<void>(resolve => {
        answer = resolve;
      }),
      button = page.getByRole("button", { name: "Ask us to look again" });
    await page.route("**/api/appeals?*", async route => {
      await waits;
      await route.fulfill({ json: { state: "open" } });
    });
    await open(page, title, name);
    const before = await under(page).boundingBox();
    expect(before).not.toBeNull();
    await expect(button).toHaveCount(0);
    answer();
    await expect(button).toBeVisible();
    expect(await under(page).boundingBox()).toEqual(before);
  });
}

test("a second look leaves the list once it is answered, and the focus is on what happened", async ({ page }) => {
  const sent: string[] = [];
  let status = 0;
  await page.route("**/api/staff/appeals/*", route => {
    sent.push(route.request().method() + " " + route.request().postData());
    return status ? route.fulfill({ status, json: {} }) : route.abort();
  });
  await open(page, "Staff", "Appeals ready");
  const asks = page.locator("[data-look]"),
    card = page.getByRole("dialog"),
    said = page.getByRole("status");
  await expect(asks).toHaveCount(6);
  // The one Ava decided first has nothing to press.
  await expect(asks.last()).toContainText("You made the first call, so someone else has to look.");
  await expect(asks.last().locator("[data-go]")).toHaveCount(0);

  await asks.first().getByRole("button", { name: "Lift the suspension" }).click();
  await expect(card).toContainText("Their account opens again. The strike goes too.");
  const change = card.getByRole("button", { name: "Lift the suspension" });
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
  await asks.first().getByRole("button", { name: "Keep it down" }).click();
  await card.getByRole("textbox").fill("Same logo.");
  await card.getByRole("button", { name: "Keep it down" }).click();
  await expect(asks).toHaveCount(4);
  await expect(said).toHaveText("Someone changed this while you had it open. Open it again to see the latest.");
  await expect(said).toBeFocused();
  expect(sent).toEqual([
    ...Array(2).fill('PUT {"do":"change","why":"It was a joke."}'),
    'PUT {"do":"keep","why":"Same logo."}',
  ]);
});

test("a closed account is named as one, and nobody else is promised where it is just you", async ({ page }) => {
  await open(page, "Staff", "Appeals alone");
  const one = page.locator("[data-look]"),
    line = page.getByText("Someone else looks the second time, unless it's just you.");
  await expect(one).toContainText("A closed account · Marsh Co.");
  await expect(line).toBeVisible();
  await expect(one).toContainText("You made the first call. It's just you, so look again with fresh eyes.");
  await one.getByRole("button", { name: "Open the account again" }).click();
  await expect(page.getByRole("dialog")).toContainText("Their account opens again, and so does their phone number.");
  await expect(page.getByRole("dialog")).not.toContainText("The strike goes too.");
  await open(page, "Staff", "Appeals ready");
  await expect(line).toBeVisible();
  await expect(page.locator("[data-look]").first()).toContainText("A suspension · Dana Marsh");
});

test("closing the card of a second look gives the focus back to the button that opened it", async ({ page }) => {
  await open(page, "Staff", "Appeals ready");
  const keep = page.locator("[data-look]").nth(1).getByRole("button", { name: "Keep it down" });
  await keep.click();
  await page.getByRole("dialog").getByRole("button", { name: "Close", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(keep).toBeFocused();
});

test("closing the card gives the focus back to the button that asked, though the page shut that button away", async ({
  page,
}) => {
  await open(page, "Cards/Shared cards", "LookAgain, open");
  const ask = page.getByRole("button", { name: "Ask us to look again" });
  await ask.click();
  await page.getByRole("dialog").getByRole("button", { name: "Close", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(ask).toBeFocused();
});

test("a private message that staff took down can be asked about by whoever wrote it, and one still being checked can't", async ({
  page,
}) => {
  const asked: string[] = [],
    ask = page.getByRole("button", { name: "Ask us to look again" });
  await page.route("**/api/appeals?*", route => {
    asked.push(new URL(route.request().url()).search);
    return route.fulfill({ json: { state: "open" } });
  });
  await open(page, "GetHelp", "HelpThread own message taken down");
  await expect(ask).toHaveCount(1);
  expect(asked).toEqual(["?kind=message&id=3"]);
  // Their own message and the maker's answer both wait here, and nobody has decided on either.
  await open(page, "GetHelp", "HelpThread checking");
  await expect(page.getByText("We're checking this message.")).toHaveCount(2);
  await expect(page.locator("main")).not.toContainText("was taken down");
  // The player's message was taken down, so the maker who reads it has nothing to ask.
  await open(page, "GetHelp", "HelpAnswer taken down");
  await expect(page.getByText("This message was taken down.")).toBeVisible();
  await open(page, "GetHelp", "HelpAnswer checking");
  await expect(page.getByText("We're checking this message.")).toBeVisible();
  await expect(ask).toHaveCount(0);
  expect(asked).toHaveLength(1);
});

test("the help chat says who sees it, and what our AI checks messages for only while it does, to whoever asks and to the maker", async ({
  page,
}) => {
  const line = page.getByText("Our AI checks"),
    seen = "Ruken staff see it if one of you reports it.",
    hides = " It can hide one like that, and then Ruken staff see that one.";
  for (const [without, checks, who] of [
    ["HelpCard topic", "HelpCard our AI checks", "Their team sees it."],
    ["HelpThread sent", "HelpThread our AI checks", "You and Pixel Fern's team see this."],
    ["HelpAnswer ready", "HelpAnswer our AI checks", "Ava and your team see this."],
  ] as const) {
    await open(page, "GetHelp", without);
    await expect(
      page.getByRole("button", { name: /Pick what it's about|Add more|Send to Ava/ }),
      without,
    ).toBeVisible();
    await expect(page.getByText(`${who} ${seen}`), without).toBeVisible();
    await expect(line, without).toHaveCount(0);
    await open(page, "GetHelp", checks);
    await expect(line, checks).toHaveText("Our AI checks messages for scams and harm to a child." + hides);
    // While a scam can't be hidden, nothing says that our AI looks for one.
    await open(page, "GetHelp", checks + " for harm");
    await expect(line, checks).toHaveText("Our AI checks messages for harm to a child." + hides);
  }
});

test("each answer says what it does to that one, and the way to look at it is above", async ({ page }) => {
  await open(page, "Staff", "Appeals ready");
  const asks = page.locator("[data-look]"),
    said = (one: number) => asks.nth(one).locator("[data-go]").allTextContents();
  expect(await Promise.all([0, 1, 2, 3, 4, 5].map(said))).toEqual([
    ["Lift the suspension", "Keep the suspension"],
    ["Put the page back up", "Keep it down"],
    ["Let them pick it again", "Keep it out"],
    ["Let the link show", "Keep it out"],
    ["Put the game back up", "Keep it down"],
    [],
  ]);
  const link = (await asks.nth(1).getByRole("link").first().boundingBox())!,
    go = (await asks.nth(1).locator("[data-go=change]").boundingBox())!;
  expect(link.y + link.height).toBeLessThanOrEqual(go.y);
  await open(page, "Staff", "Appeals about the rest");
  expect(await Promise.all([0, 1, 2, 3, 4].map(said))).toEqual([
    ["Take the strike away", "Keep the strike"],
    ["Put it back up", "Keep it down"],
    ["Let them put it back up", "Keep it down"],
    ["Let them put it back up", "Keep it down"],
    ["Put it back up", "Keep it down"],
  ]);
  // A name shows the words it had, and why it came down.
  await expect(asks.nth(4)).toContainText("Free Coins Here");
  await expect(asks.nth(4)).toContainText("A name · Player 4821");
  // The card's own button says the same.
  await asks.nth(2).locator("[data-go=change]").click();
  await expect(page.getByRole("dialog")).toContainText(
    "It was already off Ruken when we took it down, so it stays off until they put it back.",
  );
  await expect(page.getByRole("dialog").getByRole("button", { name: "Let them put it back up" })).toBeVisible();
});
