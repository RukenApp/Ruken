# A press lands before the phone app's window is in front (Android)

- **Test:** `apps/phone/android/app/src/androidTest/java/io/ruken/app/AppTest.java` › `aSecondWindowOpensOutsideAndThePageStays`, on the CI phone (Android 16).
- **Run:** [52632672140](https://github.com/RukenApp/Ruken/actions/runs/52632672140), job `phone`, on main at 56a688f7 (2026-12-29). One failure in 17.
- **What it said:** `Targeted input event injection … was not directed at a window owned by uid 10216`, at the test's own press (`tapTheMiddle`).
- **Cause:** likely, not reproduced. The page had come and its button could be read, but Android still had a window of its own on top, probably the opening screen it shows until an app has drawn. Android turned the press down, so the app never got it.
- **Fix:** the test presses again until Android takes the press, for as long as every other wait in these tests. A window that stays on top still fails it.
- **Seen beside it:** with that fix, `fullScreenOpensAndBackLeavesIt` failed once in five extra runs on a busy Mac's emulator. Android took the press, but the page never heard it. Likely the page could be read but hadn't been drawn yet, when the web view drops presses. The test now also waits until the page has been drawn.
