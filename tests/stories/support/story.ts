// Opening one story of the built catalogue the way the catalogue test needs it: the story alone in its frame, its
// fonts in, and its root's `data-state` written. Tests wait on that, never on a clock (spec sections 8 and 11).
import { expect, type Page } from "@playwright/test";

export interface StoryEntry {
  id: string;
  title: string;
  name: string;
  type: string;
  tags?: string[];
}

/** The address of one story on its own, without Storybook's frame round it. */
export function storyPath(id: string): string {
  return `/iframe.html?id=${encodeURIComponent(id)}&viewMode=story`;
}

/** Waits until the story has drawn its state, its fonts are in and anything that moves once (a card rising) has stopped. */
export async function storyHasSettled(page: Page): Promise<void> {
  await expect(page.locator("#storybook-root [data-state]").first()).toBeAttached();
  await page.evaluate(async () => {
    await document.fonts.ready;
    // A card rises as it opens: boxes measured mid-rise are not where they rest. A spinner turns for ever, so only
    // the moves that end are waited on.
    const ending = document.getAnimations().filter((move) => move.effect?.getComputedTiming().endTime !== Infinity);
    await Promise.all(ending.map((move) => move.finished.catch(() => undefined)));
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  });
}

/**
 * The key that moves the focus to the next control. WebKit on a Mac follows Safari: Tab alone stops only at fields
 * unless the person has turned on keyboard navigation, and Option-Tab reaches every control.
 */
export function tabKey(page: Page): string {
  return page.context().browser()?.browserType().name() === "webkit" && process.platform === "darwin" ? "Alt+Tab" : "Tab";
}
