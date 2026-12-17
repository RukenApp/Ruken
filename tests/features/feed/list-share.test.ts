import { expect, test } from "bun:test";
import { append, emptyList } from "../../../src/features/feed/item-list.ts";
import { shareTargets, rememberPress, takePress } from "../../../src/features/feed/share.ts";
test("IDs survive round changes, duplicates, gaps and resets", () => {
  const a = { id: "a", key: "1" },
    b = { id: "b", key: "1" };
  const first = append(emptyList<typeof a>(), { clips: [a, { ...a, key: "2" }, b], next: "x" });
  expect(first.items).toEqual([a, b]);
  const repeat = () => ({ clips: [b], next: "z" });
  const twice = append(append(first, repeat()), repeat());
  expect(twice.end).toBe(false);
  expect(append(twice, repeat()).end).toBe(true);
  expect(append(twice, { clips: [{ id: "c", key: "2" }], next: "y" }).empty).toBe(0);
  expect(append(first, { ...repeat(), caughtUp: "x" }).end).toBe(true);
  expect(emptyList().items).toEqual([]);
});
test("share targets encode the game and consume a pending press once", () => {
  const targets = shareTargets("Play A & B on Ruken", "https://example.org/g/a");
  expect(decodeURIComponent(targets.text)).toContain("Play A & B on Ruken https://example.org/g/a");
  expect(targets.instagram).toEndWith("/direct/inbox/");
  expect(targets.x).toContain("A%20%26%20B");
  expect(targets.whatsapp).toContain("wa.me");
  rememberPress("a", "play", "/g/a");
  expect(takePress()).toEqual({ game: "a", kind: "play", address: "/g/a" });
  expect(takePress()).toBeNull();
});

test("a caught-up marker stops the page even when its item is a repeat", () => {
  const a = { id: "a", key: "first" };
  const b = { id: "b", key: "next" };
  const first = append(emptyList<typeof a>(), { clips: [a], next: "x" });
  const last = append(first, {
    clips: [b, { ...a, key: "boundary" }, { id: "c", key: "past" }],
    next: "y",
    caughtUp: "boundary",
  });
  expect(last.items).toEqual([a, b]);
  expect(last.end).toBe(true);
  expect(append(last, { clips: [], next: null })).toBe(last);
});
