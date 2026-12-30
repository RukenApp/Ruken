// One ask for new shares, where the catalogue test cannot see: one main action a screen, what each side may read, and what each answer leads to.
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { LAYOUTS } from "../support/phone.ts";
import { checkAxe } from "../journeys/inbox/check-page.ts";
import { storyHasSettled, storyPath, type StoryEntry } from "./support/story.ts";

const { entries } = JSON.parse(readFileSync("storybook-static/index.json", "utf8")) as {
  entries: Record<string, StoryEntry>;
};
const stories = Object.values(entries).filter(entry => entry.title === "Studio/An ask for shares");
/** Where each story stands, and its main button. */
const SHOWS: Record<string, [at: string, main: string]> = {
  "yours to answer": ["mine-to-answer", "Yes, that's fine"],
  "yours to answer, once people are paid": ["mine-to-answer", "Yes, that's fine"],
  "yours to answer, while shares are shut": ["mine-to-answer", "Yes, that's fine"],
  "losing a share": ["mine-to-answer", "Yes, that's fine"],
  "yours to answer, under 18": ["mine-to-answer", "Yes, that's fine"],
  "yours to answer, from someone under 18 with no game out": ["mine-to-answer", "Yes, that's fine"],
  "yours to answer, but someone is closing their account": ["mine-to-answer", "Back to Money"],
  "you asked, someone said no, and you have to wait": ["yes", "Back to Money"],
  "you asked, and someone is closing their account": ["yes", "Back to Money"],
  "ten people with long names": ["mine-to-answer", "Yes, that's fine"],
  "you said yes": ["yes", "Back to Money"],
  "you said yes, with ten people": ["yes", "Back to Money"],
  "you said no": ["no", "Back to Money"],
  "changing an answer": ["mine-to-answer", "Yes, that's fine"],
  "everyone said yes": ["agreed", "Back to Money"],
  "everyone said yes long ago": ["agreed", "Back to Money"],
  "an answer that came too late": ["agreed", "Back to Money"],
  "newer shares took their place": ["agreed", "Back to Studio"],
  "two people with one name": ["yes", "Ask again"],
  "you asked again, and someone had changed their answer": ["yes", "Ask again"],
  "taken back": ["taken-back", "Back to Studio"],
  "a yes that didn't send": ["mine-to-answer", "Try again"],
  "a no that didn't send": ["mine-to-answer", "Yes, that's fine"],
  "too many answers": ["mine-to-answer", "Yes, that's fine"],
  "signed out": ["mine-to-answer", "Sign in"],
  "you asked": ["yes", "Back to Money"],
  "you asked, and someone said no": ["yes", "Ask again"],
  "you asked, and two said no": ["yes", "Ask again"],
  "you asked, someone said no, and you can change it": ["yes", "Ask again"],
  "you asked, and it didn't send": ["yes", "Back to Money"],
  "you asked, and everyone said yes": ["agreed", "Back to Money"],
  "you took it back": ["taken-back", "Back to Money"],
};

const studio = (page: Page) => page.locator("[data-ask]");
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
async function open(page: Page, name: string) {
  await page.goto(storyPath(stories.find(story => story.name === name)!.id));
  await storyHasSettled(page);
}
/** Answers each press in turn, with an outcome, an outcome and more, a status or nothing at all, and says what was sent. */
async function answers(page: Page, ...said: (string | number | object | null)[]) {
  const sent: string[] = [];
  await page.route("**/api/money/shares/*", route => {
    const request = route.request(),
      next = said.shift() ?? null;
    const { answer, seen } = request.postDataJSON() as { answer: string; seen?: string[] };
    sent.push([request.method(), answer, ...(seen ?? [])].join(" "));
    return next === null
      ? route.abort()
      : typeof next === "number"
        ? route.fulfill({ status: next })
        : route.fulfill({ json: typeof next === "string" ? { outcome: next } : next });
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
      expect(
        await page.locator(".studio :is(h1, h2, p, span:not(.unseen), strong, .button)").evaluateAll(all =>
          all
            .filter(one => {
              const { left, right } = one.getBoundingClientRect();
              return (
                left < 0 ||
                right > innerWidth + 1 ||
                (one.scrollWidth > one.clientWidth + 1 && getComputedStyle(one).display !== "inline")
              );
            })
            .map(one => one.textContent),
        ),
      ).toEqual([]);
      await checkAxe(page);
    }
  });

