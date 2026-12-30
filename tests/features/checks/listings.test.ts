import { expect, it } from "bun:test";
import { listingReasons, sendBackProblem, type ListingKind } from "../../../src/features/checks/listings.ts";
import { lineRow } from "../../../src/features/record/lines.ts";

const KINDS: ListingKind[] = ["extra", "achievement"];
const codes = (kind: ListingKind) => listingReasons(kind).map(({ code }) => code);

it("has a short list of reasons for each kind, ending with Something else", () => {
  expect(codes("extra")).toEqual([
    "rude",
    "not_this_game",
    "stays_locked",
    "never_locked",
    "not_as_said",
    "wrong_picture",
    "something_else",
  ]);
  expect(codes("achievement")).toEqual([
    "rude",
    "not_this_game",
    "never_comes",
    "cant_be_earned",
    "not_how",
    "something_else",
  ]);
  for (const kind of KINDS)
    for (const { code, staff, maker, asks } of listingReasons(kind)) {
      expect(staff, code).toBeTruthy();
      // For Something else the maker reads staff's own line.
      expect([!maker, asks], code).toEqual(code === "something_else" ? [true, true] : [false, false]);
      expect(maker.length, code).toBeLessThanOrEqual(90);
    }
});

it("asks for a reason of that kind, once each, and for a line with Something else", () => {
  const pick = "Pick a reason.",
    own = "Say what's wrong in your own words.";
  for (const [kind, picked, note, problem] of [
    ["extra", [], undefined, pick],
    ["extra", ["never_comes"], undefined, pick],
    ["achievement", ["stays_locked"], undefined, pick],
    ["extra", ["rude", "nonsense"], undefined, pick],
    ["extra", ["rude", "rude"], undefined, pick],
    ["extra", ["toString"], undefined, pick],
    ["extra", ["something_else"], undefined, own],
    ["extra", ["something_else"], "  ", own],
    ["extra", ["rude"], "Half a letter \ud83d", own],
    ["extra", ["rude"], "a".repeat(501), "Keep your own words to 500 characters."],
    ["extra", ["rude", "stays_locked"], null, undefined],
    ["achievement", ["never_comes"], "🐸".repeat(500), undefined],
    ["achievement", ["something_else"], "Too long.", undefined],
  ] as const)
    expect(sendBackProblem(kind, picked, note), JSON.stringify([kind, picked])).toBe(problem);
});

it("every reason fits in a record line, which takes only codes", () => {
  for (const kind of KINDS) {
    const detail = Object.fromEntries(codes(kind).map(code => [code, true]));
    expect(
      lineRow({ actor: "system", at: new Date(), action: "listing.send_back", room: "games", detail }).detail,
    ).toEqual(detail);
  }
});
