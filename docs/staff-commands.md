# The command line for people who work at Ruken

`npx @ruken/cli` has these beside the ones in [its own README](../packages/ruken/README.md).

Every `staff` command asks for the six numbers in your staff app, and uses them up. Your computer's key by itself opens nothing here.
Add `--code 123456` to type them on the same line.

- `staff` shows what waits. `staff game moon-run` shows a game that waits for a check, and `staff report review <id>` a report.
- Each one ends with a short mark and the lines that decide it. The mark says which version you read: if it changed since,
  nothing happens and you read it again.
- `staff game moon-run let-in <mark>` lets a game in, once you've played it on ruken.io/staff. `staff game moon-run send-back
  <mark> files:breaks` sends it back. Add your own words after another colon: `"about:something_else:Say what you do in it."`
- `staff report game moon-run leave-up <mark>` leaves it up. `staff report review <id> take-down <mark> hateful` takes it down.
- `staff chat <id>` reads a question to Ruken, and `staff chat <id> answer <mark> "Try it again now."` answers it. One about money, the law, or somebody
  in danger or too young is answered on ruken.io/staff.

Pictures, clips and playing need a screen, so look at those on ruken.io/staff first. Anything that could harm a child, money, strikes,
appeals, and who works at Ruken are only there.
