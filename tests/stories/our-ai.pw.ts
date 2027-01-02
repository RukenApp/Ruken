// Our AI, where the catalogue test cannot see: what has the focus stays in sight, and what a press leaves behind when it
// works, when somebody else was first and when no answer comes. The catalogue has no server, so its answers are made up here.
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { storyHasSettled, storyPath, tabKey, type StoryEntry } from "./support/story.ts";

const { entries } = JSON.parse(readFileSync(join(process.cwd(), "storybook-static/index.json"), "utf8")) as {
  entries: Record<string, StoryEntry>;
};
const B = "b".repeat(24);

async function open(page: Page, name: string, width = 360, height = 640) {
  const story = Object.values(entries).find(
    entry => entry.type === "story" && entry.title === "Staff" && entry.name === name,
  )!;
  await page.setViewportSize({ width, height });
  await page.goto(storyPath(story.id));
  await storyHasSettled(page);
}
const spot = (page: Page) => page.locator(`[data-spot="${B}"]`);
const press = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
/** The room with the review answered, with a limit, or with what stopped itself. */
const room = ({
  agreed = null,
  limit = 40_000,
  stopped = [],
  state = "fine",
}: { agreed?: boolean | null; limit?: number; stopped?: string[]; state?: string } = {}) => ({
  spots: [
    {
      id: B,
      at: "2026-12-16T18:00:00Z",
      agreed,
      own: null,
      would: "does",
      said: { state: "sure", verdict: "no", saw: "scam" },
      thing: { kind: "review", name: "Frog Inn", words: "Free coins", changed: false, href: null },
    },
  ],
  rest: {
    owner: true,
    asks: [],
    now: 0,
    limit,
    spent: 12_050,
    held: 0,
    state,
    stopped,
    looks: {
      on: true,
      shut: null,
      out: false,
      paid: 128,
      free: 6,
      missed: 2,
      agreed: 47,
      of: 50,
      hides: "off",
      hid: 0,
      back: 0,
    },
    checked: 60,
    disagreed: 1,
    answers: { decisions: "practice", writer: "resting" },
    pages: { answers: "working", cents: 0 },
    pictures: false,
  },
});
const hidden = (page: Page) =>
  page.evaluate(() => {
    const at = document.activeElement!;
    if (!at.closest("main")) return null;
    const box = at.getBoundingClientRect(),
      top = document.querySelector("header")!.getBoundingClientRect();
    const foot = document.querySelector(".toast")?.getBoundingClientRect().top ?? innerHeight;
    return {
      name: at.textContent!.trim(),
      under: Math.max(0, Math.round(box.bottom - foot), Math.round(top.bottom - box.top)),
    };
  });

for (const name of ["OurAi owner", "OurAi limit saved"])
  for (const [width, height] of [
    [360, 640],
    [844, 320],
    [667, 330],
  ] as const)
    test(`no control that takes the focus on ${name} is covered at ${width}x${height}`, async ({ page }) => {
      await open(page, name, width, height);
      for (const key of [tabKey(page), tabKey(page).replace("Tab", "Shift+Tab")]) {
        const seen = [];
        for (let i = 0; i < 24; i++) {
          await page.keyboard.press(key);
          const at = await hidden(page);
          if (at) seen.push(at);
        }
        expect(seen.length).toBeGreaterThan(6);
        expect(
          seen.filter(({ under }) => under),
          key,
        ).toEqual([]);
      }
    });

test("an answer takes the focus from the buttons it replaces", async ({ page }) => {
  await page.route("**/api/staff/ai/spot/*", route => route.fulfill({ json: room({ agreed: true }) }));
  await open(page, "OurAi owner");
  await spot(page).getByRole("button", { name: "Agree", exact: true }).click();
  await expect(spot(page)).toHaveAttribute("data-state", "agreed");
  await expect(spot(page).getByRole("status")).toBeFocused();
  await expect(spot(page).getByRole("button")).toHaveCount(0);
});

