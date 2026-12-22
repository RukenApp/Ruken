// The script a page's first load brings, in bytes compressed. The count is every built file the page asks for until it
// asks for nothing more, so it is the same on a fast and a slow load. It leaves out `__route.js`, the server's answer
// about an address, which the feed asks for only when its first page of clips was slow.
import type { Page } from "@playwright/test";
import { gzipSync } from "node:zlib";

/** The most script /feed may bring. Lower it when the feed gets smaller; never raise it. */
export const FEED_SCRIPT_LIMIT = 125 * 1024;

/** Call before the page opens; the answer waits for the page to finish. */
export function countScript(page: Page): () => Promise<number> {
  const sizes: Promise<number>[] = [];
  page.on("response", (response) => {
    if (response.request().resourceType() === "script" && new URL(response.url()).pathname.startsWith("/_app/immutable/"))
      sizes.push(response.body().then((body) => gzipSync(body).length));
  });
  return async () => {
    await page.waitForLoadState("networkidle");
    return (await Promise.all(sizes)).reduce((sum, size) => sum + size, 0);
  };
}
