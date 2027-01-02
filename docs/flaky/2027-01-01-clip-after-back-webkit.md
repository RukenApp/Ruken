# A clip that stood still after Back (WebKit)

- **Test:** `tests/journeys/translated-page.pw.ts` › "a translation that comes while the clip under the page is on screen moves nobody, ..." (sideways, journeys webkit 5/6), twice in run [53212472098](https://github.com/RukenApp/Ruken/actions/runs/53212472098) on d27ebd869 (2027-01-01).
- **What it said:** the feed's clip stayed on `stalled` for ten seconds after Back from the game's page.
- **Cause:** a clip that leaves the screen is paused and sent back to its start. Here the browser dropped the clip's file before that jump ended (`readyState` went from 4 to 0) and loaded it again as it was played. The video then said `seeking` for good, with the whole clip there. In CI's own WebKit it came back in 3 of 60 and 3 of 75 tries, each time with that same order of events. It is in the app as it was before this change too. Not tried in Safari.
- **Fix:** `playClip` loads the clip afresh when it finds it in that state. With that the test passed 120 times in a row in CI's own WebKit.
- **Maybe the same:** `tests/journeys/game-page.pw.ts` › "tapping a clip opens the bento game page ..." (computer, run [53200729442](https://github.com/RukenApp/Ruken/actions/runs/53200729442)) stayed on `loading` after Back. It didn't come back in 40 tries, so that isn't known.
- **Open until** the job passes on the first try in two full runs in a row.
