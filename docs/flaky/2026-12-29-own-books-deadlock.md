# Emptying the money tests' books crossed with a page still reading them

- Test: `tests/journeys/staff/money-presses.pw.ts` "two people start a payday, and one of them stops it", Chromium phone.
- Seen: once, `journeys (chromium 2/6)` at 431bf752 (PR 350, run [52432596500](https://github.com/RukenApp/Ruken/actions/runs/52432596500)): `deadlock detected` (40P01) before the journey began.
- Cause: read from that run's Postgres log, not made again. `withOwnBooks` was emptying "User" and what points at it while the app still counted talks and reviews for a page the journey before had closed. Each held a table the other wanted, and Postgres stopped both.
- Fix: `withOwnBooks` empties the books again after a deadlock, five tries at most. Nothing of the journey itself is tried again, and any other error is thrown.
- Open until `journeys (chromium 2/6)` passes on the first try on two pushes in a row.
