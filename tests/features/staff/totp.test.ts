import { describe, expect, it } from "bun:test";
import { codeAt, fromBase32, matches, toBase32 } from "../../../src/features/staff/totp.ts";

const bytes = (text: string) => new TextEncoder().encode(text);
/** RFC 6238 appendix B's SHA-1 secret. */
const SECRET = bytes("12345678901234567890");
const STEP = 30_000;

describe("Base32", () => {
  it.each([
    ["", ""],
    ["f", "MY"],
    ["fo", "MZXQ"],
    ["foo", "MZXW6"],
    ["foob", "MZXW6YQ"],
    ["fooba", "MZXW6YTB"],
    ["foobar", "MZXW6YTBOI"],
  ])("writes and reads RFC 4648's %p as %p, with no padding", (plain, text) => {
    expect(toBase32(bytes(plain))).toBe(text);
    expect(fromBase32(text)).toEqual(bytes(plain));
  });

  it("carries every byte value", () => {
    const all = Uint8Array.from({ length: 256 }, (_, value) => value);
    expect(fromBase32(toBase32(all))).toEqual(all);
  });

  it.each([
    ["padding", "MY======"],
    ["small letters", "my"],
    ["a space", "MZXW 6YQ"],
    ["a digit outside the alphabet", "M1"],
    ["a length Base32 never makes", "MZX"],
    ["one letter", "A"],
    ["stray bits at the end", "MZ"],
    ["a letter outside ASCII", "MÝ"],
  ])("refuses %s", (_, text) => {
    expect(fromBase32(text)).toBeNull();
  });
});

describe("the code app", () => {
  // The RFC prints eight digits; six digits are the last six of the same number.
  it.each([
    [59, "94287082"],
    [1111111109, "07081804"],
    [1111111111, "14050471"],
    [1234567890, "89005924"],
    [2000000000, "69279037"],
    [20000000000, "65353130"],
  ])("gives RFC 6238's code at %p seconds", async (seconds, printed) => {
    expect(await codeAt(SECRET, seconds * 1000)).toBe(printed.slice(-6));
  });

  it("changes on the 30-second boundary", async () => {
    // 1111111110 seconds starts step 37037037.
    expect(await codeAt(SECRET, 1111111109_999)).toBe("081804");
    expect(await codeAt(SECRET, 1111111110_000)).toBe("050471");
  });
});

describe("matching typed numbers", () => {
  // The code of step 37037037, which runs from START for 30 seconds.
  const CODE = "050471";
  const STEP_NUMBER = 37037037;
  const START = STEP_NUMBER * STEP;

  it.each([
    ["at the start of its step", START, STEP_NUMBER],
    ["at the end of its step", START + STEP - 1, STEP_NUMBER],
    ["at the start of the step before", START - STEP, STEP_NUMBER],
    ["at the end of the step after", START + 2 * STEP - 1, STEP_NUMBER],
    ["just before that", START - STEP - 1, null],
    ["just after that", START + 2 * STEP, null],
  ])("%s", async (_, now, step) => {
    expect(await matches(SECRET, CODE, now, null)).toBe(step);
  });

  it("refuses a step that was used, and any before it", async () => {
    expect(await matches(SECRET, CODE, START, STEP_NUMBER - 1)).toBe(STEP_NUMBER);
    expect(await matches(SECRET, CODE, START, STEP_NUMBER)).toBeNull();
    expect(await matches(SECRET, CODE, START, STEP_NUMBER + 1)).toBeNull();
  });

  it("claims the later step when two in reach share a code, so the numbers work once", async () => {
    // Steps 910737 and 910738 of this secret are both 911617, worked out apart from this code.
    const now = 910737 * STEP;
    expect(await matches(SECRET, "911617", now, null)).toBe(910738);
    expect(await matches(SECRET, "911617", now, 910738)).toBeNull();
  });

  it("refuses another secret's code", async () => {
    expect(await matches(bytes("09876543210987654321"), CODE, START, null)).toBeNull();
  });

  it.each(["", "05047", "0504711", "050 471", " 050471", "050471\n", "05047a", "-50471", "٠٥٠٤٧١", "０５０４７１"])(
    "refuses %p",
    async typed => {
      expect(await matches(SECRET, typed, START, null)).toBeNull();
    },
  );
});
