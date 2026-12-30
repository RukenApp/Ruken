import { expect, test } from "bun:test";
import { oldAddress } from "../../../src/features/shell/old-addresses.ts";
import { match as at } from "../../../src/params/at.ts";
import { match as bare } from "../../../src/params/bare.ts";
import { params } from "../../../src/params/index.ts";

test("old links stay on the same host and keep their query only on GET and HEAD", () => {
  for (const [from, to] of [
    ["/followed", "/feed/followed"],
    ["/your-turn", "/feed/your-turn"],
    ["/g/test-orbit/play", "/play/test-orbit"],
    ["/make/test-game/take-off", "/make/test-game"],
    ["/make/test-game/throw-away", "/make/test-game"],
    ["/me/computers", "/settings/devices"],
    ["/me/name", "/settings/name"],
    ["/me/password", "/settings/password"],
    ["/me/delete", "/settings/delete"],
    ["/settings/feed/parent", "/settings/feed"],
    ["/goodbye", "/"],
    ["/healthz", "/health"],
  ] as const) {
    const query = "?next=//elsewhere&x=%2F&x=a+b";
    const url = new URL("https://ruken.example.workers.dev" + from + query);
    for (const method of ["GET", "HEAD"]) expect(oldAddress(url, method)).toBe(to + query);
    expect(oldAddress(url, "POST")).toBeUndefined();
  }
});

test("the video setting opens at its original address", () => {
  const url = new URL("https://ruken.io/settings/video");
  for (const method of ["GET", "HEAD"]) expect(oldAddress(url, method)).toBeUndefined();
});

test("copies only a single game slug", () => {
  for (const game of ["", "..", "a/b", "ab", "a--b", "a".repeat(41), "%2F%2Fhost", "a%5Cb", "a%0Db", "a.b", "a@b"]) {
    expect(oldAddress(new URL("https://ruken.io/g/" + game + "/play"), "GET")).toBeUndefined();
  }
});

test("the registered bare matcher is exactly the handle matcher without @", () => {
  for (const value of [
    "",
    "a",
    "ab",
    "abc",
    "a.b-c",
    "a..b",
    "-abc",
    "@abc",
    "ABC",
    "a/b",
    "a".repeat(30),
    "a".repeat(31),
  ]) {
    expect(bare(value)).toBe(at("@" + value));
    const result = params.bare["~standard"].validate(value);
    if (bare(value)) expect(result).toEqual({ value });
    else expect(result).toHaveProperty("issues");
  }
});
