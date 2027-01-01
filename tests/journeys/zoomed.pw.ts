// A 1280x1024 screen at 400% leaves 320x256 to draw in (WCAG 2.2, 1.4.10). Pages take their upright phone shape there,
// so no word is broken over lines and nothing runs off the side. The feed is not here: a clip fills the window, whatever its size.
import { expect, test, type Page } from "@playwright/test";
import { layoutProblems } from "../support/layout.ts";
import { openApp } from "../support/phone.ts";

test.use({ viewport: { width: 320, height: 256 } });
test.skip(({ browserName }) => browserName !== "chromium", "one engine is enough for a media query");

/** The words of a heading or a button that are drawn over more than one line. A long name may break; a short word never. */
const broken = (page: Page) =>
  page.evaluate(() => {
    const found = new Set<string>();
    for (const el of document.querySelectorAll("h1, h2, h3, button, a, strong")) {
      if (!el.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
      const texts = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      for (let node = texts.nextNode(); node; node = texts.nextNode())
        for (const { 0: word, index } of node.textContent!.matchAll(/[\p{L}\p{N}]+/gu)) {
          // Words only a screen reader says have a box of one pixel.
          if (node.parentElement!.getBoundingClientRect().width < 4) continue;
          const range = document.createRange();
          range.setStart(node, index);
          range.setEnd(node, index + word.length);
          const lines = new Set([...range.getClientRects()].map(({ top }) => Math.round(top)));
          if (word.length < 14 && lines.size > 1) found.add(word);
        }
    }
    return [...found];
  });

test("pages still read at 400% zoom", async ({ page }) => {
  for (const path of ["/", "/join", "/sign-in", "/sign-up", "/help", "/g/test-orbit-hop", "/search"]) {
    await openApp(page, path);
    expect.soft(await broken(page), path).toEqual([]);
    expect.soft(await layoutProblems(page), path).toEqual([]);
  }
});
