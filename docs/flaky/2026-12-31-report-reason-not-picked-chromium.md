# A pressed reason on the report card isn't picked (Chromium phone)

- **Test:** `tests/journeys/feed-actions.pw.ts` › "reporting hides the game when an adult has turned off feed learning", on the Chromium phone.
- **Run:** [53041748707](https://github.com/RukenApp/Ruken/actions/runs/53041748707), job `journeys (chromium 1/6)`, on main at bd3ef72c (2026-12-31). The same test had passed on that change's own full run.
- **What it said:** the button "Send report" never came. In the page as it stood then, the reason "Ads" had the focus and no reason was picked, so the button still said "Pick a reason".
- **Cause:** likely, not reproduced. The test pressed as soon as the card was there, while it still rose. A press that goes down on a choice and comes up beside it gives that choice the focus and picks nothing, which is the page the run kept. Twelve tries here on a slowed browser all picked it.
- **Fix:** the test waits until the card stands still before it presses.
