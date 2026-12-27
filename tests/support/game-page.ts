import { expect, type Page } from "@playwright/test";

/** Waits until a game page has put its clip under itself in the history, so that Back shows the clip. */
export const clipLiesUnder = (page: Page) =>
  expect.poll(() => page.evaluate(() => JSON.stringify(history.state))).toContain("shared");