test("a no asks what the person would have said first", async ({ page }) => {
  const sent: unknown[] = [];
  await page.route("**/api/staff/ai/spot/*", async route => {
    sent.push(route.request().postDataJSON());
    await route.fulfill({ json: room({ agreed: false }) });
  });
  await open(page, "OurAi owner");
  await spot(page).getByRole("button", { name: "Disagree" }).click();
  const card = page.getByRole("dialog"),
    save = card.getByRole("button", { name: "Save" });
  await save.click();
  await expect(card.getByRole("alert")).toHaveText("Say why first.");
  expect(sent).toEqual([]);
  await card.getByRole("textbox").fill(" It was a joke. ");
  await save.click();
  await expect(card).toHaveCount(0);
  await expect(spot(page).getByRole("status")).toHaveText("Disagreed");
  await expect(spot(page).getByRole("status")).toBeFocused();
  expect(sent).toEqual([{ agreed: false, why: "It was a joke." }]);
});

test("a press whose answer is lost says so, and a second one that finds it kept is done", async ({ page }) => {
  let tries = 0;
  await page.route("**/api/staff/ai/spot/*", route =>
    tries++
      ? route.fulfill({ status: 409, json: { says: "Someone changed this.", now: room({ agreed: true }) } })
      : route.abort(),
  );
  await open(page, "OurAi owner");
  const agree = spot(page).getByRole("button", { name: "Agree", exact: true });
  await agree.click();
  await expect(spot(page).getByRole("alert")).toHaveText("We couldn’t confirm your decision. Try again.");
  await expect(agree).toBeFocused();
  await agree.click();
  await expect(spot(page)).toHaveAttribute("data-state", "agreed");
  await expect(spot(page).getByRole("alert")).toHaveCount(0);
});

test("somebody who was first is shown, with their answer", async ({ page }) => {
  await page.route("**/api/staff/ai/spot/*", route =>
    route.fulfill({ status: 409, json: { says: "Someone changed this.", now: room({ agreed: false }) } }),
  );
  await open(page, "OurAi owner");
  await spot(page).getByRole("button", { name: "Agree", exact: true }).click();
  await expect(spot(page)).toHaveAttribute("data-state", "disagreed");
  await expect(spot(page).getByRole("alert")).toHaveText("Someone changed this.");
});

test("the owner changes the limit, and an amount nobody can read is asked for again", async ({ page }) => {
  const sent: unknown[] = [];
  await page.route("**/api/staff/ai/limit", async route => {
    sent.push(route.request().postDataJSON());
    await route.fulfill({ json: room({ limit: 50_050 }) });
  });
  await open(page, "OurAi owner");
  await press(page, "Change the limit").click();
  const card = page.getByRole("dialog"),
    box = card.getByRole("textbox", { name: "Monthly limit" }),
    save = card.getByRole("button", { name: "Save the limit" });
  await expect(box).toHaveValue("400");
  for (const typed of ["", "a lot", "-5", "1.234", "10,00", "1000001"]) {
    await box.fill(typed);
    await save.click();
    await expect(card.getByRole("alert"), typed).toHaveText("Type an amount of money, like 50.");
  }
  await box.fill("$500.50");
  await save.click();
  await expect(card).toHaveCount(0);
  await expect(page.getByText("$120.50 of a $500.50 limit")).toBeVisible();
  await expect(page.locator(".toast")).toContainText("Saved. It's in the record.");
  await expect(press(page, "Change the limit")).toBeFocused();
  expect(sent).toEqual([{ cents: 50_050, was: 40_000 }]);
});

test("the owner starts one thing that stopped itself again, and the others wait on", async ({ page }) => {
  const sent: unknown[] = [],
    left = ["words", "pictures", "rest_money"];
  await page.route("**/api/staff/ai/again", async route => {
    sent.push(route.request().postDataJSON());
    await route.fulfill(sent.length > 1 ? { json: room({ stopped: left }) } : { status: 500 });
  });
  await open(page, "OurAi stopped itself");
  const staff = page.locator('[data-stopped="staff"]'),
    again = page.getByRole("button", { name: /^Try again/ }),
    helping = press(page, "Try again: helping staff");
  // Each says what it starts.
  await expect(again).toHaveText([
    "Try again: words",
    "Try again: pictures and clips",
    "Try again: helping staff",
    "Try again: posts",
  ]);
  await expect(helping).toHaveAccessibleDescription(/stopped helping staff/);
  await expect(page.locator('[data-stopped="rest_money"]')).toContainText("Add credit first.");
  await helping.click();
  await expect(page.locator(".toast")).toContainText("We couldn’t confirm your decision. Try again.");
  await expect(staff).toBeVisible();
  await helping.click();
  await expect(staff).toHaveCount(0);
  await expect(again).toHaveCount(3);
  await expect(page.locator(".toast")).toContainText("Started again. It's in the record.");
  await expect(press(page, "Change the limit")).toBeFocused();
  expect(sent).toEqual([{ what: "staff" }, { what: "staff" }]);
});

