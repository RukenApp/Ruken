# The page behind a stuck tab loads again (Chromium)

- **Test:** `tests/journeys/feed-edges.pw.ts:266` › `a stuck tab pressed again asks again, and leaves the page behind it alone`, on Chromium computer.
- **Run:** [52524166939](https://github.com/RukenApp/Ruken/actions/runs/52524166939), journeys chromium 5/6, on #370 at e9be9017 (2026-12-29). One failure in 412. Again on Chromium tablet, run [52750455937](https://github.com/RukenApp/Ruken/actions/runs/52750455937), journeys chromium 2/6, on main at d75aee09 (2026-12-30), one in 423.
- **What it said:** `loads` held one request, `/g/test-orbit-hop/__data.json?x-sveltekit-invalidated=0011`, where it must be empty. So the shared game's own page loaded its data again while Your turn was stuck. The feed's own address had passed all three kinds of press before it.
- **Not from #370:** that change touches no file the site or its journeys load. The test passed on `main` at 70a32764.
- **Cause:** the test's timing. Its third way to press is Fresh, then Your turn at once. At a shared game's address Fresh leaves for the feed's own, and the second press can land in the middle of that. `invalidate(() => false, true)` in `FeedScreen.svelte` then works out the game's address while the page moves on, so its data looks changed and is asked for once more. The answer is thrown away and the tab opens as it should. The next test in the file, which presses in that very moment, sends the same request every time.
- **Fix:** the test waits for the feed's address before it presses Your turn again. The next test keeps the press in the middle.
