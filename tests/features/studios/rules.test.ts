import { describe, expect, it, test } from "bun:test";
import { isTheirs, ownsAs, worksAs, type Team } from "../../../src/features/accounts/teams.ts";
import { asStudio } from "../../../src/features/studios/acting.ts";
import { handleFrom, isRole, typedHandle } from "../../../src/features/studios/rules.ts";

const team = (id: string, role: Team["role"], working = false): Team => ({ id, name: id, handle: id, role, working });
const viewer = { userId: "mia", sessionId: "s", name: "Mia", handle: "mia", ageBand: "adult" as const, ageVerified: true, isMember: true, isStaff: true,
  teams: [team("fern", "owner", true), team("frog", "numbers")] };

describe("an address", () => {
  it("is read however someone types or copies it", () => {
    for (const typed of ["leo", " @Leo ", "ruken.io/@leo", "https://ruken.io/@leo/", "https://www.ruken.io/@leo"]) expect(typedHandle(typed)).toBe("leo");
  });
  it("goes with a studio's name", () => {
    expect(handleFrom("Fern Nights!")).toBe("fernnights");
    expect(handleFrom("Café Ōkami")).toBe("cafeokami");
    expect(handleFrom("x".repeat(40))).toHaveLength(30);
  });
});

test("only the roles there are count", () => {
  expect(["owner", "numbers", "editor", "", null].map(isRole)).toEqual([true, true, false, false, false]);
});

test("a team's games are its people's own, and only an Owner acts for it", () => {
  expect(["mia", "fern", "frog", "leo"].map(id => isTheirs(viewer, id))).toEqual([true, true, true, false]);
  expect(isTheirs(null, "mia")).toBe(false);
  expect(ownsAs(viewer)).toEqual(["mia", "fern"]);
  expect(worksAs(viewer)).toBe("fern");
  expect(worksAs({ userId: "mia", teams: [team("frog", "numbers", true)] })).toBe("mia");
});

test("acting for a studio leaves staff rights and the other teams behind", () => {
  expect(asStudio(viewer, viewer.teams[0]!)).toMatchObject({ userId: "fern", name: "fern", handle: "fern", isStaff: false, teams: [], sessionId: "s" });
});
