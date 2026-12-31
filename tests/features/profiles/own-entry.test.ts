import { expect, it } from "bun:test";
import { markMine, wasMine } from "../../../src/features/profiles/own-entry.ts";

const entries = (state: unknown) => ({
  state,
  writes: 0,
  replaceState(next: unknown) {
    this.state = next;
    this.writes++;
  },
});

it("remembers once that a page was theirs, and keeps what Kit wrote in the entry", () => {
  const entry = entries({ "sveltekit:metadata": { historyIndex: 7 } });
  expect(wasMine(entry)).toBe(false);
  markMine(entry);
  markMine(entry);
  expect(wasMine(entry)).toBe(true);
  expect(entry.state).toMatchObject({ "sveltekit:metadata": { historyIndex: 7 } });
  expect(entry.writes).toBe(1);
});

it("knows nothing of an entry nobody wrote in", () => {
  expect(wasMine(entries(null))).toBe(false);
});
