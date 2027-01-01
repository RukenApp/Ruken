# Flaky tests

Keep one file per flake. Record the test, the run, the cause and the fix. Close the record after the affected job passes on the first try in two consecutive full runs, on a branch or on main. A push to main that skips its tests, because they already passed on the same files, is not a run of them. Keep the evidence here in case the failure returns.

## Slice 6 audit through 37c955c

The audit starts on December 12, 2026. It includes failed attempts even when a later attempt passed. Only first-attempt successes count toward the 20 green pushes needed for the switch.

| CI push runs on main | Failure | Outcome |
| --- | --- | --- |
| 49997547691, 50029809406 (both attempts), 50369230991 | WebKit catalogue jobs could not acquire hosted Mac runners. One job in 50369230991 hit the job limit during Node setup. | The affected shards never ran tests. |
| 50324458123, 50362752930, 50372359888, 50380359932, 50394669340, 50402938356 | Hosted Mac runners were unavailable for WebKit jobs on attempt one. | Attempt two passed. |
| 50420470377 | Leaving during pagination saved the loading row as the current clip. Back restored a failed prefetch. | #120 clamps the saved and restored index to a loaded clip. |
| 50449612473, 50450782312, 50451131368, 50452850756 | Fresh's viewport check assumed the shuffled first clip always covered the screen. Landscape can show a contained portrait clip. | #131 checks both fits with known games. |
| 50451131368 | Four Postgres hooks exceeded five seconds in media, changed-hands, sign-in-guards and parent-asks. | No assertion failed. The log does not establish why the hooks slowed down. Subsequent pushes passed without a longer wait. |
| 50476250644 | Docker's connection reset during the image pull for Chromium journeys 6/6. | No test started on that shard. |
| 50484149563 | Share's More ways opened native sharing instead of the app panel. | #144 restored the panel. |
| 50512485645 | Feed keyboard navigation, Fresh prefetch, the bento game page and signed-out checkout assumed a released first game or exactly six games. Wishlist and live studio fixtures broke those assumptions. | #146 selects released seeds, retires studio games and checks the actual round boundary. |
| 50546818037 (attempt one) | The media viewer lost Share focus on WebKit. The Your turn removed story's gamepad walk reached the end panel. | #153 restores focus and keeps the walk on clips. |
| 50546818037 (attempt two), 50556084248, 50556090914, 50556097592, 50556785364 | Your turn used PageDown before hydration or clicked Back to Fresh while scrolling. | #156 waits for ready and the end of movement. |
| 50556090914 | The Followed unfollowed story lost gamepad focus as a slide settled between focusing a control and pressing the pad. | #156 performs both in one browser task. |
| 50570011460, 50575352994, 50577247670 | The bento game page matched both “About” and “Talk about it”. | #161 matches the exact heading. |
| 50577247670 | The WebKit tablet invite-link journey lost the Stop confirmation. With mutual friends present, refreshing the friend list remounted the whole room and dismissed the toast. | Unit F updates invitation availability from the returned room and tests that a stopped friend can be invited again. |
| 50579506086 | On Chromium tablet, Sign in from Report stayed on the game page. A late route lookup could put the shared game back over the next page. | Resolve the game address before changing history and discard pending work on departure. Journeys hold the lookup through Sign in and All reviews and check browser Back reveals the clip. |
| 50591183466 | Chromium tablet timed out waiting for the new talk form in `talks.pw.ts:13`. A shallow game history update finished resolving after Start a talk began loading and displaced that navigation. | Check that preparation still owns the page when Kit reads the shallow state. The journey holds the cached route import until the talk form request starts. |
| 51140152352 | On WebKit tablet, `feed-followed.pw.ts:28` scrolled Followed to its end but the tab stayed `ready`. The server's page already says `ready`, so the scroll landed before the script did, and the pager's first run put it back to the first clip. A person's early swipe was undone the same way. | The pager's first run keeps the place it finds. A journey holds the scripts back, swipes, then lets them go. |
| 52194427917 (attempt one) | On Chromium sideways, `search.pw.ts` pressed the browser's Back as soon as the game page said `ready`, a moment before the page had put its clip under itself in the history. Back went straight to Search, as it should then, and the journey waited for the clip. | The journey waits for the clip to be there (`clipLiesUnder`) before it goes back. |
