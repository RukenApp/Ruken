// The store's words are complete before any of its screens is built (spec 2026-12-22 slice 9), so each unit finds its own here.
import { expect, it } from "bun:test";
import { words as en } from "../../../src/lib/words/en.ts";
import { pickSellingWords } from "../../../src/lib/words/selling/index.ts";
import { pickStoreWords } from "../../../src/lib/words/store/index.ts";

const store = pickStoreWords(),
  selling = pickSellingWords();

type Leaf = { at: string; value: string | ((...inputs: unknown[]) => string) };
const leaves = (value: unknown, at: string): Leaf[] =>
  typeof value !== "object" || value === null
    ? [{ at, value: value as Leaf["value"] }]
    : Object.entries(value).flatMap(([key, inner]) => leaves(inner, `${at}.${key}`));

it("gives English for a language they lack, and stays out of the words every page loads", () => {
  expect(pickStoreWords("zz")).toBe(store);
  expect(pickSellingWords("zz")).toBe(selling);
  for (const key of ["store", "kit", "own"]) expect(en).not.toHaveProperty(key);
});

it("leaves no word empty and drops no value it is given", () => {
  for (const { at, value } of [...leaves(store, "store"), ...leaves(selling, "selling")]) {
    const inputs = typeof value === "string" ? [] : Array.from({ length: value.length }, (_, i) => "value" + i);
    const text = typeof value === "string" ? value : value(...inputs);
    expect(text.trim(), at).not.toBe("");
    // A count comes twice: as it is written, and as the number its words go by.
    for (const input of /numbers\.(?:people|times)$/.test(at) ? inputs.slice(0, 1) : inputs)
      expect(text, at).toContain(input);
  }
});

it("counts one thing as one", () => {
  expect([store.tile.all(1), store.tile.all(5), store.own.count(1), store.own.count(2)]).toEqual([
    "1 extra",
    "All 5 extras",
    "1 extra",
    "2 extras",
  ]);
  expect(selling.extra.offLine(1)).toBe(
    "Nobody new can buy it. The person who bought it keeps it. You can put it back any time.",
  );
  expect(selling.extra.offLine(214)).toBe(
    "Nobody new can buy it. The 214 people who bought it keep it. You can put it back any time.",
  );
  expect([selling.store.tile(3, 0), selling.store.tile(3, 1)]).toEqual([
    "3 in the store",
    "3 in the store · 1 waiting for a check",
  ]);
});

it("never says nothing was taken when nobody knows, and never offers a refund for an extra", () => {
  expect(store.card.unsure).toBe(
    "We couldn't tell if that went through. Check again to finish it: you won't pay twice.",
  );
  expect([store.card.noRefund, store.page.noRefunds, store.membership.refund.only]).toEqual([
    "This can't be refunded.",
    "Extras can't be refunded, so check before you buy.",
    "Only membership can be refunded. Extras and season passes can't.",
  ]);
});
