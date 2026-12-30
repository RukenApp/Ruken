// A question nobody answered yet, while the help chat is shut. A preview has the chat open, so no journey sees this.
import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { words } from "../../src/lib/words/gethelp/en.ts";
import { storyHasSettled, storyPath, type StoryEntry } from "./support/story.ts";

const { entries } = JSON.parse(readFileSync(join(process.cwd(), "storybook-static/index.json"), "utf8")) as {
  entries: Record<string, StoryEntry>;
};

test("while the help chat is shut, a question still waiting leads to Help", async ({ page }) => {
  const story = Object.values(entries).find(({ title, name }) => title === "GetHelp" && name === "HelpThread waiting")!;
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto(storyPath(story.id));
  await storyHasSettled(page);
  await expect(page.getByRole("link", { name: words.thread.waitingHint })).toHaveAttribute("href", "/help");
  await expect(page.getByRole("link", { name: words.thread.ask })).toHaveCount(0);
});