test("a Lead reads what stopped itself, and that only the owner can start it again", async ({ page }) => {
  await open(page, "OurAi stopped itself, lead");
  await expect(page.locator("[data-stopped]")).toHaveCount(4);
  await expect(page.getByText("Only the owner can start it again.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Try again" })).toHaveCount(0);
  await expect(page.getByText("Add credit first.")).toHaveCount(0);
});

test("a Lead is asked to ask for more only while the limit is what's in the way", async ({ page }) => {
  await open(page, "OurAi lead");
  await expect(page.getByText("Only the owner can change the limit.")).toBeVisible();
  await expect(press(page, "Ask the owner to raise it")).toHaveCount(0);
  await open(page, "OurAi lead close to the limit");
  await expect(press(page, "Ask the owner to raise it")).toBeVisible();
});

test("the room says what happens to new posts only while that is true", async ({ page }) => {
  const free = page.getByText("The free checker looks at new posts until then."),
    harm = page.getByText("It hides a new post that could harm a child, and the owner decides."),
    shut = page.getByText("Nothing is checking new posts");
  const out = page.getByText("The full check of new posts has used up its share"),
    until = page.getByText("The free checker looks at them until the owner raises it or a new month starts."),
    goesOn = page.getByText("Our free checker goes on.");
  for (const [story, ...shown] of [
    ["OurAi owner", 0, 1, 0, 0, 0, 0],
    ["OurAi limit reached", 1, 1, 0, 0, 0, 0],
    ["OurAi used up for today", 1, 1, 0, 0, 0, 0],
    ["OurAi limit reached, new posts off", 0, 0, 0, 0, 0, 0],
    ["OurAi not checking new posts", 0, 0, 0, 0, 0, 0],
    ["OurAi nothing checks new posts", 0, 0, 1, 0, 0, 0],
    ["OurAi no key for new posts", 0, 0, 1, 0, 0, 0],
    ["OurAi full check used up", 0, 1, 0, 1, 1, 0],
    ["OurAi full check used up, nothing checks new posts", 0, 0, 1, 1, 0, 0],
    ["OurAi stopped itself", 0, 1, 0, 0, 0, 1],
  ] as const) {
    await open(page, story);
    for (const [n, line] of [free, harm, shut, out, until, goesOn].entries())
      await expect(line, story).toHaveCount(shown[n]!);
  }
});

test("the room says that our AI may hide a clearly bad post only while it does, and that it stopped that itself", async ({
  page,
}) => {
  const may = page.getByText("It may hide a clearly bad new post until a person looks."),
    lately = page.getByText("Hidden in the last 30 days"),
    stopped = page.locator('[data-hides="stopped"]'),
    again = page.getByText("You can turn hiding on again in Set up.");
  for (const [story, ...shown] of [
    ["OurAi owner", 0, 0, 0, 0],
    ["OurAi hides new posts", 1, 1, 0, 0],
    ["OurAi hiding stopped itself", 0, 1, 1, 1],
    ["OurAi hiding stopped itself, lead", 0, 1, 1, 0],
    ["OurAi not checking new posts", 0, 0, 0, 0],
  ] as const) {
    await open(page, story);
    for (const [n, line] of [may, lately, stopped, again].entries()) await expect(line, story).toHaveCount(shown[n]!);
  }
  await open(page, "OurAi hiding stopped itself");
  await expect(page.getByText("31. Staff put back 4")).toBeVisible();
  await expect(stopped).toHaveText(
    "Our AI stopped hiding new posts. Staff put back more than 1 in 10 of what our AI hid. It still lists them in Held. You can turn hiding on again in Set up.",
  );
});

test("that it does nothing else comes after all that our AI does alone", async ({ page }) => {
  for (const story of ["OurAi owner", "OurAi hides new posts"]) {
    await open(page, story);
    await expect(
      page.locator(".tile", { hasText: "It does nothing else by itself." }).locator("p").first(),
      story,
    ).toHaveText(/It does nothing else by itself\.$/);
  }
  // Pages go out in other languages with nobody checking them, which is said only while they do.
  const pages = page.getByText("It puts games' pages in other languages");
  await expect(pages).toBeVisible();
  await open(page, "OurAi no limit");
  await expect(pages).toHaveCount(0);
});

