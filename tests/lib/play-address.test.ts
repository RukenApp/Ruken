import { expect, it } from "bun:test";
import { playAddress, versionIn } from "../../src/lib/play-address.ts";

it("says which post somebody came from only when it is the id of one, and once that an age check is over", () => {
  const post = "c".repeat(24);
  expect(playAddress("orbit-hop")).toBe("/play/orbit-hop");
  expect(playAddress("orbit-hop", { from: post })).toBe("/play/orbit-hop?from=" + post);
  expect(playAddress("orbit-hop", { checked: true })).toBe("/play/orbit-hop?checked=1");
  expect(playAddress("orbit-hop", { from: post, checked: true })).toBe(`/play/orbit-hop?from=${post}&checked=1`);
  for (const from of [null, "", "abc", "C".repeat(24), "/feed", post + "&next=/feed", post + "\n", "1" + post.slice(1)])
    expect(playAddress("orbit-hop", { from }), String(from)).toBe("/play/orbit-hop");
});

it("says where somebody was only in the words it knows, between the post and the age check", () => {
  const post = "c".repeat(24);
  expect(playAddress("orbit-hop", { by: "feed" })).toBe("/play/orbit-hop?by=feed");
  expect(playAddress("orbit-hop", { from: post, by: "maker_page", checked: true })).toBe(
    `/play/orbit-hop?from=${post}&by=maker_page&checked=1`,
  );
  for (const by of [null, "", "other", "feed&next=/", "feed\n"])
    expect(playAddress("orbit-hop", { by }), String(by)).toBe("/play/orbit-hop");
});

it("names the version they picked first, and only one that could be the address of a version", () => {
  const post = "c".repeat(24);
  expect(playAddress("orbit-hop", { version: "uncensored-version", from: post, by: "feed", checked: true })).toBe(
    `/play/orbit-hop?version=uncensored-version&from=${post}&by=feed&checked=1`,
  );
  for (const version of [null, "", "Classic", "a--b", "-a", "a&next=/", "a\n", "a".repeat(41)]) {
    expect(playAddress("orbit-hop", { version }), String(version)).toBe("/play/orbit-hop");
    expect(versionIn(new URLSearchParams({ version: version ?? "" })), String(version)).toBeNull();
  }
  expect(versionIn(new URLSearchParams("from=x&version=classic"))).toBe("classic");
});
