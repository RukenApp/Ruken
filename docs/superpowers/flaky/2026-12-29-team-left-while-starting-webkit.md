# A page left while it starts comes back (WebKit)

- **Test:** `tests/journeys/studio/team.pw.ts:51` › `someone starts a studio and asks a friend on, who sees its numbers and nothing else until they are made an Owner`, on WebKit computer.
- **Run:** [52573588002](https://github.com/RukenApp/Ruken/actions/runs/52573588002), journeys webkit 6/6, on #371 at 73f0f55b (2026-12-29). One failure in 412.
- **What it said:** `Navigation to /studio/team/… is interrupted by another navigation to /make/…`, the page the test was just leaving.
- **Cause:** likely, not reproduced. The test opens two missing pages one right after the other. Safari drops a page's requests as it leaves, and Kit answers a dropped request by loading that page again. `src/features/shell/leaving.ts` stops that once it hears the page go; here it may not have heard it yet.
- **Fix:** the test waits until the first page has started before it opens the second. A person who leaves that fast could still be brought back once.
