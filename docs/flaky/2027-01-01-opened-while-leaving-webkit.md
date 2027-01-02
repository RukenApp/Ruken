# An address opened while the last page is still on its way (WebKit)

- **Tests:** `tests/journeys/studio/use-as.pw.ts` › "a studio follows back, its team sees who did it, ..." (tablet, journeys webkit 3/6, run [53200729442](https://github.com/RukenApp/Ruken/actions/runs/53200729442) on 507076d2d (2027-01-01)), and `tests/journeys/studio/team.pw.ts` › "someone picks where they work, ..." (computer, journeys webkit 6/6, run [53212472098](https://github.com/RukenApp/Ruken/actions/runs/53212472098) on d27ebd869 (2027-01-01)). See also `2026-12-25-quebec-back-to-feed-webkit.md` and `2026-12-29-team-left-while-starting-webkit.md`.
- **What they said:** "Navigation to /me is interrupted by another navigation", and the same for `/make`.
- **Cause:** likely, not proven. Each had just pressed something that loads a page, and opened the next address before that load was over. In WebKit the first load then won. The first test didn't fail in 15 tries in CI's own WebKit.
- **Fix:** `openApp` opens the address once more when this is what the browser says. Any other fault still fails the test. The first test also waits for the page it loads again.
- **Open until** the job passes on the first try in two full runs in a row.
