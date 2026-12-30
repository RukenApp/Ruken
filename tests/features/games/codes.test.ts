import { expect, it } from "bun:test";
import { CODE_MAX, codeFrom, isCode } from "../../../src/features/games/codes.ts";

it("takes small letters, numbers and single dashes, up to 40", () => {
  for (const code of ["frog-island", "level-3-done", "7", "a".repeat(CODE_MAX)]) expect(isCode(code), code).toBe(true);
  for (const code of [
    "",
    "Frog",
    "frog island",
    "frog--island",
    "-frog",
    "frog-",
    "frog_island",
    "café",
    "frog\n",
    "a".repeat(CODE_MAX + 1),
    7,
    null,
    undefined,
  ])
    expect(isCode(code), String(code)).toBe(false);
});

it("makes a code from a name", () => {
  for (const [name, code] of [
    ["Frog Island", "frog-island"],
    ["  No Hat Run! ", "no-hat-run"],
    ["Rosa's Café", "rosas-cafe"],
    ["Level 3 — done", "level-3-done"],
  ] as const)
    expect(codeFrom(name)).toBe(code);
  // A cut never leaves a dash at the end.
  const cut = codeFrom("a".repeat(CODE_MAX - 1) + " more");
  expect(cut).toBe("a".repeat(CODE_MAX - 1));
  for (const name of ["Rosa's Café", "x".repeat(90), "One, two & three"])
    expect(isCode(codeFrom(name)), name).toBe(true);
  for (const name of ["", "!!!", "カエル"]) expect(codeFrom(name)).toBe("");
});
