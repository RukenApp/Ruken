# Tab under the menu on WebKit

- Test: `tests/stories/drawn-shapes.pw.ts` › `Tab never stops under the menu or the row at the top of a profile`.
- Run: 52488343295, stories (webkit 11/12), on a89536e2 (2026-12-29). The first Tab stop below the fold, "Game library", was measured under the menu. It passed in the runs before it, and 30 times out of 30 on Chromium.
- Cause: not proven. Most likely the test measured between the key and WebKit's scroll to what it reached: the control has a scroll margin that keeps it clear of the menu, and nothing about the page changed in that commit.
- Fix: the test waits until the page has stopped scrolling before it looks. What it asks for is the same.
