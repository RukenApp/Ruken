import { expect, it } from "bun:test";
import { existsSync } from "node:fs";
import { ADDRESSES, hiddenAt, offLine } from "../../../src/features/shell/hidden-addresses.ts";
import { HIDDEN_NAMES, hiddenNow, type Hidden } from "../../../src/lib/hidden.ts";

const every = new Set(HIDDEN_NAMES);
const doors = HIDDEN_NAMES.flatMap(what => ADDRESSES[what].map(door => ({ what, ...door })));
/** Stand-ins for what is in brackets in a route's id. */
const params = { slug: "floor-fifty", game: "floor-fifty", handle: "rosa" };

it("names only addresses Ruken has, so a renamed one can't come back into sight", () => {
  for (const { at } of doors) expect(existsSync("src/routes" + at), at).toBe(true);
});

it("leads each hidden page somewhere that is there", () => {
  const routes = [...new Bun.Glob("**/+page.svelte").scanSync("src/routes")].map(file => "/" + file.slice(0, -13));
  for (const { at, to, only } of doors) {
    if (!to) continue;
    const place = to(params);
    const parts = place.split("/").filter(Boolean);
    const route = routes.find(id => {
      const own = id.split("/").filter(part => part && !part.startsWith("("));
      return own.length === parts.length && own.every((part, n) => part.startsWith("[") || part === parts[n]);
    });
    expect(route ?? (place === "/" ? "/" : undefined), `${at} leads to ${place}`).toBeDefined();
    const [name, value] = only ?? [];
    if (name) expect(place.endsWith("/" + value)).toBe(false);
  }
});

it("hides an address and everything under it, and nothing beside it", () => {
  expect(hiddenAt(every, "/g/[slug]/talks/[talk=id]", params)).toEqual({ what: "talks", to: "/g/floor-fifty" });
  expect(hiddenAt(every, "/api/games/[slug]/marks/[kind]", { slug: "a", kind: "repost" })).toEqual({
    what: "reposts",
    to: null,
  });
  expect(hiddenAt(every, "/api/games/[slug]/marks/[kind]", { slug: "a", kind: "like" })).toBeNull();
  for (const route of ["/feed", "/g/[slug]", "/[handle=at]", "/make/[game]", "/settings", null])
    expect(hiddenAt(every, route, params)).toBeNull();
  expect(hiddenAt(new Set(), "/g/[slug]/talks", params)).toBeNull();
});

it("hides nothing in a preview, unless it is asked to look like ruken.io", () => {
  expect(hiddenNow(false).size).toBe(0);
  expect(hiddenNow(true).has("talks")).toBe(true);
});

it("says in words what is off", () => {
  for (const what of HIDDEN_NAMES satisfies Hidden[]) expect(offLine(what)).toMatch(/^[A-Z].* off on Ruken for now\.$/);
});
