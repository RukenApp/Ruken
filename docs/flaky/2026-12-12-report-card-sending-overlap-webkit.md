# ReportCard, sending: two choices overlap on WebKit, small phone

- Test: `tests/stories/catalogue.pw.ts` "Cards/Shared cards / ReportCard, sending › fits every layout, with nothing spilling or overlapping".
- Seen: once, `stories (webkit)` at 58e761e (PR 80, run 48980197910): "It's a scam or asks for passwords" and "It's someone else's game" overlap at the small phone size. The same story passed on WebKit at 315058a, and 58e761e touched neither ReportCard, ChoiceList nor Card. The other ReportCard stories, which draw the same list, passed in the same run.
- Not reproduced: no WebKit in the cloud container.
- Likely cause (not proven): the check measured while the card was still rising (`rise` in Card.svelte), the only part of a still story that moves; `storyHasSettled` waited for the state and fonts, not for that.
- Fix: `storyHasSettled` (tests/stories/support/story.ts) now also waits for every animation that ends, then two frames. No rerun was used.
- Closed 2026-12-19. All six WebKit catalogue shards passed on the first attempt on consecutive pushes to `main`, [50568041313](https://github.com/RukenApp/Ruken/actions/runs/50568041313) and [50569001088](https://github.com/RukenApp/Ruken/actions/runs/50569001088). Reopen if the failure returns.
