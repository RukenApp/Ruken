import { expect, it } from "bun:test";
import { contentTopics } from "../../../src/features/games/content.ts";
import { words } from "../../../src/lib/words/maker/en.ts";

const none = {
  fighting: "none",
  scary: "none",
  language: "none",
  drugs: "none",
  nudity: "none",
  gambling: "none",
  jokes: "none",
  lootBoxes: "none",
};

it("names what is in a game, in the order it is asked, and nothing its maker said no to", () => {
  const { topics } = words.content;
  expect(contentTopics({ ...none, language: "mild", fighting: "cartoon" })).toEqual([topics.fighting, topics.language]);
  expect(contentTopics(none)).toEqual([]);
});

it("names nothing for answers that aren't there, or that are about something else", () => {
  expect(contentTopics(null)).toEqual([]);
  expect(contentTopics({ rightAway: true })).toEqual([]);
});