test("shows each person's share before and after, and says what a share is", async ({ page }) => {
  await open(page, "yours to answer");
  // Each row has the shares as they are drawn, and then as they are read out.
  await expect(page.locator("[data-people] li")).toHaveText([
    "Pixel Fern60% → 50%now 60%, then 50%",
    "You (Leo)40%, the same",
    "Sam0% → 10%now 0%, then 10%",
  ]);
  await expect(page.getByRole("list", { name: "Shares now and after" })).toBeVisible();
  await expect(studio(page)).toContainText(
    "This changes who gets a share of Pixel Fern's money. The new shares start the month after everyone says yes. Until then, nothing changes.",
  );
  await expect(studio(page)).toContainText(
    "Pixel Fern makes games on Ruken. A share is your part of the money those games make.",
  );
  await expect(studio(page)).toContainText("Nobody pays yet: Ruken is free until launch.");
  await expect(studio(page)).toContainText(
    "Anyone can see your name and your share on Pixel Fern's money page, but never how much.",
  );
  await expect(studio(page)).not.toContainText("A team member");
  // Two studios can have one name, and only one has this address.
  await expect(page.getByText("@pixelfern", { exact: true })).toBeVisible();
  await open(page, "yours to answer, once people are paid");
  await expect(studio(page)).not.toContainText("Nobody pays yet");
  await open(page, "losing a share");
  await expect(page.locator("[data-people] li").last()).toHaveText("You (Leo)40% → 0%now 40%, then 0%");
  await expect(studio(page)).toContainText("You won't have a share any more.");
  await expect(studio(page)).not.toContainText("can see");
});

test("says who can see their name and their share, and only what is so", async ({ page }) => {
  await open(page, "yours to answer, under 18");
  await expect(studio(page)).toContainText("Anyone can see your share on Pixel Fern's money page, but never how much.");
  await expect(studio(page)).toContainText('You show there as "A team member", not by name.');
  await open(page, "yours to answer, from someone under 18 with no game out");
  await expect(studio(page)).toContainText(
    "Pixel Fern gets a money page once a game is out and its own page is up. For now, only Pixel Fern's friends can see your name and your share there, but never how much.",
  );
  // Until shares open there is no such page, so nothing is said of who sees it.
  await open(page, "yours to answer, while shares are shut");
  await expect(studio(page)).not.toContainText(/can see|money page/);
});

test("says that an ask can't finish, and asks for no answer that can't count", async ({ page }) => {
  for (const [name, buttons] of [
    ["yours to answer, but someone is closing their account", ["Back to Money"]],
    ["you asked, and someone is closing their account", ["Back to Money", "Change shares", "Take it back"]],
  ] as const) {
    await open(page, name);
    await expect(page.getByRole("status"), name).toHaveText(
      "Someone in this ask is closing their account, so it can't finish.",
    );
    await expect(studio(page).locator(".button"), name).toHaveText([...buttons]);
  }
});

test("says when someone who said no can be asked again, and offers it only then", async ({ page }) => {
  await open(page, "you asked, someone said no, and you have to wait");
  await expect(page.getByRole("status")).toHaveText(
    "Leo said no, so the old shares stay. You can ask again on January 20.",
  );
  await expect(studio(page)).not.toContainText("If you ask again");
  await expect(studio(page).locator(".button")).toHaveText(["Back to Money", "Change shares", "Take it back"]);
});

test("says that newer shares took the place of these, and no longer that these start", async ({ page }) => {
  await open(page, "newer shares took their place");
  await expect(page.getByRole("status")).toHaveText("Newer shares took the place of these.");
  await expect(studio(page)).not.toContainText(/start on|said yes to these/);
  await expect(page.getByRole("list", { name: "Shares before and after" })).toContainText("before 60%, then 50%");
});

test("tells who asked what each person said, and nobody else", async ({ page }) => {
  await open(page, "you asked, and someone said no");
  await expect(page.locator("[data-waiting] li")).toHaveText(["You (Pixel Fern)Yes", "LeoSaid no", "SamYes"]);
  await expect(page.getByRole("status")).toHaveText(
    "Leo said no, so the old shares stay. Talk to Leo, then ask again.",
  );
  await expect(studio(page)).toContainText("If you ask again, everyone else has to answer again.");
  await open(page, "you asked, and two said no");
  await expect(page.getByRole("status")).toContainText("Leo and Sam said no, so the old shares stay.");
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
  // Each button still says what it sends.
  await expect(studio(page).locator(".button")).toHaveText(["Yes, that's fine", "No, keep it as it is"]);
  await button(page, "No, keep it as it is").click();
  await expect(page.getByRole("alert")).toBeVisible();
  await button(page, "Yes, that's fine").click();
  await expect(page.getByRole("alert")).toHaveCount(0);
  expect(sent).toEqual(["PUT no", "PUT no", "PUT yes"]);
});

