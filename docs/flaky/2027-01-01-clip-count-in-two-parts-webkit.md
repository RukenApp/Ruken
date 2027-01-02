# A clip's count that came in two parts (WebKit phone)

- **Test:** `tests/journeys/studio/deeper-numbers.pw.ts` › "a clip that is watched and played from is counted, ...", journeys webkit 2/6.
- **Run:** [53212472098](https://github.com/RukenApp/Ruken/actions/runs/53212472098) on d27ebd869 (2027-01-01).
- **What it said:** the last count had `played` and `watched` and no `shown`.
- **Cause:** the page sends what it has every ten seconds (`src/features/feed/clip-count.ts`). Here that moment fell between the clip being shown and Play being pressed, so `shown` had gone ahead on its own. The page was right, and the test looked only at the last message.
- **Fix:** the test adds up every message about the clip.
- **Open until** the job passes on the first try in two full runs in a row.
