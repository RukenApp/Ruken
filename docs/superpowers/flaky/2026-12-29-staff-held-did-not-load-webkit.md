# The staff Held page says it didn't load (WebKit)

- **Test:** `tests/journeys/staff/held.pw.ts:107` › `a refused picture tells its owner`, on WebKit computer.
- **Run:** [52632672140](https://github.com/RukenApp/Ruken/actions/runs/52632672140), journeys webkit 6/6, on main at 56a688f7 (2026-12-29). One failure in 418. Two full runs before it with the same or nearly the same code passed.
- **What it said:** the page showed "This didn't load" the first time the test opened it, inside a staff frame that had loaded.
- **Cause:** not known. The server logs every error it didn't expect, and it logged none then, so the page more likely failed in the browser, such as a script that never came. Nothing kept says which.
- **Fix:** none yet. If it comes back, keep the browser's own errors and the requests that failed.
