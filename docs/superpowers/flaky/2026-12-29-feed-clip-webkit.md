# A clip in the feed stopped, or wouldn't start, in WebKit

Two failures on one day, both on Orbit Hop's clip, and never seen in Chromium. They may have one cause.

- First: `tests/journeys/studio/deeper-numbers.pw.ts` "a clip that is watched and played from is counted, and what brought the play is kept", WebKit tablet, `journeys (webkit 3/6)` at 07167d08 (PR 363, run [52461511904](https://github.com/RukenApp/Ruken/actions/runs/52461511904)). The clip said `playing`, then the test waited for 3.5 seconds of it and heard nothing until WebKit itself was gone (`Target page, context or browser has been closed`), about 70 seconds in. A test may take 120, so it didn't run out of time.
- Second: `tests/journeys/your-turn.pw.ts` "a friend's game shows in Your turn with a dot, ...", WebKit phone, `journeys (webkit 2/6)` at 451c6a40 (PR 363, run [52471088517](https://github.com/RukenApp/Ruken/actions/runs/52471088517)). Right after the page was loaded again the clip went from `loading` to `failed` within about two seconds, and the page said "This clip won't play". That is far less than the ten seconds the player gives a slow clip, so the video itself reported an error. The server logged none.
- Both tests passed in those same jobs in the other full run that day, with nothing the app runs changed in between. Neither PR 363 nor PR 350 changes how a clip is loaded or sent.
- Cause: not known. There is no WebKit in the cloud container to try it on. A guess: WebKit on Linux trips over the short clip when it asks for it again, as it does to start it over and after a reload.
- Change: the first test now ends its wait after three wait budgets (30 seconds) and fails with how the video stood (the player's state, its place, paused, seeking, ready, network, error). It asks for the same 3.5 seconds, so this isn't a fix.
- If it comes back: try it in Safari on a Mac first. `ClipPlayer` gives up at a video's first error without keeping its code, so keep that, and consider one more try before "This clip won't play".
- Open until the cause is found, or `journeys (webkit 2/6)` and `journeys (webkit 3/6)` pass on the first try on two pushes in a row.
