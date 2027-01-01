import { expect, it } from "bun:test";
import { COUNTRIES } from "../../../src/features/accounts/countries.ts";
import {
  dialedNumber,
  formAfter,
  missingIn,
  outcomeOf,
  payloadOf,
  reasonOf,
  rejectedCode,
  routeOf,
  stepOf,
  type Filled,
  type Sheet,
} from "../../../src/features/accounts/getting-in.ts";
import { code } from "../../../src/lib/machines/code.ts";

it("adds the selected dialing code only to local numbers, even after pasting spaces", () => {
  expect(dialedNumber("+65", " +65 91234567 ")).toBe("+65 91234567");
  expect(dialedNumber("+65", " 91234567 ")).toBe("+65 91234567");
});

it.each(["failed", "short"])("keeps all six digits and allows retry after %s", reason => {
  const checking = code.create();
  checking.send("check");
  const result = rejectedCode(checking, "012345", 2, reason);
  expect(result).toMatchObject({ digits: "012345", reason, tries: 2 });
  expect(result.challenge.state).toBe("waiting");
  expect(result.challenge.send("check")).toBe("checking");
});

it("clears a wrong code and stops after three wrong guesses", () => {
  const checking = code.create();
  checking.send("check");
  const result = rejectedCode(checking, "012345", 2, "wrong");
  expect(result).toMatchObject({ digits: "", reason: "many", tries: 3 });
  expect(result.challenge.state).toBe("tooMany");
});

const country = (code: string) => COUNTRIES.find(c => c.code === code)!;
const emailOnly = COUNTRIES.find(c => c.emailOnly)!;
const filled = (over: Partial<Filled> = {}): Filled => ({
  sheet: "signup",
  way: "phone",
  dial: country("US"),
  selected: country("US"),
  subdivision: "",
  asksRegion: false,
  day: "4",
  month: "7",
  year: "2000",
  password: "correct horse",
  name: "Ada",
  handle: "ada",
  phone: "415 555 0100",
  email: "ada@example.com",
  digits: "012345",
  ...over,
});

it.each<[string | null, Partial<Filled>]>([
  [null, {}],
  ["nobday", { day: "" }],
  ["nobday", { month: "" }],
  ["nobday", { year: "" }],
  ["noprovince", { asksRegion: true }],
  [null, { asksRegion: true, subdivision: "ON" }],
  ["short", { password: "1234567" }],
  [null, { password: "12345678" }],
  [null, { password: "x".repeat(128) }],
  ["short", { password: "x".repeat(129) }],
  ["short", { sheet: "newpw", password: "" }],
  [null, { sheet: "signin", password: "short" }],
  ["badphone", { phone: "555" }],
  ["badphone", { sheet: "signin", phone: "not a number" }],
  ["badphone", { way: "email", email: "ada@example" }],
  ["badphone", { sheet: "forgot", way: "email", email: "ada example.com" }],
  [null, { sheet: "code", phone: "" }],
  ["badaddr", { sheet: "name", handle: "a-b" }],
  ["badaddr", { sheet: "name", handle: "" }],
  [null, { sheet: "name" }],
  ["notexts", { sheet: "parent", dial: emailOnly }],
  ["notexts", { sheet: "signin", dial: emailOnly }],
  [null, { sheet: "signin", dial: emailOnly, way: "email" }],
  ["nophone", { sheet: "forgot", dial: { ...country("US"), open: false } }],
])("says %p is missing from %p", (missing, over) => {
  expect(missingIn(filled(over))).toBe(missing);
});

it("asks for another code without a new password, from the card before", () => {
  expect(missingIn(filled({ sheet: "newpw", password: "" }), true)).toBeNull();
  expect(["newpw", "code", "parentsent"].map(sheet => stepOf(sheet as Sheet, true))).toEqual([
    "forgot",
    "signup",
    "parent",
  ]);
  expect(stepOf("code", false)).toBe("code");
});

it("sends each step only what it asks for", () => {
  const phone = { country: "US", phone: "415 555 0100" };
  expect(payloadOf("signup", filled())).toEqual({
    step: "signup",
    ...phone,
    password: "correct horse",
    day: "4",
    month: "7",
    year: "2000",
  });
  expect(payloadOf("signin", filled({ sheet: "signin", way: "email" }))).toEqual({
    step: "signin",
    country: "US",
    email: "ada@example.com",
    password: "correct horse",
    code: "012345",
  });
  expect(payloadOf("code", filled({ sheet: "code" }))).toEqual({ step: "code", ...phone, code: "012345" });
  expect(payloadOf("code", filled({ sheet: "code", invite: "abc" }))).toMatchObject({ invite: "abc" });
  expect(payloadOf("name", filled())).toEqual({ step: "name", name: "Ada", handle: "ada" });
  expect(payloadOf("about", filled({ subdivision: "CA" }))).toEqual({ step: "about", country: "US", region: "CA" });
  expect(payloadOf("nocountry", filled({ sheet: "nocountry" }))).toEqual({ country: "US", phone: "+14155550100" });
  expect(payloadOf("nocountry", filled({ sheet: "nocountry", way: "email" }))).toEqual({
    country: "US",
    email: "ada@example.com",
  });
  expect(payloadOf("parent", filled({ sheet: "parent", dial: country("CA") }))).toEqual({
    step: "parent",
    country: "CA",
    phone: "415 555 0100",
  });
  expect((["nocountry", "parent", "signin"] as const).map(routeOf)).toEqual([
    "/api/accounts/country-waitlist",
    "/api/accounts/parent-ask",
    "/api/accounts/getting-in",
  ]);
});

it("puts an answer in one word", async () => {
  const says = async (body: unknown, status = 200, asked = false) =>
    (await outcomeOf(Response.json(body, { status }), asked)).outcome;
  expect(await says({ outcome: "sent" })).toBe("sent");
  expect(await says({ outcome: "sent", told: true })).toBe("told");
  expect(await says({ outcome: "waiting" })).toBe("waiting");
  expect(await says({ outcome: "waiting" }, 200, true)).toBe("texted");
  expect([await says({}, 429), await says({}, 400), await says({}, 500)]).toEqual(["many", "badphone", "failed"]);
  expect(["locked", "sent", "told", "taken"].map(formAfter)).toEqual(["locked", "yes", "yes", "wrong"]);
  expect(["bad-phone", "too-many", "waiting", "not-sent", "taken"].map(reasonOf)).toEqual([
    "badphone",
    "many",
    "failed",
    "failed",
    "taken",
  ]);
});
