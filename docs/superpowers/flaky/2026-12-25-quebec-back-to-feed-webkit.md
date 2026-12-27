# Sign-up from Quebec: the next page cuts off the way back to the feed on WebKit

- Test: `tests/journeys/accounts-signup.pw.ts` "a 13-year-old who picks Quebec only after signing up has the new account removed".
- Seen: once, `journeys (webkit 1/6)` at fc9bb85d (PR 325, run [51865250887](https://github.com/RukenApp/Ruken/actions/runs/51865250887)), phone layout: `page.goto` to `/sign-up?step=about` "is interrupted by another navigation" to `/feed`. The same test passed on WebKit at 26edbe4b, and nothing between the two touches sign-up.
- Not reproduced: no WebKit in the cloud container.
- Likely cause (not proven): the button loads `/feed` as a whole new page. The test waited only for the address, then went on while that load was still under way.
- Fix: the test waits for the load to finish and for the feed to say it is ready. No rerun was used.
