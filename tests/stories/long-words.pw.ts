// Every story in the made-up long language (.storybook/long-words.ts; plan, Slice 11.6 D): with every word as long as
// another language can make it, nothing spills, overlaps or is cut that isn't in English too. Chromium alone: the
// catalogue test walks both browsers, and this asks only whether the words fit.
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { layoutProblems, wordsBroken, wordsThatDontFit } from "../support/layout.ts";
import { storyHasSettled, storyPath, type StoryEntry } from "./support/story.ts";

const SIZES = [
  { width: 360, height: 640 },
  { width: 844, height: 390 },
  { width: 820, height: 1180 },
  { width: 1440, height: 900 },
];
const TOGETHER = 6;
// By hand, with STORYBOOK_LANGUAGE=ja for the catalogue's build and for this, they are in a language Ruken has.
const OTHER = process.env.STORYBOOK_LANGUAGE ? "&in" : "&long";
const { entries } = JSON.parse(readFileSync(join(process.cwd(), "storybook-static/index.json"), "utf8")) as {
  entries: Record<string, StoryEntry>;
};
// The staff rooms and the legal pages are in English in every language.
const stories = Object.values(entries).filter(
  ({ type, title }) => type === "story" && !/^Staff|^Pages\/Legal/.test(title),
);

async function problems(page: Page, story: StoryEntry, long: boolean) {
  await page.setViewportSize(SIZES[0]!);
  await page.goto(storyPath(story.id) + (long ? OTHER : ""));
  const found: string[][] = [];
  for (const size of SIZES) {
    await page.setViewportSize(size);
    await storyHasSettled(page);
    found.push([
      ...(await layoutProblems(page)),
      ...(await wordsThatDontFit(page)),
      ...(OTHER === "&in" ? await wordsBroken(page) : []),
    ]);
  }
  return found;
}

// What English has wrong too, by kind: a new fault of another kind isn't hidden by it.
const kind = (problem: string) =>
  /px wide|spills past|overlap$|cut short|out of its button|past the screen|over each other|broken in half/.exec(
    problem,
  )?.[0];
const worse = (long: string[], english: string[]) =>
  long.some(
    one =>
      long.filter(other => kind(other) === kind(one)).length >
      english.filter(other => kind(other) === kind(one)).length,
  );

// One page walks several stories: a new one for each would fetch the catalogue again every time.
for (let at = 0; at < stories.length; at += TOGETHER) {
  const some = stories.slice(at, at + TOGETHER);
  test(`${some[0]!.title} / ${some[0]!.name}, and up to ${TOGETHER - 1} after it`, async ({ page }) => {
    for (const story of some) {
      const long = await problems(page, story, true);
      if (!long.flat().length) continue;
      const english = await problems(page, story, false);
      for (const [i, { width, height }] of SIZES.entries())
        if (worse(long[i]!, english[i]!))
          expect
            .soft(
              long[i],
              `${story.title} / ${story.name} at ${width}x${height}, where English has ${english[i]!.length}`,
            )
            .toEqual([]);
    }
  });
}
