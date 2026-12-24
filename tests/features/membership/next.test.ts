import { expect, it } from "bun:test";
import { backFromPaywall, gameSlugOfNext, isBuying, playOfNext } from "../../../src/features/membership/next.ts";

it("returns to the game page from either game address, and to the store from an extra in it", () => {
  expect(gameSlugOfNext("/g/orbit-hop/store?buy=red-hat")).toBe("orbit-hop");
  // The extra's own address would send them to join again.
  expect(backFromPaywall("/g/orbit-hop/store?buy=red-hat")).toBe("/g/orbit-hop/store");
  for (const next of ["/g/orbit-hop", "/play/orbit-hop?from=feed", "/g/orbit-hop/#more"]) {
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

it("goes back to a play address as it was, with the post in it, and to no other", () => {
  for (const next of ["/play/orbit-hop", "/play/orbit-hop?from=abc", "/play/test-night?from=abc&checked=1"]) expect(playOfNext(next)).toBe(next);
  for (const next of ["/g/orbit-hop", "/g/orbit-hop/store", "/feed", "/feed?next=/play/orbit-hop", "/play/", "/play/orbit-hop/more", "//play/orbit-hop", "https://example.org/play/orbit-hop"])
    expect(playOfNext(next), next).toBeNull();
});

it("knows someone who came from an extra they were buying", () => {
  expect(isBuying("/g/orbit-hop/store?buy=red-hat")).toBe(true);
  for (const next of ["/g/orbit-hop/store", "/g/orbit-hop", "/play/orbit-hop", "/feed?next=/g/orbit-hop/store?buy=red-hat"]) expect(isBuying(next), next).toBe(false);
});
