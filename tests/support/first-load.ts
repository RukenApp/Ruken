// The script a page's first load brings, in bytes compressed. The count is every built file the page asks for until half
// a second passes with no more script, so it is the same on a fast and a slow load. It leaves out `__route.js`, the server's answer
// about an address, which the feed asks for only when its first page of clips was slow.
import { expect, type Page, type Request } from "@playwright/test";
import { gzipSync } from "node:zlib";

/** The most script /feed may bring. Lower it when the feed gets smaller; never raise it. */
export const FEED_SCRIPT_LIMIT = 125 * 1024;
/** The same for the landing page. */
export const LANDING_SCRIPT_LIMIT = 105 * 1024;

const QUIET_MS = 500;

/** Call before the page opens. Ask for the answer once the page shows what it is for: a clip playing, say. */
export function countScript(page: Page): () => Promise<number> {
  const sizes: Promise<number>[] = [];
  let last = Date.now();
  const size = async (request: Request) => {
    const response = await request.response();
    if (!response) throw new Error(`No answer for ${request.url()}: ${request.failure()?.errorText}`);
    const body = await response.body();
    last = Date.now();
    return gzipSync(body).length;
  };
  page.on("request", (request) => {
    if (request.resourceType() !== "script" || !new URL(request.url()).pathname.startsWith("/_app/immutable/")) return;
    last = Date.now();
    sizes.push(size(request));
  });
  return async () => {
    // The page may have been quiet for a while already, with more to ask for now.
    last = Date.now();
    // Playwright's "networkidle" can pass before a late script is asked for, and it does not take itself back.
    await expect.poll(async () => {
      await Promise.all(sizes);
      return Date.now() - last;
    }).toBeGreaterThan(QUIET_MS);
    return (await Promise.all(sizes)).reduce((sum, size) => sum + size, 0);
  };
}
