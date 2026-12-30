// Versions, New version and sending a .zip, where the catalogue test cannot see: what each says, nothing cut off, one main action a screen.
import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { checkAxe } from "../journeys/inbox/check-page.ts";
import { layoutProblems } from "../support/layout.ts";
import { LAYOUTS } from "../support/phone.ts";
import { storyHasSettled, storyPath, type StoryEntry } from "./support/story.ts";

const { entries } = JSON.parse(readFileSync("storybook-static/index.json", "utf8")) as {
  entries: Record<string, StoryEntry>;
};
const stories = Object.values(entries).filter(entry => entry.title === "Studio/Versions");
/** What each story says that no other does, and the main button it has. */
const SAYS: Record<string, [says: string, main: string | null]> = {
  home: ["Players have 1.4", null],
  "home without its version": ["Send a new one, or go back", null],
  versions: ["Players have had this for 6 days · 48 MB", "Send the newest"],
  "versions sent back": ["The game stops at level 3.", "Send the newest"],
  "versions one": ["1.0 · First version", "Send the newest"],
  "versions long": ["1 year ago", "Send the newest"],
  "versions going back": ["You can go forward to 1.4 again any time.", "Go back to 1.3"],
  "versions going forward": ["You can go back to 1.3 again any time.", "Go forward to 1.4"],
  "versions went back": ["Players have 1.3 again.", "Send the newest"],
  "versions didn't go back": ["Didn't go back. Players still have 1.4.", "Send the newest"],
  "versions can't go back": ["can't have that version again without a check", "Send the newest"],
  "new version": ["Newest on GitHub, becomes 1.5", "Send it for a check"],
  "new version changing the words": ["21 of 60 letters.", "Send it for a check"],
  "new version with no words": ["Post it in What's new", "Send it for a check"],
  "new version when GitHub is quiet": ["GitHub isn't answering right now.", "Send it for a check"],
  "new version from a .zip": ["No GitHub linked.", null],
  "new version with its .zip here": ["moss-runner.zip · 48 MB", "Send it for a check"],
  "new version sending": ["Newest on GitHub", "Sending…"],
  "new version failed": ["It didn't send.", "Try again"],
  question: ["Up to 500 MB. It must start in a web browser.", null],
  "question with its .zip here": ["Sent. It starts.", "Next"],
  zip: ["or drop it here", "Pick a .zip"],
  "zip sending": ["31 MB of 48 MB", null],
  "zip opening": ["Opening it…", null],
  "zip sent": ["moss-runner.zip · 48 MB", null],
  "zip failed": ["It didn't send", "Try again"],
  "zip too big": ["It's 812 MB", null],
  "zip without index.html": ["There's no index.html in it.", null],
  "home with its versions": ["Uncensored version", null],
  picks: ["Its own files · branch classic · for everyone", "Send the newest"],
  "picks none yet": ["Players pick which one to play.", "Send the newest"],
  "picks to finish": ["Must come out 18+", "Send the newest"],
  "picks didn't load": ["Your other versions didn't load.", "Send the newest"],
  "pick to finish": ["Add its files.", null],
  "pick ready": ["It comes out 18+", "Send it for a check"],
  "pick waiting": ["Only grown-ups who have shown their age get this one.", null],
  "pick sent back": ["The game stops at the first boss.", "Send it again"],
  "pick live": ["Players got it 1 week ago.", null],
  "pick live and changed": ["Players keep what they have", "Send it for a check"],
  "pick didn't send": ["The websites your game uses changed.", "Send it for a check"],
  "pick throwing away": ["You can't undo this.", null],
  "pick add": ["Only people who have shown they're 18 or older see it.", null],
  "pick add, maker under 18": ["Only a maker 18 or older can add one for grown-ups.", null],
  "pick add failed": ["You have a version with that name already.", null],
  "pick words": ["18 of 40 letters.", "Save"],
  "pick files": ["uncensored.zip", "Save"],
  "pick ages too young": ["Yours comes out younger.", null],
};

test("every story of versions is looked at", () => {
  expect(stories.map(({ name }) => name).sort()).toEqual(Object.keys(SAYS).sort());
});

for (const story of stories)
  test(`Studio versions / ${story.name}`, async ({ page }) => {
    await page.goto(storyPath(story.id));
    await storyHasSettled(page);
    const [says, main] = SAYS[story.name]!,
      card = page.getByRole("dialog");
    await expect(page.locator("body")).toContainText(says);
    if (main)
      await expect(
        ((await card.count()) ? card : page.locator(".studio")).locator(".button.main:visible").last(),
      ).toHaveText(main);
    for (const { viewport } of Object.values(LAYOUTS)) {
      await page.setViewportSize(viewport);
      expect(await layoutProblems(page)).toEqual([]);
      expect(
        await page
          .locator(".studio :is(h1, b, .hint, .why, .says)")
          .evaluateAll(all =>
            all
              .filter(one => one.scrollWidth > one.clientWidth + 1 && getComputedStyle(one).display !== "inline")
              .map(one => one.textContent),
          ),
      ).toEqual([]);
      await checkAxe(page);
    }
  });
