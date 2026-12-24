import { expect, it } from "bun:test";
import { backFromPaywall, gameSlugOfNext, isBuying } from "../../../src/features/membership/next.ts";

it("returns to the game page from either game address", () => {
  for (const next of ["/g/orbit-hop", "/play/orbit-hop?from=feed", "/g/orbit-hop/#more", "/g/orbit-hop/store?buy=red-hat"]) {
    expect(gameSlugOfNext(next)).toBe("orbit-hop");
    expect(backFromPaywall(next)).toBe("/g/orbit-hop");
  }
});

it("rejects external addresses, extra segments, traversal and encoded separators", () => {
  for (const next of [null, "", "/settings", "/g/", "//g/orbit", "https://example.org/play/orbit", "/g/test/play",
    "/play/..", "/g/abc%2Fdef", "/play/abc\\def", "/g/abc--def"]) {
    expect(gameSlugOfNext(next)).toBeNull();
    expect(backFromPaywall(next)).toBe("/feed");
  }
});

it("knows someone who came from an extra they were buying", () => {
  expect(isBuying("/g/orbit-hop/store?buy=red-hat")).toBe(true);
  for (const next of ["/g/orbit-hop/store", "/g/orbit-hop", "/play/orbit-hop", "/feed?next=/g/orbit-hop/store?buy=red-hat"]) expect(isBuying(next), next).toBe(false);
});
