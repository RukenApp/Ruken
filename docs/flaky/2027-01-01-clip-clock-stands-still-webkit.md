# WebKit says a clip plays, and its clock never starts

- **Test:** `tests/journeys/feed-comes-and-goes.pw.ts` › `the feed's clip leaves its last frame while the next page comes, and goes on from there on the way back`, on WebKit tablet.
- **Run:** [53088138213](https://github.com/RukenApp/Ruken/actions/runs/53088138213), journeys webkit 2/6, on main at 0d928d0a. It had passed in the full run of the same code on its branch, 53081556852.
- **What it said:** the clip was `playing` and its `currentTime` stayed 0 for ten seconds.
- **Tried again:** in CI's own WebKit image, started in Docker, 1 of 80 and then 2 of 150 opens. Each time the video had said `playing` and `canplaythrough`, was not paused, had all 15 seconds buffered and `readyState` 4, and sent nothing more. 19 seconds later it was the same.
- **Cause:** WebKit on Linux, as far as the page can see. Every answer a page gets from the video says that it plays, so the feed has nothing to go by. Not seen in Chromium. Not tried in Safari, which plays video through Apple's own player.
- **Fix:** the journey opens the feed once more when the clock hasn't started within the wait budget. It still fails when the second clip doesn't move. The app is unchanged.
