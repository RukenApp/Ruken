# Child safety clip: WebKit never says it can't play a picture

- Test: `tests/stories/child-safety.pw.ts` "a clip counts as seen once it plays, and a browser that can't play it says what to do".
- Seen: once, `stories (webkit 11/12)` at ecba370e (PR 325, run [51871192599](https://github.com/RukenApp/Ruken/actions/runs/51871192599)): the line that says this browser can't play it didn't come within 10 seconds. It passed at 26edbe4b and fc9bb85d, and PR 325 touches neither the test nor the page.
- Not reproduced: no WebKit in the cloud container.
- Likely cause (not proven): the test gave the player a JPEG as a clip that can't play. WebKit on Linux plays through GStreamer, which can read a JPEG, so it may start on it instead of refusing it.
- Fix: the test gives it plain text, which it has to refuse. No rerun was used.
