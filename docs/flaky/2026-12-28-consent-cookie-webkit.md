# The saved cookie choice: read before WebKit passed it on

- Test: `tests/journeys/consent-notice.pw.ts` "the first-visit cookie notice saves choices, preserves focus across What always stays, and gates telemetry", WebKit tablet.
- Seen: once, `journeys (webkit 2/6)` at 81a28a4c (PR 365, run [52392009287](https://github.com/RukenApp/Ruken/actions/runs/52392009287)): `rk_consent` was undefined right after Save closed the notice. Nothing in that PR touches cookies.
- Cause: most likely the lag already found for `rk_lang` in a12c6deb. The page sets the cookie, and WebKit tells the browser context a moment later. The test read it once, in between. The failure was not reproduced.
- Fix: every read in this file that follows a save now waits for the expected value, within the usual wait budget. The value asked for is the same. The read after a save that must fail still happens at once.
- A rerun of the failed job was started by mistake and cancelled. It is not counted as a pass.
- Closed 2026-12-29: `journeys (webkit 2/6)` passed on the first try on two pushes in a row that carry the fix, 2d817193 on main (run [52414893736](https://github.com/RukenApp/Ruken/actions/runs/52414893736)) and 23c08f74 for PR 362 (run [52424258133](https://github.com/RukenApp/Ruken/actions/runs/52424258133)).
