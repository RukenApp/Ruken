// One child safety case, where the catalogue test cannot see. Its address is answered here, with the plain picture of a game.
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { packStills } from "../../src/features/childsafety/stills.ts";
import { contrast, MIN_CONTRAST } from "../../src/features/profiles/themes.ts";
import { PAD, plugInPad, pressPad } from "../support/pad.ts";
import { LAYOUTS } from "../support/phone.ts";
import { storyHasSettled, storyPath, tabKey, type StoryEntry } from "./support/story.ts";

const entries = Object.values(
  (
    JSON.parse(readFileSync(join(process.cwd(), "storybook-static/index.json"), "utf8")) as {
      entries: Record<string, StoryEntry>;
    }
  ).entries,
);
const PHONE = { width: 360, height: 640 };
const SIZES = [
  PHONE,
  { width: 844, height: 320 },
  { width: 667, height: 330 },
  { width: 844, height: 390 },
  { width: 1440, height: 900 },
];
const room = (page: Page) => page.locator('[data-staff-room="child_safety"]');
const button = (page: Page, name: string) => room(page).getByRole("button", { name, exact: true });
const number = (page: Page) => room(page).getByRole("textbox", { name: "The report number they give you" });

async function open(page: Page, name: string, size = PHONE) {
  const story = entries.find(entry => entry.type === "story" && entry.title === "Staff" && entry.name === name);
  if (!story) throw new Error(`No story named "${name}"`);
  await page.setViewportSize(size);
  await page.goto(storyPath(story.id));
  await storyHasSettled(page);
}
/** Answers the case's address, and keeps what was sent to it. */
async function answers(page: Page) {
  const at = {
    status: 200,
    refused: undefined as object | undefined,
    wrote: undefined as string | undefined,
    result: "back",
    sent: [] as unknown[],
    file: { path: "tests/support/sample-game/0.jpg", contentType: "image/jpeg" },
  };
  await page.route("**/api/staff/child-safety/*", route => {
    const body = route.request().postDataJSON() as { do: string };
    at.sent.push(body);
    if (at.status !== 200) return route.fulfill({ status: at.status, ...(at.refused && { json: at.refused }) });
    if (body.do === "show" && at.wrote !== undefined)
      return route.fulfill({ body: at.wrote, contentType: "text/plain; charset=utf-8" });
    if (body.do === "show") return route.fulfill(at.file);
    return body.do === "report" ? route.fulfill({ status: 204 }) : route.fulfill({ json: { result: at.result } });
  });
  return at;
}

