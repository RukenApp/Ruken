# A look at the next page finds the one before (WebKit)

- **Test:** `tests/journeys/people/checks.pw.ts:42` › `a new picture says it is being checked, and visitors keep seeing the old one`, on WebKit phone.
- **Run:** [52792135515](https://github.com/RukenApp/Ruken/actions/runs/52792135515), journeys webkit 1/6, on main (2026-12-30).
- **What it said:** two "Being checked" links where the banner's page has one line. Both are on the page the test had just left.
- **Cause:** read from the log, not reproduced. Since pages move (#387), the address changes about 50 ms before the page does, and the test looked in between. Two matches fail at once, so nothing waited for the new page.
- **Fix:** the test first waits for the button that only the new page has.
