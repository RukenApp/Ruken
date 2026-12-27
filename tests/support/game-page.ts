import { expect, type Page } from "@playwright/test";

/** Waits until a game page has put its clip under itself in the history, so that Back shows the clip. */
export const clipLiesUnder = (page: Page) =>
  expect.poll(() => page.evaluate(() => JSON.stringify(history.state))).toContain("shared");

/** Waits for the fan clips. They come after the page and push More from this maker down. WebKit does not hold the scroll
 *  place, so a press aimed there before would miss. */
export const fanClipsAreIn = (page: Page) =>
  expect(page.getByRole("heading", { name: "Fan clips and streams", exact: true })).toBeVisible();
