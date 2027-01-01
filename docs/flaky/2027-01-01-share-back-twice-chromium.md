# A Back on the Share card does nothing (Chromium tablet)

- **Test:** `tests/journeys/feed.pw.ts` › "Share copies the game link, opens More ways and QR, and asks before sending", on the Chromium tablet.
- **Run:** [53178378658](https://github.com/RukenApp/Ruken/actions/runs/53178378658), job `journeys (chromium 2/6)`, on main at be91219f6 (2027-01-01). Nothing in that change touches the card.
- **What it said:** the press on "Sign in to send it to friends" ran out of time. In the page as it stood then, the card was still at "More ways".
- **Cause:** likely, not proven. Each step of the card comes in moving, and the test pressed Back at once. With a wait before the second Back only, the first one did nothing once in 20 tries here, on the same layout, with the card still at "QR code". A press that goes down on a moving button and comes up beside it presses nothing.
- **Fix:** the test waits until each step stands still before it presses on.
