import { expect, it } from "bun:test";
import { playAddress } from "../../src/lib/play-address.ts";

it("says which post somebody came from only when it is the id of one, and once that an age check is over", () => {
  const post = "c".repeat(24);
  expect(playAddress("orbit-hop")).toBe("/play/orbit-hop");
  expect(playAddress("orbit-hop", { from: post })).toBe("/play/orbit-hop?from=" + post);
  expect(playAddress("orbit-hop", { checked: true })).toBe("/play/orbit-hop?checked=1");
  expect(playAddress("orbit-hop", { from: post, checked: true })).toBe(`/play/orbit-hop?from=${post}&checked=1`);
  for (const from of [null, "", "abc", "C".repeat(24), "/feed", post + "&next=/feed", post + "\n", "1" + post.slice(1)]) expect(playAddress("orbit-hop", { from }), String(from)).toBe("/play/orbit-hop");
});
