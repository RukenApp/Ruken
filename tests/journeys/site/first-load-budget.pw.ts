// The count the size limits go by, on a page made up here: it takes in script that starts late and is answered late.
import { expect, test } from "@playwright/test";
import { gzipSync } from "node:zlib";
import { countScript } from "../../support/first-load.ts";

const EARLY = "export const early = 1;", LATE = "export const late = 'fetched ahead';";
const bytes = (text: string) => gzipSync(text).length;
const js = (body: string) => ({ contentType: "text/javascript", body });

// The page is the slow one: it asks for its late script after one round of an animation, and lets the answer through after
// the next. Each round is longer than the half second with nothing new that ends the count.
const PAGE = `<!doctype html><html data-ahead><style>
    @keyframes round { to { opacity: 0.5 } }
    body { animation: round 1.5s 2 }
  </style><body><script type="module">
    import "/_app/immutable/early.js";
    document.body.addEventListener("animationiteration", () => {
      void import("/_app/immutable/late.js");
      document.documentElement.removeAttribute("data-ahead");
    });
    document.body.addEventListener("animationend", () => window.answer());
  </script></body></html>`;

test("the first load's count waits for script fetched ahead, and for its answer when that is held back", async ({ page }) => {
  const held = Promise.withResolvers<void>();
  await page.exposeFunction("answer", held.resolve);
  await page.route("**/made-up", (route) => route.fulfill({ contentType: "text/html", body: PAGE }));
  await page.route("**/_app/immutable/early.js", (route) => route.fulfill(js(EARLY)));
  await page.route("**/_app/immutable/late.js", async (route) => {
    await held.promise;
    await route.fulfill(js(LATE));
  });
  const script = countScript(page);
  await page.goto("/made-up");
  expect(await script()).toBe(bytes(EARLY) + bytes(LATE));
});
