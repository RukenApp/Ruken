# A press on someone under "The team" goes nowhere

- **Test:** `tests/journeys/studio/team.pw.ts` › `someone starts a studio and asks a friend on, who sees its numbers and nothing else until they are made an Owner`, on WebKit tablet.
- **Run:** [53168437285](https://github.com/RukenApp/Ruken/actions/runs/53168437285), journeys webkit 3/6, on PR 418 at 2bcb02384 (2027-01-01), attempt one. It passed on attempt two.
- **What it said:** the press on Mia was made, but the address stayed the studio's for ten seconds. The page had felt the finger go down, and no line said that a page was on its way.
- **Cause:** a fault in the app, made to happen every time in Chromium and WebKit. The Reposts list above the team comes after the page does. Until then three big shapes stood in for it, one above the other, and when the list came the team moved up by 1,000 px on a tablet. When that falls between the finger going down and coming up, the press ends on something else and opens nothing. Holding the list back until the finger is down leaves the same page as in the failed run. Whether that is what happened in that run can't be read from what it kept.
- **Fix:** the shapes stand side by side, as `Skeleton.svelte` always meant them to, so the team moves by about 120 px. A rule for one shape also matched the box around them. `tests/stories/member-page.pw.ts` checks it on all four layouts. The list still moves what is below it a little, so the journey waits for it before it presses.
- **Open until:** the job passes on the first try in two consecutive full runs.
