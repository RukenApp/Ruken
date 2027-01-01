# Undo is gone before the test gets to it (WebKit)

- **Test:** `tests/journeys/your-turn.pw.ts:6` › `a friend's game shows in Your turn with a dot, Remove takes it away only at the server's yes, and Undo brings it back`, on WebKit computer.
- **Run:** [53062144216](https://github.com/RukenApp/Ruken/actions/runs/53062144216), journeys webkit 6/6, on main at a001d74e (2027-01-01 00:49 UTC). One failure in 438. The three full runs before it passed.
- **What it said:** the game was gone and "Nothing sent to you yet" showed, but "Removed from Your turn" wasn't there.
- **Cause:** very likely time. The line with Undo leaves by itself after four seconds (`--toast-stay`). The test took 22 seconds, ten of them waiting for that line, so it was about six seconds slower than usual before it.
- **Fix:** the test makes the line stay for a minute. How long it stays isn't what the test is about.
