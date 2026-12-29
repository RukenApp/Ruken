# A clip in the feed stopped, or wouldn't start, in WebKit

Two failures on one day, both on Orbit Hop's clip, and never seen in Chromium. They may have one cause.

- First: `tests/journeys/studio/deeper-numbers.pw.ts` "a clip that is watched and played from is counted, and what brought the play is kept", WebKit tablet, `journeys (webkit 3/6)` at 07167d08 (PR 363, run [52461511904](https://github.com/RukenApp/Ruken/actions/runs/52461511904)). The clip said `playing`, then the test waited for 3.5 seconds of it and heard nothing until WebKit itself was gone (`Target page, context or browser has been closed`), about 70 seconds in. A test may take 120, so it didn't run out of time.
- Second: `tests/journeys/your-turn.pw.ts` "a friend's game shows in Your turn with a dot, ...", WebKit phone, `journeys (webkit 2/6)` at 451c6a40 (PR 363, run [52471088517](https://github.com/RukenApp/Ruken/actions/runs/52471088517)). Right after the page was loaded again the clip went from `loading` to `failed` within about two seconds, and the page said "This clip won't play". That is far less than the ten seconds the player gives a slow clip, so the video itself reported an error. The server logged none.
- Both tests passed in those same jobs in the other full run that day, with nothing the app runs changed in between. Neither PR 363 nor PR 350 changes how a clip is loaded or sent.
- Cause of the first: WebKit on Linux, not Ruken. Seen in WebKitGTK 2.52.6 (Ubuntu's own package, not the build the journeys run in): Orbit Hop's 3-second clip freezes as it starts over, at 0.67 seconds, with `readyState` 2 and no error. The feed did it 9 times out of 9. So did a page with nothing but `<video loop>`, from a server with none of our code, 5 out of 5. Without its sound the same clip played on (3 of 3), and so did one of 15 seconds with sound (3 of 3). Makers' clips are 15 to 60 seconds. In the journeys' own WebKit it is rare. Why that browser then closed isn't known.
- What the feed does with it: the player says `stalled`, then after ten seconds "This clip won't play" with Try again, as it should.
- Cause of the second: not known. It didn't come back in 520 loads of the feed in that same WebKit, 320 of them made while the clip was still on its way and some with the computer kept busy. Every answer the server gave was right.
- Neither was tried in Safari, which plays video through Apple's own player and not the one WebKit uses on Linux.
- Change so far: the first test ends its wait after three wait budgets (30 seconds) and fails with how the video stood. It asks for the same 3.5 seconds.
- Next, in a pull request of its own: give the sample clips a length that no journey has to play twice.
- If the second comes back: `ClipPlayer` gives up at a video's first error without keeping its code, so keep that first.
- Open until `journeys (webkit 2/6)` and `journeys (webkit 3/6)` pass on the first try on two pushes in a row that carry the longer clips.
