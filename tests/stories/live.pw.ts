// Blocks that follow a real machine, not a held `now`: the clip player runs its 3 second clip to the end and plays it
// again, and every pay button on the Buy card moves the real Payment machine (components.md section 9).
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { storyHasSettled, storyPath, type StoryEntry } from "./support/story.ts";
import { waitForState } from "../support/wait.ts";

const entries = Object.values(
  (JSON.parse(readFileSync(join(process.cwd(), "storybook-static/index.json"), "utf8")) as { entries: Record<string, StoryEntry> })
    .entries,
);

async function open(page: Page, name: string): Promise<void> {
  const story = entries.find((entry) => entry.type === "story" && entry.name === name);
  if (story === undefined) throw new Error(`No story named "${name}"`);
  await page.goto(storyPath(story.id));
  await storyHasSettled(page);
}

test("a clip that ended plays again after Watch again, and says so", async ({ page }) => {
  await open(page, "ClipPlayer, running for real");
  const clip = page.locator("#storybook-root .clip");
  await waitForState(clip, "ended");
  await page.getByRole("button", { name: "Watch again" }).click();
  await expect(clip).toHaveAttribute("data-state", "playing");
  await expect(page.getByRole("button", { name: "Watch again" })).toHaveCount(0);
  expect(await page.locator("#storybook-root video").evaluate((video: HTMLVideoElement) => video.paused)).toBe(false);
});

for (const [button, state, how, saved] of [
  ["Apple Pay", "paying", "apple", undefined],
  ["Google Pay", "paying", "google", undefined],
  ["Add a card", "formLoading", "", undefined],
  ["Pay with crypto", "walletPick", "", undefined],
  ["Pay $2.99", "formLoading", "", undefined],
  ["Pay $2.99", "paying", "saved", "Visa ending 4242"],
] as const)
  test(`on the Buy card, ${button}${saved ? " with a saved card" : ""} moves the machine to ${state}`, async ({ page }) => {
    await open(page, saved ? "BuyCard, driven by the machine, with a saved card" : "BuyCard, driven by the machine");
    await page.getByRole("button", { name: button, exact: true }).click();
    const demo = page.locator("#storybook-root .demo");
    await expect(demo).toHaveAttribute("data-machine", state);
    await expect(demo).toHaveAttribute("data-how", how);
    await expect(page.locator("#storybook-root .buy")).toHaveAttribute("data-state", state);
  });