test("keeps an answer until another one is pressed", async ({ page }) => {
  await open(page, "you said yes");
  const people = [
    { name: "Pixel Fern", you: false, asker: true, had: 60, percent: 60, says: "yes" },
    { name: "Leo", you: true, asker: false, had: 40, percent: 40, says: "no" },
  ];
  const sent = await answers(page, {
    outcome: "open",
    ask: {
      id: "a".repeat(24),
      state: "open",
      asker: "Pixel Fern",
      handle: "pixelfern",
      yours: false,
      adult: true,
      seen: { out: true, friends: false },
      stuck: false,
      again: null,
      replaced: false,
      from: "2027-02",
      people,
    },
  });
  await expect(page.getByRole("status")).toHaveText("You said yes. Waiting for Sam.");
  await button(page, "Change my answer").click();
  await expect(studio(page)).toHaveAttribute("data-ask", "mine-to-answer");
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
  expect(sent).toEqual([]);
  await button(page, "No, keep it as it is").click();
  await expect(studio(page)).toHaveAttribute("data-ask", "no");
  await expect(page.getByRole("status")).toHaveText(
    "You said no. The old shares stay, and Pixel Fern sees your answer.",
  );
  expect(sent).toEqual(["PUT no"]);
});

test("shows what the others said meanwhile, from the answer to the press alone", async ({ page }) => {
  await open(page, "yours to answer");
  // The line is there before it says anything, so a screen reader hears it.
  await expect(page.getByRole("status")).toHaveText("");
  const people = [
    { name: "Pixel Fern", you: false, asker: true, had: 60, percent: 50, says: "yes" },
    { name: "Leo", you: true, asker: false, had: 40, percent: 50, says: "yes" },
  ];
  await answers(page, {
    outcome: "agreed",
    ask: {
      id: "a".repeat(24),
      state: "agreed",
      asker: "Pixel Fern",
      handle: "pixelfern",
      yours: false,
      adult: true,
      seen: { out: true, friends: false },
      stuck: false,
      again: null,
      replaced: false,
      from: "2027-02",
      people,
    },
  });
  await button(page, "Yes, that's fine").click();
  await expect(studio(page)).toHaveAttribute("data-ask", "agreed");
  await expect(page.getByRole("status")).toHaveText("Everyone said yes. These shares start on February 1.");
  await expect(page.locator("[data-people] li")).toHaveCount(2);
});

test("takes someone whose account went on hold to the page that says so", async ({ page }) => {
  await open(page, "yours to answer");
  await page.route("**/held", route =>
    route.fulfill({ contentType: "text/html", body: "<!doctype html><title>On hold</title>" }),
  );
  await answers(page, 403);
  await button(page, "Yes, that's fine").click();
  await expect(page).toHaveURL(/\/held$/);
});

test("goes back to Money only for whoever it opens for", async ({ page }) => {
  for (const [name, path, words] of [
    ["yours to answer", "/studio/money", "Back to Money"],
    ["everyone said yes long ago", "/studio/money", "Back to Money"],
    ["you took it back", "/studio/money", "Back to Money"],
    ["newer shares took their place", "/studio", "Back to Studio"],
    ["taken back", "/studio", "Back to Studio"],
  ] as const) {
    await open(page, name);
    await expect(page.locator("[data-room-top]").getByRole("link", { name: words, exact: true }), name).toHaveAttribute(
      "href",
      path,
    );
  }
});

test("says that an ask is over when it is gone by the time they answer", async ({ page }) => {
  await open(page, "yours to answer");
  await answers(page, 404);
  await button(page, "Yes, that's fine").click();
  await expect(studio(page)).toHaveAttribute("data-ask", "taken-back");
  await expect(page.getByRole("status")).toHaveText("This ask is over. It changed nothing.");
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

test("offers other shares after a no, only where someone may ask", async ({ page }) => {
  for (const [name, buttons] of [
    ["you asked, someone said no, and you can change it", ["Ask again", "Change shares", "Take it back"]],
    ["you asked, and someone said no", ["Ask again", "Take it back"]],
  ] as const) {
    await open(page, name);
    await expect(studio(page).locator(".button"), name).toHaveText([...buttons]);
  }
});

test("lets who asked ask again after a no, and take it back at any time", async ({ page }) => {
  await open(page, "you asked, and someone said no");
  const sent = await answers(page, "open", "taken_back");
  await button(page, "Ask again").click();
  await expect(studio(page)).toHaveAttribute("data-state", "ready");
  await expect.poll(() => sent).toEqual(["PUT again yes no yes"]);
  await button(page, "Take it back").click();
  await expect.poll(() => sent).toEqual(["PUT again yes no yes", "PUT take_back"]);
  await open(page, "you asked again, and someone had changed their answer");
  await expect(page.getByRole("alert")).toHaveText(
    "Someone just changed their answer. Look again before you ask again.",
  );
  // While nobody has said no there is nothing to ask again.
  await open(page, "you asked");
  await expect(button(page, "Ask again")).toHaveCount(0);
  await expect(button(page, "Take it back")).toBeVisible();
});
