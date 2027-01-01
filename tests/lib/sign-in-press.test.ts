import { expect, test } from "bun:test";
import { forgetPress, rememberPress, takePress } from "../../src/lib/sign-in-press.ts";

test("a press its page has no place for is dropped, and no other", () => {
  rememberPress("moss", "playtest", "/g/moss");
  forgetPress("playtest", "/g/fern");
  forgetPress("wishlist", "/g/moss");
  expect(takePress()).toEqual({ game: "moss", kind: "playtest", address: "/g/moss" });
  rememberPress("moss", "playtest", "/g/moss");
  forgetPress("playtest", "/g/moss");
  expect(takePress()).toBeNull();
});
