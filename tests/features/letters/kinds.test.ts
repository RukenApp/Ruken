import { describe, expect, it } from "bun:test";
import {
  dueOf,
  faults,
  KINDS,
  numberOf,
  outcomesOf,
  readLetter,
  shapeOf,
} from "../../../src/features/letters/letters.browser.ts";
import { ids } from "../../../src/params/contact.ts";
import { pagesIn } from "../../../src/features/staff/rooms/letters.browser.ts";

const picture = {
  kind: "private-picture",
  where: "ruken.io/@someone",
  name: "Sam Reed",
  email: "sam@example.test",
  sworn: ["about_me", "no_yes"],
};
const copied = {
  kind: "copying",
  work: "My game Moss",
  where: "ruken.io/g/moss",
  name: "Sam Reed",
  email: "sam@example.test",
  address: "1 Elm Street, Peoria",
  phone: "309 555 0100",
  sworn: ["not_allowed", "truth"],
};

describe("what each kind asks for", () => {
  it("is what the law lists for a private picture: where it is, a name that signs it, how to reach them, and both ticks", () => {
    // 47 U.S.C. 223a(a)(1)(B).
    expect(shapeOf("private-picture")).toEqual({
      needs: ["where", "name", "email"],
      may: ["words"],
      swears: ["about_me", "no_yes"],
    });
  });
  it("is what the law lists for copying and for its answer", () => {
    // 17 U.S.C. 512(c)(3)(A) and (g)(3).
    expect(shapeOf("copying").needs).toEqual(["work", "where", "name", "email", "address", "phone"]);
    expect(shapeOf("copying").swears).toEqual(["not_allowed", "truth"]);
    expect(shapeOf("put-back").needs).toEqual(["where", "words", "name", "email", "address", "phone"]);
    expect(shapeOf("put-back").swears).toEqual(["mistake", "court"]);
  });
  it("has an outcome and an email for every kind", () => {
    for (const kind of KINDS) {
      expect(outcomesOf(kind).length).toBeGreaterThan(0);
      expect(shapeOf(kind).needs).toContain("email");
    }
  });
});

describe("a message as it arrives", () => {
  it("is read when it is whole, with its spaces trimmed and nothing empty kept", () => {
    expect(readLetter({ ...picture, name: " Sam Reed ", words: "  " })).toEqual({
      kind: "private-picture",
      typed: { where: "ruken.io/@someone", name: "Sam Reed", email: "sam@example.test" },
      sworn: ["about_me", "no_yes"],
    });
    expect(readLetter(copied)?.typed.phone).toBe("309 555 0100");
  });
  it.each<[string, Record<string, unknown>]>([
    ["no tick", { ...picture, sworn: ["about_me"] }],
    ["one tick twice", { ...picture, sworn: ["about_me", "about_me"] }],
    ["a tick too many", { ...picture, sworn: ["about_me", "no_yes", "truth"] }],
    ["ticks that aren't a list", { ...picture, sworn: "about_me" }],
    ["no name", { ...picture, name: " " }],
    ["no email", { ...picture, email: "sam" }],
    ["a field its kind doesn't have", { ...picture, address: "1 Elm Street" }],
    ["a field nobody has", { ...picture, admin: "yes" }],
    ["more than fits", { ...picture, where: "x".repeat(2001) }],
    ["a number for words", { ...picture, words: 5 }],
    ["another kind", { ...picture, kind: "toString" }],
  ])("is refused with %s", (_, sent) => expect(readLetter(sent)).toBeNull());
  it("says which parts are missing, in the order they are asked", () => {
    expect(faults("copying", { name: "Sam", email: "sam" }, [])).toEqual([
      "work",
      "where",
      "email",
      "address",
      "phone",
      "not_allowed",
      "truth",
    ]);
  });
});

it("gives a number people can read out", () => expect(numberOf("letterofsomeone0ab12cd34")).toBe("AB12-CD34"));

it("links only to pages of ours", () => {
  expect(
    pagesIn(
      "See https://ruken.io/g/moss, ruken.io/@sam. Also https://ruken.io.evil.test/g/x and evilruken.io/g/y and ruken.io/g/moss",
    ),
  ).toEqual(["/g/moss", "/@sam"]);
  // A browser reads the start of this one as another site.
  expect(pagesIn("ruken.io//evil.test/login and https://ruken.io//evil.test")).toEqual([]);
  expect(pagesIn(null)).toEqual([]);
});
it("opens a page for every kind and no other", () => {
  expect([...ids]).toEqual([...KINDS]);
});

it("gives a private picture 48 hours, and something to put back 14 business days", () => {
  const friday = new Date("2027-01-01T15:00:00Z");
  expect(dueOf("private-picture", friday)).toEqual(new Date("2027-01-03T15:00:00Z"));
  expect(dueOf("put-back", friday)).toEqual(new Date("2027-01-21T15:00:00Z"));
  expect(dueOf("copying", friday)).toBeNull();
});
