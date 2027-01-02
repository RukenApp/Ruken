# A late answer that the page had stopped waiting for (WebKit computer)

- **Test:** `tests/journeys/creators/feed.pw.ts` › "a late answer leaves the current game and the next one in place".
- **Run:** [53200729442](https://github.com/RukenApp/Ruken/actions/runs/53200729442) on 507076d2d (2027-01-01), journeys webkit 5/6, second attempt.
- **What it said:** it waited for an answer that never came.
- **Cause:** the page gives up on that question after ten seconds, and on that machine the test took about 15 before it let the answer go. With an eleven second wait put in there it fails the same way every time.
- **Fix:** in this test the page waits longer.
- **Open until** the job passes on the first try in two full runs in a row.
