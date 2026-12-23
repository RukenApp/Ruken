# Slice 8 retrospective

- Slice: 8, Staff. Judged at `main` 3bde826e, 2026-12-23. The full run on #284, the last piece, passed all 30 jobs before it merged.
- Written by the session that split, joined and landed the later pieces, from the pull requests, the review notes and the walk. It did not see the early units being built.
- Outcome: every unit is merged and no outside service is switched on. The [walk](2026-12-23-slice-8-e2e-walk.md) found 5 Important and 8 Minor problems. None is fixed yet. The design round and the owner's own walk are still open.

## Loops and lessons

### 1. Pieces were too big, so landing them became its own job
- What: several units came to 2,000 to 5,000 changed lines (#266, #272, #238, #278). Some were split and stacked while landing, and then each merge below meant joining the rest again.
- Lesson: split before building, at about 1,000 lines. Splitting afterwards costs a round of joins and full runs for every layer.

### 2. Misses called "timing" were real faults
- What: focus tests that failed now and then in WebKit were first read as slow machines. The page really did drop the focus while its styles were still loading (#284). #240, #246, #252 and #262 fixed other focus faults that also showed in WebKit.
- Why it hid: the page tests run in Storybook, where the styles are already there.
- Lesson: don't call a miss load or timing without proof. Reproduce it with the page slowed down first.

### 3. Old words stayed behind in journeys
- What: a wording change passed its own tests, then failed the full run on one journey line nobody had searched for.
- Lesson: when words change, search every test for the old words and run each file that has them, before pushing.

### 4. Journeys that share a room disturb each other
- What: staff rooms list everyone's work, so journeys running at once saw each other's rows, people and phone numbers (#228, #261).
- Lesson: a journey in a shared room makes its own people and looks only for its own rows.

### 5. Reviews passed each room, and the walk found what lies between them
- What: titles that never change, Back going to the wrong room, a count that opens a list without saying which, and two rooms that disagree about what waits. Each room is fine alone. It is the same lesson as Slice 1's: reviewers read the diff, not the whole site.
- Lesson: when a slice adds several rooms, someone walks from one to the next halfway through, not only at the end.

### 6. The test stopped just short of the mistake
- What: `waited()` says "yesterday" for anything 24 to 48 hours old. Its test tries 1 hour and 2 days, both right. The walk caught it because the date stood next to the word.
- Lesson: test words about days with a time just after midnight and one from two calendar days ago.

### 7. One Mac for everything
- What: browser tests queued behind each other for much of the last day. A shared queue and full runs on GitHub helped.
- Lesson: push and let GitHub run the full set. Keep the Mac for the few files a change touches.

## Flakes

`docs/superpowers/flaky/` has no new record from this slice. The misses met while landing it were traced to causes and fixed, in the code or in the test.

## Pruning

Nothing removed. The rules proposed below replace no line that exists today.

## Proposed rule changes (the owner's yes, in their own pull request)

1. REVIEW.md: "A new page has its own title, one main heading, and a Back that returns to where the person came from."
2. REVIEW.md: "A screen that asks for a decision shows the thing being decided, or opens it."
3. REVIEW.md: "A number that says something waits opens a place that shows which."
4. AGENTS.md: "When words change, search all tests for the old words and run every file that has them."
5. AGENTS.md: "A test that fails now and then is a fault until someone proves otherwise. Write the proof in the fix."

## Left for the slice end

- The design round.
- The owner's own walk.
- A walk in real Safari, on a real phone and with a real gamepad, and axe on the staff rooms.
- The fixes for F1 to F13, once they are ranked and agreed.
