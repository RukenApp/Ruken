// The script a page's first load brings, in bytes compressed. The count is every built file the page asks for until half
// a second passes with no more of them, so it is the same on a fast and a slow load. It leaves out `__route.js`, the server's answer
// about an address, which the feed asks for only when its first page of clips was slow.
import { expect, type Page, type Request, type Response } from "@playwright/test";
import { gzipSync } from "node:zlib";
import { WAIT_BUDGET_MS } from "./wait.ts";

/** The most script /feed may bring. Lower it when the feed gets smaller; never raise it. */
export const FEED_SCRIPT_LIMIT = 125 * 1024;
/** The same for Home. */
export const HOME_SCRIPT_LIMIT = 105 * 1024;

const QUIET_MS = 500;
const isScript = (request: Request) =>
  request.resourceType() === "script" && new URL(request.url()).pathname.startsWith("/_app/immutable/");

/** Call before the page opens. Ask for the answer once the page shows what it is for: a clip playing, say. */
export const countScript = (page: Page) => count(page, isScript, async (response) => gzipSync(await response.body()).length);

const TEXT = /^(text\/|image\/svg|application\/(json|javascript|manifest))/;
/**
 * Everything the page's first load brings but video, in bytes. Words, styles, script and drawings are counted
 * compressed, as ruken.io sends them. Pictures and fonts are compressed already.
 */
export const countWeight = (page: Page) => count(page, (request) => !new URL(request.url()).pathname.endsWith(".mp4"), async (response) => {
  const body = await response.body();
  return TEXT.test(response.headers()["content-type"] ?? "") ? gzipSync(body).length : body.length;
});

function count(page: Page, counts: (request: Request) => boolean, weigh: (response: Response) => Promise<number>): () => Promise<number> {
  const sizes: Promise<number>[] = [];
  let last = Date.now();
  const size = async (request: Request) => {
    const response = await request.response();
    if (!response) throw new Error(`No answer for ${request.url()}: ${request.failure()?.errorText}`);
    const bytes = await weigh(response);
    last = Date.now();
    return bytes;
  };
  const see = (request: Request) => {
    if (!counts(request)) return;
    last = Date.now();
    sizes.push(size(request));
  };
  page.on("request", see);
  return async () => {
    // What is fetched ahead waits its turn for longer than the quiet half second (src/lib/ui/ahead.ts), and it counts too.
    await expect(page.locator("html[data-ahead]")).toHaveCount(0, { timeout: WAIT_BUDGET_MS * 2 });
    // The page may have been quiet for a while already, with more to ask for now.
    last = Date.now();
    let total = 0;
    // Playwright's "networkidle" can pass before a late script is asked for, and it does not take itself back.
    await expect.poll(async () => {
      total = (await Promise.all(sizes)).reduce((sum, bytes) => sum + bytes, 0);
      const quiet = Date.now() - last > QUIET_MS;
      // The first load is over, and every request in it is counted. What the page asks for after this is not part of it.
      if (quiet) page.off("request", see);
      return quiet;
    }).toBe(true);
    return total;
  };
}
