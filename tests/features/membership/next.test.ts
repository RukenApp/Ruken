import { expect, it } from "bun:test";
import { backFromPaywall, gameSlugOfNext } from "../../../src/features/membership/next.ts";

it("returns to the game page from either game address", () => {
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