test("that nothing checks new posts, and why, comes first in the first card, in red", async ({ page }) => {
  for (const [story, why] of [
    ["OurAi nothing checks new posts", "our free checker uses the same one"],
    ["OurAi no key for new posts", "The checks are on, but our AI has no key."],
    ["OurAi full check used up, nothing checks new posts", "our free checker was turned away too"],
  ] as const) {
    await open(page, story);
    const first = page.locator(".tiles .tile").first().locator(".body > *").first();
    await expect(first, story).toContainText(/^Nothing is checking new posts/);
    await expect(first, story).toContainText(why);
    await expect(first.getByText("Nothing is checking new posts"), story).toHaveCSS("color", "rgb(255, 180, 168)");
  }
});

test("only the owner is sent to turn the checks on or off, and a Lead to see them", async ({ page }) => {
  for (const [story, there, not] of [
    ["OurAi owner", "Turn it on or off", "See the switches"],
    ["OurAi lead", "See the switches", "Turn it on or off"],
  ] as const) {
    await open(page, story);
    await expect(press(page, there), story).toBeVisible();
    await expect(press(page, not), story).toHaveCount(0);
  }
});

test("on a phone new posts come before this week's calls, and Agree and Disagree stay side by side", async ({
  page,
}) => {
  await open(page, "OurAi owner");
  const titles = await page.locator(".tiles .tile h2").allTextContents();
  expect(titles.slice(0, 3)).toEqual(["Spent this month", "New posts", "Check the AI this week"]);
  const pairs = await page.locator("[data-spot]").evaluateAll(all =>
    all.flatMap(one => {
      const [agree, disagree] = ["Agree", "Disagree"].map(name =>
        [...one.querySelectorAll("button")]
          .find(button => button.textContent!.trim() === name)
          ?.getBoundingClientRect(),
      );
      return agree && disagree ? [[agree.top === disagree.top, disagree.right <= innerWidth]] : [];
    }),
  );
  expect(pairs.length).toBeGreaterThan(0);
  expect(pairs).toEqual(pairs.map(() => [true, true]));
});

test("a Lead asks the owner for a higher limit, and can take it back", async ({ page }) => {
  const sent: unknown[] = [],
    lead = (asks: object[]) => {
      const now = room({ state: "close" });
      return { ...now, rest: { ...now.rest, owner: false, asks } };
    };
  const ask = {
    id: "ask",
    kind: "ai_limit",
    about: { id: "", name: null },
    by: "Sam",
    mine: true,
    why: "It ran out.",
    at: "1970-01-01T00:00:00Z",
    seat: "own",
    cents: 60_000,
  };
  await page.route("**/api/staff/ai/limit", async route => {
    sent.push([route.request().method(), route.request().postDataJSON()]);
    await route.fulfill({ json: lead([ask]) });
  });
  await page.route("**/api/staff/asks/*", async route => {
    sent.push(route.request().postDataJSON());
    await route.fulfill({ json: { standing: null } });
  });
  await open(page, "OurAi lead close to the limit");
  await press(page, "Ask the owner to raise it").click();
  const card = page.getByRole("dialog"),
    send = card.getByRole("button", { name: "Ask the owner to raise it" });
  await card.getByRole("textbox", { name: "Monthly limit" }).fill("400");
  await send.click();
  await expect(card.getByRole("alert")).toHaveText("Type more than the limit is now.");
  await card.getByRole("textbox", { name: "Monthly limit" }).fill("600");
  await send.click();
  await expect(card.getByRole("alert")).toHaveText("Say why first.");
  await card.getByRole("textbox", { name: "Why more?" }).fill(" It ran out. ");
  await send.click();
  await expect(card).toHaveCount(0);
  await expect(page.locator(".toast")).toContainText("Asked the owner. It shows on the Owner room.");
  await expect(page.getByText("You asked: raise the AI limit to $600.00 a month?")).toBeVisible();
  await expect(press(page, "Ask the owner to raise it")).toHaveCount(0);
  await press(page, "Take it back").click();
  await page.getByRole("dialog").getByRole("button", { name: "Take it back" }).click();
  await expect(press(page, "Ask the owner to raise it")).toBeFocused();
  expect(sent).toEqual([["POST", { cents: 60_000, was: 40_000, why: "It ran out." }], { do: "take-back" }]);
});
