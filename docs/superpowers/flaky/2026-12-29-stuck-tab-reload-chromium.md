# The page behind a stuck tab loads again (Chromium)

- **Test:** `tests/journeys/feed-edges.pw.ts:266` › `a stuck tab pressed again asks again, and leaves the page behind it alone`, on Chromium computer.
- **Run:** [52524166939](https://github.com/RukenApp/Ruken/actions/runs/52524166939), journeys chromium 5/6, on #370 at e9be9017 (2026-12-29). One failure in 412.
- **What it said:** `loads` held one request, `/g/test-orbit-hop/__data.json?x-sveltekit-invalidated=0011`, where it must be empty. So the shared game's own page loaded its data again while Your turn was stuck. The feed's own address had passed all three kinds of press before it.
- **Not from #370:** that change touches no file the site or its journeys load. The test passed on `main` at 70a32764.
- **Cause:** not known. What the page can do by itself doesn't fit: the timers in `src/routes/g/[slug]/+page.svelte` run only for a game that is coming soon, just out or waiting for an age check. A second press calls `invalidate(() => false, true)` in `FeedScreen.svelte` (`go`), which should match no load, so look there first, at a game's address that shows the feed after Back.
- **Fix:** none yet. The run didn't try the test again.
