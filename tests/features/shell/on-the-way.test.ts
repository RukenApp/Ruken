// Which press leads to a page, and which page couldn't be asked for (src/features/shell/on-the-way.ts).
import { expect, it } from "bun:test";
import { linkPressed, lostAddress, staysOn } from "../../../src/features/shell/on-the-way.ts";

const HERE = "https://ruken.test/feed?tab=1";
const link = (href: string, more: Record<string, unknown> = {}) => {
  const a = { href, target: "", rel: "", hasAttribute: () => false, closest: () => null, ...more };
  return { closest: () => a };
};
const press = (target: unknown, more: Record<string, unknown> = {}) =>
  linkPressed({ defaultPrevented: false, button: 0, target, ...more } as unknown as MouseEvent, HERE);

it("knows a press that leads to another page of Ruken", () => {
  expect(press(link("https://ruken.test/g/fox?a=1#top"))).toBe("/g/fox?a=1#top");
  expect(press(link("https://ruken.test/feed"))).toBe("/feed");
});

it("leaves every other press alone", () => {
  const fox = link("https://ruken.test/g/fox");
  for (const more of [
    { defaultPrevented: true },
    { button: 1 },
    { metaKey: true },
    { ctrlKey: true },
    { shiftKey: true },
  ])
    expect(press(fox, more)).toBeUndefined();
  expect(press({ closest: () => null })).toBeUndefined();
  expect(press(link("https://else.test/g/fox"))).toBeUndefined();
  expect(press(link(HERE + "#talks"))).toBeUndefined();
  expect(press(link("https://ruken.test/a", { target: "_blank" }))).toBeUndefined();
  expect(press(link("https://ruken.test/a", { hasAttribute: () => true }))).toBeUndefined();
  expect(press(link("https://ruken.test/a", { closest: () => ({}) }))).toBeUndefined();
  expect(press(link("https://ruken.test/a", { rel: "external" }))).toBeUndefined();
});

it("knows which page couldn't be asked for", () => {
  const failed = (address: string) => new TypeError("Failed to fetch dynamically imported module: " + address);
  expect(lostAddress(failed("https://ruken.test/me/__route.js"), undefined)).toBe("/me");
  expect(lostAddress(failed("https://ruken.test/__route.js"), undefined)).toBe("/");
  expect(lostAddress(failed("https://ruken.test/g/fox/__route.js"), "/g/fox?a=1")).toBe("/g/fox?a=1");
  expect(lostAddress(failed("https://ruken.test/me/__route.js"), "/g/fox")).toBe("/me");
  expect(lostAddress(new TypeError("Importing a module script failed."), "/g/fox")).toBe("/g/fox");
  expect(lostAddress(new TypeError("Importing a module script failed."), undefined)).toBeUndefined();
  expect(lostAddress(failed("https://ruken.test/_app/immutable/a.js"), "/g/fox")).toBeNull();
  expect(lostAddress("no", "/g/fox")).toBeNull();
});

it("knows a page that only writes its own plain address into the history", () => {
  const at = (path: string) => ({ url: new URL(path, HERE) });
  const stays = (from: string, to: string, type = "goto") => staysOn({ type, from: at(from), to: at(to) });
  expect(stays("/g/fox", "/g/fox")).toBe(true);
  expect(stays("/g/fox?utm_source=chat", "/g/fox")).toBe(true);
  // The store opens a card this way.
  expect(stays("/g/fox", "/g/fox?buy=hat")).toBe(false);
  expect(stays("/g/fox", "/search")).toBe(false);
  expect(stays("/g/fox", "/g/fox", "popstate")).toBe(false);
  expect(staysOn({ type: null, from: null, to: null })).toBe(false);
});
