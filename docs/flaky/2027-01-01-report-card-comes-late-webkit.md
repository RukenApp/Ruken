# GamePageScreen report failed: a tap presses nothing on WebKit

- **Test:** `tests/stories/catalogue.pw.ts` › "Games/Game page / GamePageScreen report failed › a tap on a phone presses it, with no ring".
- **Run:** [53161348898](https://github.com/RukenApp/Ruken/actions/runs/53161348898), job `stories (webkit 6/12)`, on PR 418 at 961cd129e. It had passed on main at fbdac4c03, and nothing since touches the card's words or its opening.
- **What it said:** "the tap pressed nothing". In the page as it stood then, the report card was open.
- **Cause:** the card's code loads late in these stories. The test chose a button on the page behind and listened to it, then the card opened, and the tap went to the card's first button. The tap itself wasn't reproduced. Holding that code back for 300 or 1,200 ms makes the gamepad test of all six stories fail in Chromium every time, for the same reason.
- **Fix:** the catalogue waits for the card in these six stories, as it does for other late cards. With the code held back for 1,200 ms all 74 checks then pass. No rerun was used.
