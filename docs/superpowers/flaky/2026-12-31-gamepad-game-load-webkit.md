# A game's page opens, but WebKit never says it finished loading

- **Test:** `tests/journeys/play-edges.pw.ts:247` › `a game that needs a gamepad asks for one first, and starts by itself once it is there`, on WebKit phone.
- **Run:** [53054378372](https://github.com/RukenApp/Ruken/actions/runs/53054378372), journeys webkit 1/6, on main at 0b8bd860 (2027-01-01 00:01 UTC). One failure in 439. The same test passed in the two full runs before it, 53046138391 (the same code on its branch) and 53041748707.
- **What it said:** the third `page.goto("/play/test-bloom")`, made while the game was running, waited two minutes for the browser's `load`. The picture of the page at the end shows it was there: "Test Bloom needs a gamepad" was open, with the focus in the card, so its scripts had run.
- **Cause:** not known. Nothing in the server's log points to a file that hung, and the page asks for no outside script with this journey's cookie choices. It can't be tried again here, because the cloud container has no WebKit.
- **Fix:** none yet. If it comes back, run it with a trace to see which file, if any, was still on its way.
