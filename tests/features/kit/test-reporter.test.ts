import { expect, it } from "bun:test";
import { createTestReporter } from "../../../src/features/kit/kit.browser.ts";
import type { GameNote } from "../../../src/features/play/play.browser.ts";

it("shows a maker's test each achievement once, says that it's a test, and says nothing of a code they never listed", () => {
  const notes: GameNote[] = [],
    start = createTestReporter([
      { code: "first", title: "First fern" },
      { code: "dry-feet", title: "Dry feet" },
    ]);
  const play = start({ id: "play", token: "secret" }, note => notes.push(note));
  for (const code of ["first", "first", "never-listed", "dry-feet"]) play.earn(code);
  const first = { kind: "achievement", title: "First fern", percent: null, test: true } as const;
  expect(notes).toEqual([first, { ...first, title: "Dry feet" }]);
  // The next play starts with none earned.
  start({ id: "next", token: "secret" }, note => notes.push(note)).earn("first");
  expect(notes).toHaveLength(3);
});
