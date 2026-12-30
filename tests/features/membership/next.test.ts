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
  for (const next of [
    null,
    "",
    "/settings",
    "/g/",
    "//g/orbit",
    "https://example.org/play/orbit",
    "/g/test/play",
    "/play/..",
    "/g/abc%2Fdef",
    "/play/abc\\def",
    "/g/abc--def",
  ]) {
    expect(gameSlugOfNext(next)).toBeNull();
    expect(backFromPaywall(next)).toBe("/feed");
  }
});

it("goes back to the game they came to play with the post in its address and nothing else, and from nowhere else", () => {
  const post = "c".repeat(24),
    from = "/play/orbit-hop?from=" + post;
  for (const next of [
    from,
    from + "&checked=1",
    "/play/orbit-hop?verificationSessionId=abc&status=Approved&from=" + post + "#top",
  ])
    expect(playOfNext(next), next).toBe(from);
  for (const next of [
    "/play/orbit-hop",
    "/play/orbit-hop?from=abc",
    "/play/orbit-hop?checked=1",
    "/play/orbit-hop?from=/feed",
  ])
    expect(playOfNext(next), next).toBe("/play/orbit-hop");
  for (const next of [
    "/play/orbit-hop/store",
    "/play/orbit-hop/store?buy=red-hat",
    "/play/orbit-hop/",
    "/g/orbit-hop",
    "/g/orbit-hop/store",
    "/feed",
    "/feed?next=/play/orbit-hop",
    "/play/",
    "/play/orbit-hop/more",
    "//play/orbit-hop",
    "https://example.org/play/orbit-hop",
  ])
    expect(playOfNext(next), next).toBeNull();
});

it("knows someone who came from an extra they were buying", () => {
  expect(isBuying("/g/orbit-hop/store?buy=red-hat")).toBe(true);
  for (const next of [
    "/g/orbit-hop/store",
    "/g/orbit-hop",
    "/play/orbit-hop",
    "/feed?next=/g/orbit-hop/store?buy=red-hat",
  ])
    expect(isBuying(next), next).toBe(false);
});

it("goes back to the version they picked, whatever else is kept", () => {
  const next = "/play/orbit-hop?version=classic&from=" + "c".repeat(24) + "&by=feed";
  expect(playOfNext(next)).toBe(next);
  expect(playOfNext(next, { from: false, by: false })).toBe("/play/orbit-hop?version=classic");
});
