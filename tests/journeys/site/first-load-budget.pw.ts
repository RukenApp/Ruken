// The count the size limits go by, on a page made up here: it takes in script that starts late and is answered late.
import { expect, test } from "@playwright/test";
import { gzipSync } from "node:zlib";
import { countScript } from "../../support/first-load.ts";

const EARLY = "export const early = 1;", LATE = "export const late = 'fetched ahead';";
const bytes = (text: string) => gzipSync(text).length;
const js = (body: string) => ({ contentType: "text/javascript", body });
/** Longer than the half second with nothing new that ends the count. */
const LATE_MS = 1500;

test("the first load's count waits for script fetched ahead, and for its answer when that is held back", async ({ page }) => {
  await page.route("**/made-up", (route) => route.fulfill({ contentType: "text/html", body: `<!doctype html><html data-ahead><script type="module">
    import "/_app/immutable/early.js";
    setTimeout(() => {
      void import("/_app/immutable/late.js");
      document.documentElement.removeAttribute("data-ahead");
    }, ${LATE_MS});
  </script>` }));
  await page.route("**/_app/immutable/early.js", (route) => route.fulfill(js(EARLY)));
  await page.route("**/_app/immutable/late.js", async (route) => {
    await new Promise((done) => setTimeout(done, LATE_MS));
    await route.fulfill(js(LATE));
  });
  const script = countScript(page);
  await page.goto("/made-up");
  expect(await script()).toBe(bytes(EARLY) + bytes(LATE));
});
