import { expect, it } from "bun:test";
import { heldBack, ownPictures, refusalReason, REFUSAL_REASONS } from "../../../src/features/profiles/checks.ts";
import { words } from "../../../src/lib/words/profiles/en.ts";
import { words as staff } from "../../../src/lib/words/staff/en.ts";
import { askCheck, CHECK_BUDGET_MS, SAW_MAX, type Finding } from "../../../src/lib/server/picture-check.ts";

const noAnswer = { verdict: "unsure", sure: 0, saw: "slow" };

it("reads no check and a shown one as nothing to say, and a check left open as held", () => {
  expect(heldBack(undefined)).toBeNull();
  expect((["shown", "checking", "held", "refused"] as const).map(state => heldBack({ state, why: "copied" }))).toEqual([
    null,
    { state: "held" },
    { state: "held" },
    { state: "refused", reason: "copied" },
  ]);
});

it("has words for every reason a person can give, and reads an unknown one as other", () => {
  expect(Object.keys(staff.held.reasons)).toEqual([...REFUSAL_REASONS]);
  for (const reasons of [words.checks.pictureReasons, words.checks.linkReasons])
    expect(Object.keys(reasons)).toEqual([...REFUSAL_REASONS]);
  expect(["copied", "seeded", null].map(refusalReason)).toEqual(["copied", "other", "other"]);
});

it("shows the owner the new picture while it waits, and the old one once it is refused", () => {
  const up = { photo: "/media/old", banner: null };
  expect(
    ownPictures(up, {
      photo: { key: "new", check: { state: "held" } },
      banner: { key: "b", check: { state: "refused", reason: "other" } },
    }),
  ).toEqual({
    photo: "/media/new",
    banner: null,
    checks: { photo: { state: "held" }, banner: { state: "refused", reason: "other" } },
  });
  expect(ownPictures(up, { photo: null, banner: null })).toEqual({ ...up, checks: { photo: null, banner: null } });
});

it("passes on a real answer and reads a throw or a wrong shape as unsure", async () => {
  const fine: Finding = { verdict: "fine", sure: 97, saw: "" };
  expect(await askCheck(async () => fine)).toEqual(fine);
  // @ts-expect-error A check that costs money goes through `setAside`, so it doesn't fit here.
  expect(await askCheck(async () => ({ ...fine, costMicros: 12 }))).toEqual(fine);
  expect(
    await askCheck(async () => {
      throw new Error("down");
    }),
  ).toEqual(noAnswer as Finding);
  expect(
    await askCheck(() => {
      throw new Error("down at once");
    }),
  ).toEqual(noAnswer as Finding);
  for (const wrong of [
    null,
    {},
    { ...fine, verdict: "yes" },
    { ...fine, sure: 101 },
    { ...fine, sure: 0.5 },
    { ...fine, saw: undefined },
    { ...fine, saw: null },
    { ...fine, saw: 7 },
    { ...fine, saw: { words: "a" } },
  ]) {
    expect(await askCheck(async () => wrong as Finding)).toEqual(noAnswer as Finding);
  }
});

it("keeps what a check saw as Postgres can: no NUL, no half character, and at most 8,000", async () => {
  const saw = async (text: string) => (await askCheck(async () => ({ verdict: "no", sure: 1, saw: text }))).saw;
  expect(SAW_MAX).toBe(8_000);
  expect(await saw("a\0b\0")).toBe("ab");
  expect(await saw("a\ud83d")).toBe("a\ufffd");
  expect(await saw("a".repeat(8_001))).toBe("a".repeat(8_000));
  // Postgres counts one, JavaScript two.
  expect(await saw("😀".repeat(8_001))).toBe("😀".repeat(8_000));
});

it("stops waiting at 5 seconds, ignores the late answer and leaves no timer behind", async () => {
  const timers = new Map<number, () => void>();
  let next = 0;
  const clock = {
    setTimeout(run: () => void, ms: number) {
      expect(ms).toBe(CHECK_BUDGET_MS);
      timers.set(++next, run);
      return next;
    },
    clearTimeout(id: unknown) {
      timers.delete(id as number);
    },
  };
  expect(CHECK_BUDGET_MS).toBe(5_000);
  let late: (found: Finding) => void = () => {};
  const asked = askCheck(
    () =>
      new Promise<Finding>(resolve => {
        late = resolve;
      }),
    clock,
  );
  timers.get(1)!();
  late({ verdict: "fine", sure: 97, saw: "" });
  expect(await asked).toEqual(noAnswer as Finding);
  await askCheck(async () => ({ verdict: "fine", sure: 97, saw: "" }), clock);
  expect(timers.size).toBe(0);
});
