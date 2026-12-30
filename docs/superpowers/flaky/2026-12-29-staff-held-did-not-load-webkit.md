# The staff Held page says it didn't load (WebKit)

- **Test:** `tests/journeys/staff/held.pw.ts:107` › `a refused picture tells its owner`, on WebKit computer.
- **Run:** [52632672140](https://github.com/RukenApp/Ruken/actions/runs/52632672140), journeys webkit 6/6, on main at 56a688f7 (2026-12-29). One failure in 418. Two full runs before it with the same or nearly the same code passed.
- **What it said:** the page showed "This didn't load" the first time the test opened it, inside a staff frame that had loaded.
- **Cause:** a real fault, which staff could meet in any browser. Held reads what is still being checked and what is held at the same time. A picture whose check answered in between was in both lists, and the page can't draw one row twice, so it failed in the browser and the server logged nothing. Listing a row twice on purpose gives the same page.
- **Fix:** #386 lists it once, as held. `tests/features/staff/held.pg.ts` has the check answer between the two reads.
