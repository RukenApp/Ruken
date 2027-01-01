# A game's page opens, but WebKit never says it finished loading

- **Test:** `tests/journeys/play-edges.pw.ts:247` › `a game that needs a gamepad asks for one first, and starts by itself once it is there`, on WebKit phone.
- **Run:** [53054378372](https://github.com/RukenApp/Ruken/actions/runs/53054378372), journeys webkit 1/6, on main at 0b8bd860 (2027-01-01 00:01 UTC). One failure in 439. The same test passed in the two full runs before it, 53046138391 (the same code on its branch) and 53041748707.
- **What it said:** the third `page.goto("/play/test-bloom")`, made while the game was running, waited two minutes for the browser's `load`. The picture of the page at the end shows it was there: "Test Bloom needs a gamepad" was open, with the focus in the card, so its scripts had run.
- **Again:** [53074023927](https://github.com/RukenApp/Ruken/actions/runs/53074023927), journeys webkit 1/6, at the same line.
- **Cause:** the clip on the card of a game that is getting ready. A clip that has begun keeps the browser from saying `load` until its first picture is there, and WebKit on Linux sometimes stalls on a clip, or drops it when the card goes. In CI's own WebKit image, started in Docker, it happened 4 times in 60. With every clip held back it happens each time. It is a real fault too: with a slow clip, the browser went on showing that the page was loading.
- **Fix:** the card shows the clip's picture, and begins the clip once the page is in (`GameLoadingCard.svelte`), as Home does. The same journey and a new one, which holds the clips back, then passed 50 times each.
