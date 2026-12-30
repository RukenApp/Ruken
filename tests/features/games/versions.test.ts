import { expect, it } from "bun:test";
import { nextLabel, versionsOf, type Sent } from "../../../src/features/games/games.ts";
import { newVersion, versionRows } from "../../../src/features/studio/studio.ts";
import { TestClock } from "../../support/test-clock.ts";

const day = (n: number) => new Date(Date.UTC(2026, 11, n));
const game = {
  state: "live" as const,
  livePullId: "c",
  pendingPullId: "e",
  pendingSince: day(20),
  ageRating: "age_12" as const,
  contentMarks: [],
} satisfies Parameters<typeof versionsOf>[0];
const sent = (pullId: string, number: number, more: Partial<Sent["sent"][number]> = {}): Sent["sent"][number] => ({
  pullId,
  number,
  name: null,
  sentAt: day(number + 1),
  goneAt: null,
  bytes: 1_500_000,
  review: null,
  ...more,
});
const back = {
  decision: "sent_back",
  decidedAt: day(21),
  parts: [{ part: "files", reason: "something_else", note: "The door is stuck." }],
} satisfies Sent["sent"][number]["review"];
const all = [sent("e", 4, { name: "A new boss" }), sent("d", 3), sent("c", 2), sent("b", 1), sent("a", 0)];
const live = (
  [
    { pullId: "c", at: day(9), ageRating: "age_12" },
    { pullId: "c", at: day(8), ageRating: "age_7" },
    { pullId: "b", at: day(5), ageRating: "age_12" },
    { pullId: "a", at: day(2), ageRating: null },
  ] as const
).map(row => ({ ...row, contentMarks: [] }));
const read = (more: object = {}, versions = all) =>
  versionsOf({ ...game, ...more }, { sent: versions, live: [...live] });

it("says of each version whether players have it, had it, never did, or it waits", () => {
  expect(read().map(({ label, state, at, ready }) => [label, state, at.getUTCDate(), ready])).toEqual([
    ["1.4", "waiting", 20, false],
    ["1.3", "unused", 4, false],
    ["1.2", "live", 8, false],
    ["1.1", "before", 5, true],
    // Nobody wrote down who the first one was rated for.
    ["1.0", "before", 2, false],
  ]);
  expect(nextLabel(read())).toBe("1.5");
  expect(nextLabel([])).toBe("1.0");
});

it("lets players have an old version again only when it was checked for their age, its files are here and the game is live", () => {
  const ready = (more: object, versions = all) =>
    read(more, versions)
      .filter(one => one.ready)
      .map(one => one.label);
  expect(ready({ ageRating: "age_16" })).toEqual(["1.1"]);
  expect(ready({ ageRating: "age_7" })).toEqual([]);
  expect(ready({ state: "taken_off" })).toEqual([]);
  expect(
    ready(
      {},
      all.map(one => ({ ...one, goneAt: day(22) })),
    ),
  ).toEqual([]);
  expect(ready({ livePullId: "b" })).toEqual(["1.2"]);
});

it("shows why a version was sent back until a newer one is sent", () => {
  const none = { pendingPullId: null, pendingSince: null },
    sentBack = [{ ...all[0]!, review: back }, ...all.slice(1)];
  expect(read(none, sentBack)[0]).toMatchObject({ state: "sentBack", at: day(21), fixes: back.parts });
  expect(read({ pendingPullId: "f" }, [sent("f", 5), ...sentBack])[1]).toMatchObject({ state: "unused", fixes: [] });
  const rows = versionRows("Moss", read(none, sentBack), new TestClock("2026-12-23T12:00:00Z"));
  expect(rows[0]).toMatchObject({ label: "1.4", name: "A new boss", size: "2 MB", days: 2, state: "sentBack" });
  expect(rows[0]!.why.join()).toContain("The door is stuck.");
  expect(newVersion("Moss", read())).toMatchObject({ live: { label: "1.2" }, next: "1.5" });
});
