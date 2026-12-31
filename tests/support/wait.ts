// The test kit's waits (spec slice 1, criterion 12): every browser test, journey or story, waits on what the page says
// about itself (`data-state`), never on a clock, and within the one wait budget the app itself uses.
import { expect, type Locator, type Page } from "@playwright/test";
import { WAIT_BUDGET_MS } from "../../src/lib/machines/budget.ts";
import type { PrismaClient } from "./generated/prisma/client.ts";

export { WAIT_BUDGET_MS };

/** Waits until the element says it is in `state`, or in one that fits it, for at most the wait budget. */
export async function waitForState(locator: Locator, state: string | RegExp): Promise<void> {
  await expect(locator).toHaveAttribute("data-state", state, { timeout: WAIT_BUDGET_MS });
}

/**
 * Waits until the page has asked for everything it fetches ahead of a press. That waits its own turn for up to one
 * budget (src/lib/ui/ahead.ts), so on a slow machine it can come a little after one.
 */
export async function nothingAhead(page: Page): Promise<void> {
  await expect(page.locator("html[data-ahead]")).toHaveCount(0, { timeout: WAIT_BUDGET_MS * 2 });
}

/**
 * Waits until everything that moves once (a card rising) has stopped. A spinner turns for ever, so only the moves that end
 * are waited on. WebKit moves a rising card on while a script still reads its boxes, so two of its buttons can seem to overlap.
 */
export const movesHaveEnded = (page: Page): Promise<void> =>
  page.evaluate(async () => {
    // One that follows the scroll never ends by itself. It catches up with a jump as the page is next drawn.
    if (document.getAnimations().some(move => move.timeline !== document.timeline))
      await new Promise<void>(done => requestAnimationFrame(() => requestAnimationFrame(() => done())));
    const ending = document
      .getAnimations()
      .filter(
        move =>
          move.timeline === document.timeline &&
          move.playState === "running" &&
          move.effect?.getComputedTiming().endTime !== Infinity,
      );
    // Chromium may never say `finished` for a move on something hidden, or for one page following another. Its state is right.
    while (ending.some(move => move.playState === "running")) await new Promise(done => requestAnimationFrame(done));
  });

/**
 * Waits until the page has drawn its first state, its fonts are in and anything that moves once has stopped, so a picture,
 * a measure or a key press sees the page at rest.
 */
export async function pageHasSettled(page: Page, root = "[data-state]"): Promise<void> {
  await expect(page.locator(root).first()).toBeAttached({ timeout: WAIT_BUDGET_MS });
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await movesHaveEnded(page);
  await page.evaluate(
    () => new Promise<void>(done => requestAnimationFrame(() => requestAnimationFrame(() => done()))),
  );
}

/** Stops the page's own clock (`page.clock.install`), a second on, until the test moves it. It can't be stopped in the past, so
 * where a slow computer let that second go by, it is asked again. */
export const stopClock = (page: Page) =>
  expect(async () => page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000))).toPass({
    timeout: WAIT_BUDGET_MS,
  });

/** Looks again until what `look` expects is there, for what one look can miss: a page read at the turn of a five-minute mark. */
export const lookAgain = (look: () => Promise<void>) => expect(look).toPass({ timeout: WAIT_BUDGET_MS * 3 });

/** Runs `work` while no other journey holds `name`, for what the whole site has only one of. A turn may last as long as one test. */
export const inTurn = <T>(db: PrismaClient, name: string, work: () => Promise<T>): Promise<T> =>
  db.$transaction(
    async turn => {
      await turn.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${"journey:" + name}, 0))`;
      return await work();
    },
    { maxWait: WAIT_BUDGET_MS * 12, timeout: WAIT_BUDGET_MS * 12 },
  );
