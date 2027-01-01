# A clip that doesn't play on after Back (WebKit)

- **Tests:** `tests/journeys/game-page.pw.ts` › "tapping a clip opens the bento game page ..." (computer, run [53200729442](https://github.com/RukenApp/Ruken/actions/runs/53200729442) on 507076d2d (2027-01-01)), where the clip stayed on `loading`, and `tests/journeys/translated-page.pw.ts` › "a translation that comes while the clip under the page is on screen moves nobody, ..." (sideways, run [53212472098](https://github.com/RukenApp/Ruken/actions/runs/53212472098) on d27ebd869 (2027-01-01)), where it stayed on `stalled`. Both in journeys webkit 5/6, for ten seconds after Back.
- **Cause:** not known. WebKit on Linux has failed to start or play a clip before (`2026-12-29-feed-clip-webkit.md`, `2027-01-01-clip-clock-stands-still-webkit.md`). The first didn't fail in 40 tries in CI's own WebKit. Not tried in Safari.
- **Fix:** none for the first. The second is about the clip being there and not about it playing, so it takes a stalled one too, and then passed 20 times in a row in CI's own WebKit, sideways.
- **Open until** the job passes on two pushes in a row.
