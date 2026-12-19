import { expect, test } from "bun:test";
import { append, emptyList } from "../../../src/features/feed/item-list.ts";
import { destination, shareTargets, rememberPress, takePress } from "../../../src/features/feed/share.ts";
const clip = (round: number, id: string) => ({ id, key: `${round}~${id}` });

test("Fresh keeps stable entries across rounds and ignores replayed keys", () => {
  const round = (n: number) => ({ clips: [clip(n, "a"), clip(n, "b")], next: String(n + 1) });
  const first = append(emptyList<ReturnType<typeof clip>>(), round(0));
  const second = append(first, { clips: [...round(0).clips, ...round(1).clips], next: "2" });
  const third = append(second, round(2));
  expect(third.items.map((item) => item.entryKey)).toEqual(["a", "b", "a#2", "b#2", "a#3", "b#3"]);
  expect(third.items.map((item) => item.id)).toEqual(["a", "b", "a", "b", "a", "b"]);
  expect(third.end).toBe(false);
  expect(third.items[0]).toBe(first.items[0]);
  expect(first.items).toHaveLength(2);
  expect(first.counts.get("a")).toBe(1);
  expect(first.seenKeys.size).toBe(2);
});

test("adjacent games are skipped across pages unless only one is available", () => {
  const first = append(emptyList(), { clips: [clip(0, "a"), clip(1, "a")], next: "2" });
  expect(first.items.map((item) => item.entryKey)).toEqual(["a", "a#2"]);
  const next = append(first, { clips: [clip(2, "a"), clip(2, "b"), clip(3, "b")], next: "3" });
  expect(next.items.slice(2).map((item) => item.id)).toEqual(["b"]);
  const last = append(next, { clips: [clip(2, "a"), { id: "a" }, clip(3, "a")], next: null });
  expect(last.items.slice(3).map((item) => item.entryKey)).toEqual(["a#3"]);
  expect(last.end).toBe(true);
});

test("Fresh stops after three consecutive empty pages or a caught-up marker", () => {
  const repeat = { clips: [clip(0, "a")], next: "x" };
  const first = append(emptyList(), repeat);
  const twice = append(append(first, repeat), repeat);
  expect(twice.end).toBe(false);
  expect(append(twice, repeat).end).toBe(true);
  expect(append(twice, { clips: [clip(1, "b")], next: "y" }).empty).toBe(0);
  expect(append(first, { ...repeat, caughtUp: "x" }).end).toBe(true);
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
  expect(last.items).toEqual([{ ...a, entryKey: "a" }, { ...b, entryKey: "b" }]);
  expect(last.end).toBe(true);
  expect(append(last, { clips: [], next: null })).toBe(last);
});

test("account links continue Play once and discard presses from another page", () => {
  rememberPress("test-orbit-hop", "play", "/feed");
  expect(destination("/feed")).toBe("/play/test-orbit-hop");
  expect(destination("/feed")).toBe("/feed");
  rememberPress("someone", "follow", "/search?q=someone");
  expect(destination("/feed/followed")).toBe("/feed/followed");
  rememberPress("test-orbit-hop", "save", "/g/test-orbit-hop");
  expect(destination("/g/test-orbit-hop")).toBe("/g/test-orbit-hop");
  expect(takePress()).toEqual({ game: "test-orbit-hop", kind: "save", address: "/g/test-orbit-hop" });
  expect(takePress()).toBeNull();
});

test("You returns to /me once, only on the page where it was pressed", () => {
  rememberPress("", "you", "/feed?tab=fresh");
  expect(destination("/feed?tab=fresh")).toBe("/me");
  expect(destination("/feed?tab=fresh")).toBe("/feed?tab=fresh");
  rememberPress("", "you", "/feed");
  expect(destination("/feed/followed")).toBe("/feed/followed");
});
