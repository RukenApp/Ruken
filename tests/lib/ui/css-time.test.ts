// The Toast reads its stay from the tokens at run time; the build minifies "4000ms" to "4s", which once made every
// toast leave at once (found building the Cookies page's Saved, spec slice 1, criterion 11).
import { describe, expect, it } from "bun:test";
import { cssTimeMs } from "../../../src/lib/ui/css-time.ts";

describe("a CSS time in milliseconds", () => {
  it("reads milliseconds and seconds alike", () => {
    expect(cssTimeMs("4000ms")).toBe(4000);
    expect(cssTimeMs(" 4s")).toBe(4000);
    expect(cssTimeMs("0.25s")).toBe(250);
    expect(cssTimeMs("0s")).toBe(0);
  });

  it("reads nothing as no time", () => {
    expect(cssTimeMs("")).toBe(0);
  });
});
