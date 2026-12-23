// Holds back the server's answers to one address, so a test can act while they are on their way.
import type { Page } from "@playwright/test";

export async function hold(page: Page, address: string) {
  const asked = Promise.withResolvers<void>();
  const open = Promise.withResolvers<void>();
  await page.route(address, async (route) => {
    asked.resolve();
    await open.promise;
    await route.continue();
  });
  return {
    /** Settles when the page has asked for it. */
    asked: asked.promise,
    /** Lets the answers go, and settles when `last` (this address unless said) has arrived. */
    async release(last = address) {
      const arrived = page.waitForResponse(last).then((response) => response.finished());
      open.resolve();
      await arrived;
    },
  };
}
