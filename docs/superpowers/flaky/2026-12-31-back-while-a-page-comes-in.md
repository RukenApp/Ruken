# Back changes the page without its move

- **Test:** `tests/journeys/moves.pw.ts` › `a page moves in from the side it lies on, and one that asks for less motion stays still`, which presses Back as soon as the feed's address is there.
- **Runs:** [52822843260](https://github.com/RukenApp/Ruken/actions/runs/52822843260), job `journeys (chromium 6/6)`, on 2026-12-30, and [53014665467](https://github.com/RukenApp/Ruken/actions/runs/53014665467), job `journeys (webkit 4/6)`, sideways, on main at 38fc0d9c (2026-12-31). Both on attempt one.
- **What it said:** `data-going` stayed `on` for ten seconds, with one page moved, though the address was the first page's again.
- **Cause:** a fault in the app, made to happen every time in Chromium. A page's address changes before the browser has its picture of the old page. When Back is pressed in between, Kit still says that the first page is the one being left, so `page-moves.ts` read the way back as going from that page to itself, which moves nothing. The right page came, but without its move. On a busy computer the picture takes long enough for the test to press Back in that time.
- **Fix:** `page-moves.ts` remembers the page on its way in until it is there. `Back pressed while a page still comes in moves the page back`, in the same file, holds the picture back and failed the same way before the fix.
- **Open until:** both jobs pass on two consecutive pushes.