test("the picture shows after a press alone, and goes when it is hidden, answered or left", async ({ page }) => {
  const at = await answers(page),
    picture = room(page).getByRole("img", { name: "The locked picture" });
  await open(page, "ChildSafety case");
  await expect(picture).toHaveCount(0);
  expect(at.sent).toEqual([]);
  // Nobody says what a picture is that they haven't seen.
  await expect(button(page, "This isn't harm")).toHaveCount(0);
  await expect(room(page)).toContainText("If you think it isn't harm, show the picture first.");
  await button(page, "Show the picture").click();
  await expect.poll(() => picture.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBeGreaterThan(0);
  const src = (await picture.getAttribute("src"))!;
  expect(src).toMatch(/^blob:/);
  // No way to save it, and none to follow to it.
  await expect(room(page).locator("a[download], a[href^='blob:'], a[href*='media']")).toHaveCount(0);
  await expect(room(page)).not.toContainText("If you think it isn't harm, show the picture first.");
  await button(page, "Hide it").click();
  await expect(picture).toHaveCount(0);
  // It was seen, so the answer stays.
  await expect(button(page, "This isn't harm")).toBeVisible();
  expect(
    await page.evaluate(
      url =>
        fetch(url).then(
          () => "there",
          () => "gone",
        ),
      src,
    ),
  ).toBe("gone");
  await button(page, "Show the picture").click();
  await expect(picture).toBeVisible();
  // A browser can keep a left page to show again.
  await page.evaluate(() => dispatchEvent(new PageTransitionEvent("pagehide", { persisted: true })));
  await expect(picture).toHaveCount(0);
  at.status = 500;
  await button(page, "Show the picture").click();
  await expect(room(page)).toContainText("We couldn't open it. Try again.");
});

test("a clip counts as seen once it plays, and a browser that can't play it says what to do", async ({ page }) => {
  const at = await answers(page),
    clip = room(page).locator("video"),
    wrong = button(page, "This isn't harm");
  const cant = room(page).getByText("This browser can't play this kind of clip. Open this page in Safari to see it.", {
    exact: true,
  });
  await plugInPad(page);
  await open(page, "ChildSafety clip");
  await expect(room(page).getByRole("heading", { level: 1 })).toHaveText("A clip of a game");
  await expect(room(page)).toContainText("If you think it isn't harm, show the clip first.");
  await expect(clip).toHaveCount(0);
  expect(at.sent).toEqual([]);
  // No browser plays plain text as a clip. A picture is no good here: some media engines can read one, and take their time over it.
  at.file = { path: "package.json", contentType: "video/mp4" };
  await button(page, "Show the clip").click();
  await expect(cant).toBeVisible();
  await expect(clip).toHaveCount(0);
  await expect(wrong).toHaveCount(0);
  // Not every browser the tests run in can play a real one either.
  at.file = { path: "src/stories/clips/wide.mp4", contentType: "video/mp4" };
  await button(page, "Show the clip").click();
  if (await page.evaluate(() => !!document.createElement("video").canPlayType('video/mp4; codecs="avc1.42E01E"'))) {
    await expect(wrong).toBeVisible();
    await expect(clip).toHaveAttribute("src", /^blob:/);
    await expect(clip).toHaveJSProperty("paused", true);
    // The browser's own buttons on a clip don't hear a gamepad, so its main button plays the clip and stops it.
    await clip.focus();
    for (const paused of [false, true]) {
      await pressPad(page, PAD.a);
      await expect(clip).toHaveJSProperty("paused", paused);
    }
    await button(page, "Hide it").click();
    await expect(clip).toHaveCount(0);
    await expect(wrong).toBeVisible();
  } else {
    await expect(cant).toBeVisible();
    await expect(wrong).toHaveCount(0);
  }
});

test("fan cases describe rebuilding, deletion and a stream that stays down", async ({ page }) => {
  const sure = page.getByRole("dialog", { name: "Not harm?" });
  await open(page, "ChildSafety fan clip not harm");
  await expect(sure).toContainText("It goes back up once every size of it is made again.");
  await open(page, "ChildSafety fan clip deleted");
  await expect(room(page).locator("h1")).toHaveText("A fan clip");
  await expect(room(page)).toContainText("Its creator deleted it. We keep it for this case.");
  await open(page, "ChildSafety stream taken down");
  await expect(sure).toContainText("It was taken down before, so it stays down.");
  await expect(room(page)).toContainText("A stream leaves no file.");
  await expect(room(page).locator("video")).toHaveCount(0);
});

test("a clip or a picture of a game that isn't harm goes back in its game, and never to Held", async ({ page }) => {
  const at = await answers(page),
    sure = page.getByRole("dialog", { name: "Not harm?" });
  for (const [story, result, before, after] of [
    [
      "ChildSafety clip not harm",
      "back",
      "It goes back in its game. If players could see it before, they can see it again.",
      "It's back in its game.",
    ],
    [
      "ChildSafety game picture not harm, no place",
      "kept",
      "Its game is gone or has no room for it, so it can't go back.",
      "Closed. It couldn't go back in its game, so it stays locked until we delete it.",
    ],
  ] as const) {
    await open(page, story);
    await expect(sure.locator(".body p").first().locator("b")).toContainText(before);
    await expect(sure).not.toContainText("Held");
    at.result = result;
    await sure.getByRole("button", { name: "This isn't harm", exact: true }).click();
    await expect(room(page).locator("p:focus")).toHaveText(after);
    expect(at.sent.at(-1)).toEqual({ do: "not-harm", gone: result === "kept" });
    await expect(room(page)).toContainText(
      "If it's in the game, we take it out and lock it again, and we keep everything.",
    );
  }
  await open(page, "ChildSafety clip reported late");
  await expect(page.getByRole("dialog", { name: "Is 123456789 right?" })).toContainText(
    "If it's in the game, we take it out and lock it again.",
  );
  // Where it was is the game itself.
  await open(page, "ChildSafety clip");
  for (const said of ["Moon Hop", "ruken.io/g/moon-hop"]) await expect(room(page).locator("dl")).toContainText(said);
});

test("something its owner took away says so, and never goes back", async ({ page }) => {
  const at = await answers(page),
    sure = page.getByRole("dialog", { name: "Not harm?" });
  await open(page, "ChildSafety taken away");
  await expect(room(page)).toContainText("They took this away while our AI looked at it. We kept it.");
  await expect(button(page, "This isn't harm")).toHaveCount(0);
  await button(page, "Show the picture").click();
  await expect(room(page).getByRole("img", { name: "The locked picture" })).toBeVisible();
  await button(page, "This isn't harm").click();
  await expect(sure).toContainText(
    "They took it away, so it doesn't go back. It stays locked, and we delete it with the details.",
  );
  await expect(sure).not.toContainText("Held");
  at.result = "kept";
  await sure.getByRole("button", { name: "This isn't harm", exact: true }).click();
  await expect(room(page).locator("p:focus")).toHaveText(
    "Closed. They took it away, so it stays locked until we delete it.",
  );
  expect(at.sent.at(-1)).toEqual({ do: "not-harm", gone: true });
});

test("a clip that was gone shows the pictures our AI looked at, and none of them stay once they are hidden", async ({
  page,
}) => {
  const still = readFileSync(join(process.cwd(), "tests/support/sample-game/0.jpg"));
  await page.route("**/api/staff/child-safety/*", route =>
    route.fulfill({ body: Buffer.from(packStills([still, still, still])), contentType: "application/octet-stream" }),
  );
  await open(page, "ChildSafety stills");
  const shown = room(page).getByRole("img", { name: /^Picture \d from the locked clip$/ });
  await expect(room(page)).toContainText(
    "The clip itself was gone. These are the pictures our AI looked at, one for each second of it.",
  );
  await expect(button(page, "This isn't harm")).toHaveCount(0);
  await button(page, "Show the pictures").click();
  await expect(shown).toHaveCount(3);
  for (const n of [0, 1, 2])
    await expect.poll(() => shown.nth(n).evaluate((el: HTMLImageElement) => el.naturalWidth)).toBeGreaterThan(0);
  await expect(room(page).locator("video")).toHaveCount(0);
  await expect(button(page, "This isn't harm")).toBeVisible();
  const left = await shown.evaluateAll(all => all.map(el => (el as HTMLImageElement).src));
  await button(page, "Hide them").click();
  await expect(shown).toHaveCount(0);
  for (const src of left)
    expect(
      await page.evaluate(
        url =>
          fetch(url).then(
            () => "there",
            () => "gone",
          ),
        src,
      ),
    ).toBe("gone");
});

test("a case whose file was gone says that there is nothing to show, and can still be reported or closed", async ({
  page,
}) => {
  const at = await answers(page),
    sure = page.getByRole("dialog", { name: "Not harm?" });
  await open(page, "ChildSafety nothing left");
  await expect(room(page)).toContainText("There's nothing to show. You can still report who it was, and when.");
  await expect(room(page).getByRole("button", { name: /^Show the/ })).toHaveCount(0);
  await expect(room(page).locator("dl")).toContainText("Sample Person");
  await expect(number(page)).toBeVisible();
  // There is nothing to see first, so it can be closed at once.
  await button(page, "This isn't harm").click();
  await expect(sure).toContainText("They took it away, and we have no file of it. We delete the details.");
  at.result = "kept";
  await sure.getByRole("button", { name: "This isn't harm", exact: true }).click();
  await expect(room(page).locator("p:focus")).toHaveText("Closed. We have no file of it.");
  expect(at.sent).toEqual([{ do: "not-harm", gone: true }]);
});

test("a clip or a picture is locked from its game's case by the file that was seen, and nothing else takes a press meanwhile", async ({
  page,
}) => {
  let status = 409;
  const sent: unknown[] = [];
  await page.route("**/api/staff/child-safety", route => {
    sent.push(route.request().postDataJSON());
    return route.fulfill({ status });
  });
  const files = page.locator("[data-lock-file]"),
    lockOf = (n: number) => files.nth(n).getByRole("button", { name: "Lock it: it could harm a child", exact: true });
  const sure = page.getByRole("dialog", { name: "Could it harm a child?" }),
    yes = sure.getByRole("button", { name: "Yes, lock it", exact: true });
  const shutAway = () =>
    page.locator(".staff button:not(dialog *)").evaluateAll(buttons => buttons.every(one => !!one.closest("[inert]")));
  await open(page, "CaseScreen can lock");
  await expect(files).toHaveCount(3);
  // The game's first clip opens the case. The picture of the news comes after the call, with the rest of what the maker wrote.
  await lockOf(1).click();
  await expect(sure).toContainText("Night pond");
  await expect(sure).toContainText("The owner reports it.");
  expect(await shutAway()).toBe(true);
  await sure.getByRole("button", { name: "Close", exact: true }).click();
  await expect(lockOf(1)).toBeFocused();
  expect(sent).toEqual([]);
  await lockOf(1).click();
  await yes.click();
  await expect(files.nth(1).getByRole("status")).toHaveText(
    "This isn't in the game any more. Its maker may have taken it out, or someone on staff may have locked it.",
  );
  await expect(files.nth(1).getByRole("status")).toBeFocused();
  status = 500;
  await lockOf(0).click();
  await expect(sure).toContainText("Wide, for computers");
  await yes.click();
  await expect(files.nth(0).getByRole("alert")).toContainText("Try again");
  await expect(lockOf(0)).toBeFocused();
  status = 204;
  await lockOf(0).click();
  await yes.click();
  await expect(files.nth(0).getByRole("status")).toHaveText("Locked. It's first in the owner's list. Tell them now.");
  await expect(files.nth(0).getByRole("status")).toBeFocused();
  await expect(files.nth(0).locator("img, video")).toHaveCount(0);
  // The other one can still be locked, and so can the game be let in.
  await expect(lockOf(2)).toBeEnabled();
  await expect(page.getByRole("button", { name: "Let it in" })).toBeEnabled();
  expect(sent).toEqual([
    { file: "news.jpg", room: "games" },
    { file: "wide.mp4", room: "games" },
    { file: "wide.mp4", room: "games" },
  ]);

  await open(page, "ReportCase owner can lock");
  await lockOf(0).click();
  await expect(sure).toContainText("You report it from Child safety.");
  await yes.click();
  await expect(files.nth(0).getByRole("status")).toHaveText("Locked. It's in Child safety, ready to report.");
  expect(sent.at(-1)).toEqual({ file: "wide.mp4", room: "reports" });
  // Until staff can lock what is in a game, it says once what to do.
  for (const [name, says] of [
    [
      "CaseScreen no lock yet",
      "Could a clip or a picture harm a child? Don't press anything here. Tell the owner now.",
    ],
    [
      "ReportCase no lock yet, owner",
      "Could a clip or a picture harm a child? Don't save it. Write down whose game it is. Take the game down, or send it back if it isn't out yet. Then report it to the national tip line.",
    ],
  ] as const) {
    await open(page, name);
    await expect(page.getByText(says, { exact: true })).toHaveCount(1);
    await expect(lockOf(0)).toHaveCount(0);
    // What our AI says of one doesn't send anyone to a lock that isn't there.
    if (name.startsWith("CaseScreen"))
      await expect(page.getByText("Our AI: This could harm a child.", { exact: true })).toHaveCount(1);
  }
  // Someone who may not lock has no such button.
  for (const name of ["CaseScreen ready", "ReportCase ready"]) {
    await open(page, name);
    await expect(files.first()).toBeVisible();
    await expect(lockOf(0)).toHaveCount(0);
  }
});

test("our AI's word stands under each clip and picture of a game, and goes once that one is locked", async ({
  page,
}) => {
  await page.route("**/api/staff/child-safety", route => route.fulfill({ status: 204 }));
  const files = page.locator("[data-lock-file]"),
    word = (n: number) => files.nth(n).locator("[data-file-ai]");
  const inGame = [
    "Our AI: Looks fine. It can't hear music, so listen to it.",
    "Our AI: Not sure · Something else",
    "Our AI: Looks fine",
    "Our AI: This could harm a child. Lock it now.",
    "Our AI hasn't looked.",
    null,
    "Our AI: Not sure · It shows nudity or sex",
  ];
  for (const [name, said] of [
    ["CaseScreen", [inGame[0]!, "Our AI: Breaks a rule · It's too gory", ...inGame.slice(1)]],
    ["ReportCase", inGame],
  ] as const) {
    await open(page, name + " our AI beside files");
    await expect(files).toHaveCount(said.length);
    for (const [n, words] of said.entries())
      await (words ? expect(word(n)).toHaveText(words) : expect(word(n)).toHaveCount(0));
    // The last one is in its store, and says of what.
    await expect(files.last()).toContainText("Store · Sky levels");
    const child = said.findIndex(words => words?.includes("harm a child"));
    await files.nth(child).getByRole("button", { name: "Lock it: it could harm a child", exact: true }).click();
    await page
      .getByRole("dialog", { name: "Could it harm a child?" })
      .getByRole("button", { name: "Yes, lock it", exact: true })
      .click();
    await expect(files.nth(child).getByRole("status")).toBeFocused();
    await expect(word(child)).toHaveCount(0);
  }
  // A game that nobody asked our AI about says nothing of it.
  await open(page, "CaseScreen can lock");
  await expect(files).toHaveCount(3);
  await expect(page.locator("[data-file-ai]")).toHaveCount(0);
});

test("the picture of an extra is locked where it waits for a check, and a change that keeps its picture shows it nowhere after that", async ({
  page,
}) => {
  const sent: unknown[] = [];
  await page.route("**/api/staff/child-safety", route => {
    sent.push(route.request().postDataJSON());
    return route.fulfill({ status: 204 });
  });
  const files = page.locator("[data-lock-file]"),
    lock = page.getByRole("button", { name: "Lock it: it could harm a child", exact: true }),
    pictures = page.locator("[data-listing] img");
  const sure = page.getByRole("dialog", { name: "Could it harm a child?" }),
    yes = sure.getByRole("button", { name: "Yes, lock it", exact: true });
  await open(page, "ListingCase our AI beside pictures");
  await expect(page.locator("[data-file-ai]")).toHaveText([
    "Our AI: This could harm a child. Lock it now.",
    "Our AI: Looks fine",
  ]);
  await files.first().getByRole("button", { name: "Lock it: it could harm a child", exact: true }).click();
  await expect(sure).toContainText("Sky levels");
  expect(
    await page
      .locator(".staff button:not(dialog *)")
      .evaluateAll(buttons => buttons.every(one => !!one.closest("[inert]"))),
  ).toBe(true);
  await yes.click();
  await expect(files.first().getByRole("status")).toHaveText("Locked. It's first in the owner's list. Tell them now.");
  await expect(files.first().getByRole("status")).toBeFocused();
  // The one in the store is another picture, and the extra still waits for its answer.
  await expect(pictures).toHaveCount(1);
  await expect(page.getByRole("button", { name: "Let it in" })).toBeEnabled();

  await open(page, "ListingCase same picture");
  await expect(pictures).toHaveCount(2);
  await expect(lock).toHaveCount(1);
  await lock.click();
  await yes.click();
  await expect(page.locator("[data-lock-file]").getByRole("status")).toHaveText(
    "Locked. It's in Child safety, ready to report.",
  );
  await expect(pictures).toHaveCount(0);
  expect(sent).toEqual([
    { file: "new.jpg", room: "games" },
    { file: "sky.jpg", room: "games" },
  ]);

  // Until staff can lock one, it says once what to do, and our AI sends nobody to a lock that isn't there.
  await open(page, "ListingCase no lock yet");
  await expect(
    page.getByText("Could a clip or a picture harm a child? Don't press anything here. Tell the owner now.", {
      exact: true,
    }),
  ).toHaveCount(1);
  await expect(page.getByText("Our AI: This could harm a child.", { exact: true })).toHaveCount(1);
  await expect(lock).toHaveCount(0);
  // Someone who may not lock one reads nothing of that.
  await open(page, "ListingCase change");
  await expect(files).toHaveCount(2);
  await expect(lock).toHaveCount(0);
  await expect(page.getByText("harm a child")).toHaveCount(0);
});

test("the words of a post show after a press alone, as nothing but text, and go as a picture does", async ({
  page,
}) => {
  const at = await answers(page),
    tile = room(page).locator(".wrote");
  at.wrote = 'First line\n<img src=x onerror="document.title = \'ran\'"> <a href="https://example.test">here</a>';
  await open(page, "ChildSafety post");
  await expect(room(page).getByRole("heading", { level: 1 })).toHaveText("A reply");
  await expect(room(page)).toContainText("by our AI");
  await expect(room(page)).not.toContainText("Type of file");
  await expect(tile).toHaveCount(0);
  expect(at.sent).toEqual([]);
  // Nobody says what words are that they haven't read.
  await expect(button(page, "This isn't harm")).toHaveCount(0);
  await expect(room(page)).toContainText("If you think it isn't harm, show the words first.");
  await button(page, "Show the words").click();
  await expect(tile).toHaveText(at.wrote);
  await expect(room(page)).not.toContainText("If you think it isn't harm, show the words first.");
  await expect(tile.locator("*")).toHaveCount(0);
  expect(await page.title()).not.toBe("ran");
  // What is copied for the report is what we know, and never the words.
  await expect(room(page).getByRole("button", { name: /copy/i })).toHaveCount(1);
  await expect(room(page).locator("dl")).not.toContainText("First line");
  await button(page, "Hide them").click();
  await expect(tile).toHaveCount(0);
  // They were read, so the answer stays.
  await expect(button(page, "This isn't harm")).toBeVisible();
  await button(page, "Show the words").click();
  await expect(tile).toBeVisible();
  await page.evaluate(() => dispatchEvent(new PageTransitionEvent("pagehide", { persisted: true })));
  await expect(tile).toHaveCount(0);
  await button(page, "Show the words").click();
  await button(page, "This isn't harm").click();
  at.result = "up";
  await page
    .getByRole("dialog", { name: "Not harm?" })
    .getByRole("button", { name: "Put it back up", exact: true })
    .click();
  await expect(room(page).locator("p:focus")).toContainText("It's back up.");
  await expect(tile).toHaveCount(0);
});

for (const [what, story, yes] of [
  ["words", "ChildSafety post", "Put it back up"],
  ["picture", "ChildSafety case", "This isn't harm"],
] as const)
  test(`${what} that wouldn't open leaves no way to say that it isn't harm, and a refusal for that says what to do`, async ({
    page,
  }) => {
    const at = await answers(page),
      sure = page.getByRole("dialog", { name: "Not harm?" });
    await open(page, story);
    at.status = 500;
    await button(page, "Show the " + what).click();
    await expect(room(page)).toContainText("We couldn't open it. Try again.");
    await expect(button(page, "This isn't harm")).toHaveCount(0);
    await open(page, story + " shown");
    [at.status, at.refused] = [409, { result: "unseen" }];
    await button(page, "This isn't harm").click();
    await sure.getByRole("button", { name: yes, exact: true }).click();
    await expect(room(page).getByRole("alert")).toHaveText(`If you think it isn't harm, show the ${what} first.`);
    await expect(button(page, "This isn't harm")).toBeFocused();
  });

test("a case says that our AI hid the post only while that alone keeps it from others, and never of one that a person locked", async ({
  page,
}) => {
  const line = room(page).getByText("Our AI hid this. Nobody else can see it now.", { exact: true });
  await open(page, "ChildSafety post a person locked");
  await expect(room(page).getByText("This is hidden. Nobody else can see it now.", { exact: true })).toBeVisible();
  await expect(room(page)).toContainText(", by Rae");
  await expect(room(page)).not.toContainText("our AI", { ignoreCase: true });
  for (const [story, shows] of [
    ["ChildSafety post", 1],
    ["ChildSafety post shown", 1],
    ["ChildSafety post reported", 1],
    ["ChildSafety post put back up", 0],
    ["ChildSafety post not harm, hidden for more", 0],
    ["ChildSafety post not harm, changed", 0],
    ["ChildSafety post not harm, says it again", 0],
    ["ChildSafety post not harm, deleted", 0],
    ["ChildSafety post reported late", 0],
    ["ChildSafety case", 0],
  ] as const) {
    await open(page, story);
    await expect(line, story).toHaveCount(shows);
  }
});

test("a post that isn't harm says what becomes of it before and after, and sends what the page showed", async ({
  page,
}) => {
  const at = await answers(page),
    sure = page.getByRole("dialog", { name: "Not harm?" });
  for (const [story, result, before, after] of [
    ["ChildSafety post not harm", "up", "It goes back up at once, just as it was.", "It's back up."],
    [
      "ChildSafety post not harm, hidden for more",
      "down",
      "It was hidden for another reason too, so it stays hidden.",
      "Closed. It stays hidden for another reason.",
    ],
    [
      "ChildSafety post not harm, changed",
      "edited",
      "It says something else now, so it stays as it is. We delete our copy with the details.",
      "Closed. It says something else now, so it stays as it is.",
    ],
    [
      "ChildSafety post not harm, says it again",
      "stays",
      "It says these words now, and it stays up. We delete our copy with the details.",
      "Closed. It says these words now, and it stays up.",
    ],
    [
      "ChildSafety post not harm, deleted",
      "kept",
      "It was deleted, so nothing goes back up. We delete our copy with the details.",
      "Closed. It was deleted, so our copy stays locked until we delete it.",
    ],
  ] as const) {
    await open(page, story);
    // What becomes of the post comes first, in bold.
    await expect(sure.locator(".body p").first().locator("b")).toHaveText(before);
    await expect(sure).not.toContainText("Held");
    at.result = result;
    await sure
      .getByRole("button", { name: result === "up" ? "Put it back up" : "This isn't harm", exact: true })
      .click();
    await expect(room(page)).toHaveAttribute("data-state", "closed");
    await expect(room(page).locator("p:focus")).toHaveText(after);
    expect(at.sent.at(-1)).toEqual({ do: "not-harm", gone: result === "kept" });
    // A report can still take its place, and says what that does to a post.
    await expect(room(page)).toContainText(
      result === "edited" || result === "stays"
        ? "It was changed or deleted before we locked this. We hide it only if it says these words again."
        : "If it's up, we hide it again, and we keep everything.",
    );
  }
  const late = page.getByRole("dialog", { name: "Is 123456789 right?" });
  await open(page, "ChildSafety post reported late");
  await expect(late).toContainText(
    "If it's up, we hide it again, whatever it says now. If it says something new, we lock a copy of that too, as a case of its own.",
  );
  await open(page, "ChildSafety post reported late, changed");
  await expect(late).toContainText(
    "It was changed or deleted before we locked this. We hide it only if it says these words again.",
  );
});

test("a case about a post says where it was, what it answers, and whether others could see it", async ({ page }) => {
  await answers(page);
  const known = room(page).locator("dl");
  await open(page, "ChildSafety post");
  for (const said of ["Moon Hop", "ruken.io/g/moon-hop/talks/sampletalk", "Where is the last coin?"])
    await expect(known).toContainText(said);
  await expect(known.locator("div", { hasText: "Was it up before" }).locator("dd")).toHaveText("Yes");
  // A review answers nothing, and this one was changed before our AI could hide it.
  await open(page, "ChildSafety post not harm, changed");
  await expect(known).toContainText("ruken.io/g/moon-hop/reviews");
  await expect(known).toContainText("Yes, until it was changed or deleted");
  await expect(known).not.toContainText("What it answers");
  // A name is on no game, and says whose page it is on.
  await open(page, "ChildSafety name");
  await expect(known).toContainText("ruken.io/@pebble");
  await expect(known).not.toContainText("Moon Hop");
});

test("a case about a page's address says that everyone can still see it, and one about a name says that it's hidden", async ({
  page,
}) => {
  await answers(page);
  const shown = room(page).getByText("We can't hide an address, so everyone can still see it.", { exact: true }),
    hid = room(page).getByText("Our AI hid this. Nobody else can see it now.", { exact: true });
  await open(page, "ChildSafety address");
  await expect(shown).toBeVisible();
  await expect(hid).toHaveCount(0);
  await open(page, "ChildSafety name");
  await expect(hid).toBeVisible();
  await expect(shown).toHaveCount(0);
});

test("a report needs its number, asks once, and one that fails keeps the number", async ({ page }) => {
  const at = await answers(page),
    sure = page.getByRole("dialog", { name: "Is 123456789 right?" });
  await open(page, "ChildSafety case");
  // The tip line is the main thing to press, and Reported waits, until there is a number.
  for (const none of ["", "  "]) {
    await number(page).fill(none);
    await expect(button(page, "Reported")).toBeDisabled();
    await expect(button(page, "Reported")).toHaveClass(/quiet/);
  }
  await number(page).fill("1");
  await expect(button(page, "Reported")).toHaveClass(/main/);
  for (const wrong of ["none", "12 34 56"]) {
    await number(page).fill(wrong);
    await button(page, "Reported").click();
    await expect(room(page)).toContainText("Type the number as they gave it");
    await expect(page.getByRole("dialog")).toHaveCount(0);
  }
  await number(page).fill(" 123456789 ");
  at.status = 500;
  await button(page, "Reported").click();
  await sure.getByRole("button", { name: "Reported", exact: true }).click();
  await expect(room(page)).toContainText("Try again");
  await expect(button(page, "Reported")).toBeFocused();
  await expect(number(page)).toHaveValue("123456789");
  at.status = 200;
  await button(page, "Reported").click();
  await sure.getByRole("button", { name: "Reported", exact: true }).click();
  await expect(room(page)).toHaveAttribute("data-state", "reported");
  await expect(button(page, "This isn't harm")).toHaveCount(0);
  await expect(room(page).locator("p:focus")).toContainText("Reported by you");
  expect(at.sent).toEqual([
    { do: "report", number: "123456789" },
    { do: "report", number: "123456789" },
  ]);
});

for (const [layout, { viewport }] of Object.entries(LAYOUTS))
  test(`the report comes before the long list, and its number stays on one line, on a ${layout}`, async ({ page }) => {
    await open(page, "ChildSafety case", viewport);
    const [picture, report, facts] = await Promise.all(
      ["The locked picture", "Report it", "What we know"].map(
        async title =>
          (await room(page)
            .locator(".tile", { has: page.getByRole("heading", { name: title, exact: true }) })
            .boundingBox())!,
      ),
    );
    if (viewport.width < 768) {
      expect(report!.y).toBeGreaterThan(picture!.y);
      expect(facts!.y).toBeGreaterThan(report!.y + report!.height);
    } else {
      expect(report!.x).toBeGreaterThan(picture!.x + picture!.width);
      expect(report!.y).toBeLessThanOrEqual(picture!.y);
      // Right under the picture, however tall the side is.
      expect(facts!.x).toBe(picture!.x);
      expect(facts!.y - (picture!.y + picture!.height)).toBeLessThan(24);
    }
    const phone = room(page).getByText("1-800-843-5678", { exact: true });
    expect(await phone.evaluate(el => el.getClientRects().length)).toBe(1);
    const copy = button(page, "Copy all of it"),
      show = button(page, "Show the picture");
    expect(await copy.evaluate(el => getComputedStyle(el).backgroundColor)).toBe(
      await show.evaluate(el => getComputedStyle(el).backgroundColor),
    );
    expect((await copy.boundingBox())!.width).toBe((await show.boundingBox())!.width);
  });

test("a reported case asks for its account to be closed for good, and says who answers", async ({ page }) => {
  const sent: unknown[] = [],
    tile = page.locator("[data-close-for-good]"),
    card = page.getByRole("dialog", { name: "Close Sample Person's account for good?" });
  const none = { next: "warning", onStaff: false, strikes: [], holds: [], hold: null, ask: null, bans: null };
  const ask = {
    id: "k".repeat(24),
    kind: "ban",
    about: { id: "s".repeat(24), name: "Sample Person" },
    by: "Ava",
    mine: true,
    reason: "child_safety",
    why: "Reported today.",
    at: "2026-12-22T18:00:00Z",
    seat: "own",
  };
  let status = 500;
  await page.route("**/api/staff/asks", route => {
    sent.push(route.request().postDataJSON());
    return status === 200 ? route.fulfill({ json: { standing: { ...none, ask } } }) : route.fulfill({ status });
  });
  await open(page, "ChildSafety case");
  await expect(tile).toHaveCount(0);
  await open(page, "ChildSafety case reported");
  await tile.getByRole("button", { name: "Close the account for good" }).click();
  await expect(card).toContainText("Nothing they see says what you reported.");
  const go = card.getByRole("button", { name: "Ask for a second yes" }),
    why = card.getByRole("textbox", { name: "Say what happened" });
  await go.click();
  await expect(card.getByRole("alert")).toBeVisible();
  expect(sent).toEqual([]);
  await why.fill("Reported today.");
  await go.click();
  await expect(card.getByRole("alert")).toBeVisible();
  await expect(why).toHaveValue("Reported today.");
  status = 200;
  await go.click();
  await expect(card).toHaveCount(0);
  await expect(tile.locator("p:focus")).toHaveText(
    "You asked to close this account for good. Someone else has to answer.",
  );
  const press = { kind: "ban", account: "s".repeat(24), reason: "child_safety", why: "Reported today.", case: "first" };
  expect(sent).toEqual([press, press]);
});

test("a wrong call asks about reports first, says what goes in 7 days, and sends what the page showed", async ({
  page,
}) => {
  const at = await answers(page),
    sure = page.getByRole("dialog", { name: "Not harm?" });
  await open(page, "ChildSafety case");
  await expect(room(page)).toContainText(
    "If you say it isn't harm, 7 days later we clear who they are, all but the account's id, unless another case about them is open or reported.",
  );
  await button(page, "Show the picture").click();
  // A number in the box says it was reported, so the card stays shut.
  await number(page).fill(" 12345 ");
  await button(page, "This isn't harm").click();
  await expect(room(page)).toContainText(
    "You typed a report number. Press Reported, or empty the box if you didn't report it.",
  );
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await number(page).fill("");
  await button(page, "This isn't harm").click();
  await expect(sure).toContainText("Only if you haven't reported it. If you have, go back and type the number.");
  await expect(sure).toContainText("It goes back to Held");
  await expect(sure).toContainText(
    "After 7 days we clear their name, phone number and everything else we copied about them, all but the account's id, and then nobody can bring it back. We keep it while another case about them is open, and for good if one is reported.",
  );
  // One that fails says so, and nothing is sent again by itself.
  at.status = 409;
  await sure.getByRole("button", { name: "This isn't harm", exact: true }).click();
  await expect(room(page)).toContainText("Open it again to see the latest.");
  await expect(button(page, "This isn't harm")).toBeFocused();
  // One whose picture was reported in another case says what to do here instead.
  at.refused = { result: "already" };
  await button(page, "This isn't harm").click();
  await sure.getByRole("button", { name: "This isn't harm", exact: true }).click();
  await expect(room(page)).toContainText("This picture was already reported. Type the same number here.");
  await expect(room(page)).not.toContainText("Open it again to see the latest.");
  at.status = 200;
  await button(page, "This isn't harm").click();
  await sure.getByRole("button", { name: "This isn't harm", exact: true }).click();
  await expect(room(page)).toHaveAttribute("data-state", "closed");
  await expect(room(page).locator("p:focus")).toContainText("It's back in Held.");
  expect(at.sent).toEqual([{ do: "show" }, ...Array.from({ length: 3 }, () => ({ do: "not-harm", gone: false }))]);
  // Nothing is gone yet.
  await expect(room(page)).toContainText("+12025550123");
  // With no page to go back to, the card says so first, and so does what is sent.
  await open(page, "ChildSafety case not harm, account gone");
  await expect(sure).toContainText("Their account is gone, so the picture can't go back to Held.");
  await sure.getByRole("button", { name: "This isn't harm", exact: true }).click();
  await expect(room(page)).toHaveAttribute("data-state", "closed");
  expect(at.sent.at(-1)).toEqual({ do: "not-harm", gone: true });
});

test("a wrong call still takes a report's number until it is cleared, and not after", async ({ page }) => {
  const at = await answers(page),
    sure = page.getByRole("dialog", { name: "Is 123456789 right?" });
  await open(page, "ChildSafety case not cleared yet");
  await expect(room(page)).toContainText(
    "7 days after you said it isn't harm we clear who they are, all but the account's id, and then nobody can bring it back. We keep it while another case about them is open, and for good if one is reported.",
  );
  await expect(button(page, "This isn't harm")).toHaveCount(0);
  await number(page).fill("123456789");
  at.status = 500;
  await button(page, "Reported").click();
  await expect(sure).toContainText("We lock the picture again, wherever it is now.");
  await sure.getByRole("button", { name: "Reported", exact: true }).click();
  await expect(room(page)).toContainText("Try again");
  await expect(button(page, "Reported")).toBeFocused();
  at.status = 200;
  await button(page, "Reported").click();
  await sure.getByRole("button", { name: "Reported", exact: true }).click();
  await expect(room(page)).toHaveAttribute("data-state", "reported");
  await expect(room(page).locator("p:focus")).toContainText("Reported by you");
  await expect(room(page)).toContainText("It stays, even if the account goes.");
  expect(at.sent).toEqual([
    { do: "report", number: "123456789" },
    { do: "report", number: "123456789" },
  ]);
  // One from before cases were cleared keeps everything, and takes no number.
  await open(page, "ChildSafety case kept from before");
  await expect(room(page)).toContainText("It stays, even if the account goes.");
  await expect(number(page)).toHaveCount(0);
  await open(page, "ChildSafety case closed");
  await expect(room(page)).toContainText(
    "The lock was a mistake and nothing was reported, so we cleared their name, phone number and the rest about them. The account's id stays.",
  );
  await expect(number(page)).toHaveCount(0);
  for (const gone of ["+12025550123", "Sample Person", "192.0.2.61"]) await expect(room(page)).not.toContainText(gone);
});

test("each link in the room says which case or account it opens", async ({ page }) => {
  await open(page, "ChildSafety list");
  const names = await room(page).getByRole("link").allTextContents();
  expect(names).toHaveLength(5);
  expect(new Set(names).size).toBe(5);
  await open(page, "ChildSafety case");
  await expect(
    room(page).getByRole("link", { name: "Or call the national tip line: 1-800-843-5678", exact: true }),
  ).toBeVisible();
  await open(page, "ChildSafety case reported");
  await expect(room(page).getByRole("link", { name: "Open the account Sample Person", exact: true })).toBeVisible();
});

for (const size of SIZES) {
  test(`keys reach every control of a case, clear of the top row, at ${size.width}x${size.height}`, async ({
    page,
  }) => {
    for (const [story, controls] of [
      [
        "ChildSafety case number typed",
        ["Show the picture", "Copy all of it", "Report it to the national tip line", "Reported"],
      ],
      ["ChildSafety case shown", ["Hide it", "This isn't harm"]],
    ] as const) {
      await open(page, story, size);
      const names = new Set<string>();
      for (let i = 0; i < 14; i++) {
        await page.keyboard.press(tabKey(page));
        const seen = () =>
          page.evaluate(() => {
            const el = document.activeElement!,
              box = el.getBoundingClientRect();
            if (!el.closest('[data-staff-room="child_safety"]')) return null;
            const top = document.querySelector("header")!.getBoundingClientRect();
            return {
              name: el.closest("label")?.textContent?.trim() || el.textContent!.trim() || el.id,
              out: el.closest("header")
                ? 0
                : Math.max(0, Math.round(top.bottom - box.top), Math.round(box.bottom - innerHeight)),
            };
          });
        const at = await seen();
        if (!at) continue;
        names.add(at.name);
        // The page may still be scrolling to it.
        await expect.poll(async () => (await seen())?.out, at.name).toBe(0);
      }
      for (const name of controls)
        expect(
          [...names].some(seen => seen.includes(name)),
          name,
        ).toBe(true);
    }
  });

  test(`the pad answers a case at ${size.width}x${size.height}`, async ({ page }) => {
    const at = await answers(page);
    await plugInPad(page);
    await open(page, "ChildSafety case", size);
    const wrong = button(page, "This isn't harm"),
      focused = () => wrong.evaluate(el => el === document.activeElement);
    await button(page, "Show the picture").focus();
    await pressPad(page, PAD.a);
    await button(page, "Hide it").focus();
    // Down the page, then across to the side when it stands beside it.
    for (let i = 0; i < 20 && !(await focused()); i++)
      await pressPad(
        page,
        await wrong.evaluate((el, way) => {
          const to = el.getBoundingClientRect(),
            from = document.activeElement!.getBoundingClientRect();
          return to.left >= from.right ? way.right : to.top < from.top ? way.up : way.down;
        }, PAD),
      );
    await expect(wrong).toBeFocused();
    await pressPad(page, PAD.a);
    const sure = page.getByRole("dialog", { name: "Not harm?" }),
      yes = sure.getByRole("button", { name: "This isn't harm", exact: true });
    await expect(sure).toBeVisible();
    await expect(yes).toBeInViewport({ ratio: 1 });
    await pressPad(page, PAD.b);
    await expect(sure).toHaveCount(0);
    await expect(wrong).toBeFocused();
    await pressPad(page, PAD.a);
    for (let i = 0; i < 6 && !(await yes.evaluate(el => el === document.activeElement)); i++)
      await pressPad(page, PAD.down);
    await pressPad(page, PAD.a);
    await expect(room(page)).toHaveAttribute("data-state", "closed");
    expect(at.sent).toEqual([{ do: "show" }, { do: "not-harm", gone: false }]);
  });
}

test("a picture that is up is locked by the key that was seen, after one question", async ({ page }) => {
  let status = 409;
  const sent: unknown[] = [];
  await page.route("**/api/staff/child-safety", route => {
    sent.push(route.request().postDataJSON());
    return route.fulfill({ status });
  });
  await open(page, "ChildSafety put up");
  const tile = page.locator("[data-put-up]"),
    locks = tile.getByRole("button", { name: "Lock it: it could harm a child", exact: true });
  const sure = page.getByRole("dialog", { name: "Could it harm a child?" }),
    yes = sure.getByRole("button", { name: "Yes, lock it", exact: true });
  await expect(tile.locator("[data-blur=on]")).toHaveCount(2);
  await locks.last().click();
  await expect(sure).toContainText("Sample Person's banner");
  await sure.getByRole("button", { name: "Close", exact: true }).click();
  await expect(locks.last()).toBeFocused();
  expect(sent).toEqual([]);
  await locks.last().click();
  await yes.click();
  await expect(tile).toContainText("They may have changed it, or someone on staff may have locked it.");
  await expect(locks.last()).toBeFocused();
  status = 204;
  await locks.last().click();
  await yes.click();
  await expect(tile.locator("[data-locked]")).toContainText("Locked. It's first in the owner's list. Tell them now.");
  await expect(tile.locator("[data-locked]")).toBeFocused();
  // The other one is still up, and is locked on its own.
  await expect(locks).toHaveCount(1);
  const about = { account: "sample-account", kind: "banner", key: "pages/banners/0000000000000001.jpg", room: "find" };
  expect(sent).toEqual([about, about]);
});

/** The pages a person's pictures stand on, and how each says whose they are. */
const PLACES = {
  "their account": { story: "AccountPage pictures", at: { room: "find", account: "a".repeat(24) } },
  "a report on their page": { story: "PageCase pictures", at: { room: "reports", page: "fastfrog" } },
};
/** A picture on one of them, and what a press on it sent. */
async function onPage(page: Page, story = PLACES["their account"].story, size = PHONE) {
  const sent: unknown[] = [];
  await page.route("**/api/staff/child-safety", route => {
    sent.push(route.request().postDataJSON());
    return route.fulfill({ status: 204 });
  });
  await open(page, story, size);
  const tile = page.locator("[data-put-up]"),
    sure = page.getByRole("dialog", { name: "Could it harm a child?" });
  return {
    sent,
    tile,
    sure,
    lock: tile.getByRole("button", { name: "Lock it: it could harm a child", exact: true }).first(),
    yes: sure.getByRole("button", { name: "Yes, lock it", exact: true }),
  };
}

test("while the lock's card is up, nothing else on the account page takes a press", async ({ page }) => {
  const { sent, tile, sure, lock, yes } = await onPage(page),
    whyGate = page.locator("[data-why-gate]");
  const shutAway = () =>
    page
      .locator(".staff button:not(dialog *)")
      .evaluateAll(buttons => buttons.filter(one => !one.closest("[inert]")).map(one => one.textContent!.trim()));
  expect(await shutAway()).not.toEqual([]);
  await lock.click();
  await expect(sure).toBeVisible();
  expect(await shutAway()).toEqual([]);
  await sure.getByRole("button", { name: "Close", exact: true }).click();
  await expect(lock).toBeFocused();
  // And the other way round: the card that asks why shuts the pictures away.
  await whyGate.getByRole("button").first().click();
  await expect(page.locator("dialog[open]")).toBeVisible();
  await expect(tile).toHaveJSProperty("inert", true);
  await page.locator("dialog[open]").getByRole("button", { name: "Close", exact: true }).click();
  await expect(tile).toHaveJSProperty("inert", false);
  await lock.click();
  await yes.click();
  await expect(tile.locator("[data-locked=photo]")).toContainText(
    "Locked. It's first in the owner's list. Tell them now.",
  );
  await expect(tile.locator("[data-locked=photo]")).toBeFocused();
  expect(sent).toEqual([{ account: "a".repeat(24), kind: "photo", key: "photos/0000000000000001.jpg", room: "find" }]);
});

for (const [where, { story, at }] of Object.entries(PLACES))
  for (const size of SIZES)
    test(`keys and the pad lock a picture from ${where} at ${size.width}x${size.height}`, async ({ page }) => {
      await plugInPad(page);
      const { sent, tile, sure, lock, yes } = await onPage(page, story, size),
        focused = (one: typeof lock) => one.evaluate(el => el === document.activeElement);
      for (let i = 0; i < 40 && !(await focused(lock)); i++) await page.keyboard.press(tabKey(page));
      await expect(lock).toBeFocused();
      // Whole, and clear of the top row, however far down it is.
      await expect
        .poll(() =>
          lock.evaluate(el => {
            const box = el.getBoundingClientRect(),
              top = document.querySelector("header")!.getBoundingClientRect();
            return Math.max(0, Math.round(top.bottom - box.top), Math.round(box.bottom - innerHeight));
          }),
        )
        .toBe(0);
      await pressPad(page, PAD.a);
      await expect(sure).toBeVisible();
      await expect(yes).toBeInViewport({ ratio: 1 });
      await pressPad(page, PAD.b);
      await expect(sure).toHaveCount(0);
      await expect(lock).toBeFocused();
      expect(sent).toEqual([]);
      await pressPad(page, PAD.a);
      for (let i = 0; i < 6 && !(await focused(yes)); i++) await pressPad(page, PAD.down);
      await pressPad(page, PAD.a);
      await expect(tile.locator("[data-locked=photo]")).toBeFocused();
      expect(sent).toEqual([{ ...at, kind: "photo", key: "photos/0000000000000001.jpg" }]);
    });

test("a lock on a reported page takes the picture off what is shown, and asks to open the page again before anyone decides", async ({
  page,
}) => {
  const { tile, sure, lock, yes } = await onPage(page, "PageCase pictures"),
    room = page.locator('[data-staff-room="reports"]');
  const decide = room.getByRole("button", { name: "Take it down", exact: true }),
    shown = room.locator("main > .column").first().locator("img");
  await expect(shown).toHaveCount(2);
  // Each card shuts away the other's buttons.
  await lock.click();
  await expect(sure).toBeVisible();
  expect(await decide.evaluate(el => !!el.closest("[inert]"))).toBe(true);
  await sure.getByRole("button", { name: "Close", exact: true }).click();
  await expect(lock).toBeFocused();
  await decide.click();
  await expect(page.getByRole("dialog", { name: "Take this page down?" })).toBeVisible();
  await expect(tile).toHaveJSProperty("inert", true);
  await page.keyboard.press("Escape");
  await lock.click();
  await yes.click();
  await expect(tile.locator("[data-locked=photo]")).toBeFocused();
  await expect(shown).toHaveCount(1);
  await expect(room).toHaveAttribute("data-state", "changed");
  await expect(room).toContainText("This page changed. Open it again to see what's new.");
  await expect(room.getByRole("button", { name: "Open it again" })).toBeVisible();
  await expect(decide).toHaveCount(0);
  // The other picture can still be locked.
  await expect(lock).toBeEnabled();
});

test("what the case says is easy to read", async ({ page }) => {
  const low: string[] = [];
  for (const name of [
    "ChildSafety case",
    "ChildSafety case failed",
    "ChildSafety post shown",
    "ChildSafety case reported",
    "ChildSafety case closing",
    "ChildSafety case asked",
    "ChildSafety put up locked",
    "ChildSafety to report",
    "AccountPage pictures long",
    "PageCase pictures",
  ]) {
    await open(page, name, { width: 1440, height: 900 });
    const seen = await page.locator(".staff :is(p, a, dt, dd, h1, h2, label, button):visible").evaluateAll(nodes =>
      nodes.map(node => {
        const hex = (rgb: string) =>
          "#" +
          rgb
            .match(/\d+/g)!
            .slice(0, 3)
            .map(n => Number(n).toString(16).padStart(2, "0"))
            .join("");
        let under = node;
        while (getComputedStyle(under).backgroundColor === "rgba(0, 0, 0, 0)" && under.parentElement)
          under = under.parentElement;
        return {
          ink: hex(getComputedStyle(node).color),
          on: hex(getComputedStyle(under).backgroundColor),
          text: node.textContent!.trim().slice(0, 40),
        };
      }),
    );
    expect(seen.length).toBeGreaterThan(5);
    low.push(
      ...seen
        .filter(({ ink, on }) => contrast(ink, on) < MIN_CONTRAST)
        .map(({ ink, on, text }) => `${name}: ${text} ${ink} on ${on}`),
    );
  }
  expect(low).toEqual([]);
});
