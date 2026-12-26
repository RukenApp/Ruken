# LookAgain, too long: Tab comes before the card on WebKit

- Test: `tests/stories/catalogue.pw.ts` "Cards/Shared cards / LookAgain, too long › keys and the gamepad reach every control, with the ring showing".
- Seen: once, `stories (webkit 6/12)` at ecba370e (PR 325, run [51871192599](https://github.com/RukenApp/Ruken/actions/runs/51871192599)): "the ring is drawn" got "none". It passed at 26edbe4b and fc9bb85d, and nothing since touches the card.
- Cause: the card's code loads late in these stories. The test took the closed gamepad keyboard's state for the story's own and pressed Tab. The card then opened and took the focus, as it should, and it draws no ring. Holding that code back for 1.5 seconds gives the same result in Chromium every time.
- Fix: the catalogue waits for the ask, and for its card where the story opens one. No rerun was used.
