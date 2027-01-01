import { expect, it } from "bun:test";
import {
  posesAsRuken,
  RESERVED_HANDLES,
  suggestHandles,
  validHandle,
} from "../../../src/features/accounts/accounts.browser.ts";
import { RESERVED_HANDLES as pageList } from "../../../src/features/profiles/handle.ts";

it("knows a name that sounds like Ruken itself from a person who is called Ruken", () => {
  for (const ours of [
    "Ruken",
    "RUKEN",
    "Ruken Support",
    "r u k e n  staff",
    "Ruk3n Team",
    "Ruken.io",
    "Admin",
    "The Ruken Team",
    "Staff at Ruken",
  ])
    expect(posesAsRuken(ours), ours).toBe(true);
  for (const theirs of ["Ruken Yilmaz", "Rukena", "Helper Fox", "Team Rocket Games", "Adminton", "Мия", "ミア", ""])
    expect(posesAsRuken(theirs), theirs).toBe(false);
});

it("keeps one list of reserved addresses for accounts and maker pages", () => {
  expect(pageList).toBe(RESERVED_HANDLES);
  for (const name of [
    "staff",
    "people",
    "held",
    "how-we-choose",
    "for-makers",
    "how-makers-are-paid",
    "makers",
    "news",
    "changelog",
    "press",
    "decide",
    "how-we-decide",
  ])
    expect(RESERVED_HANDLES.has(name), name).toBe(true);
});

it("holds reserved addresses in the one letter case an address can have", () => {
  for (const name of RESERVED_HANDLES) {
    expect(name).toBe(name.toLowerCase());
    expect(validHandle(name.toUpperCase()), name).toBe(false);
  }
  for (const name of ["Staff", "sTaFf", "STAFF"]) expect(validHandle(name), name).toBe(false);
});

it("offers three free addresses for a reserved one, and never a reserved one", async () => {
  const reserved = RESERVED_HANDLES as Set<string>;
  expect(await suggestHandles("staff", async () => true)).toEqual(["staff1", "staff2", "staff3"]);
  reserved.add("staff2");
  try {
    expect(await suggestHandles("staff", async () => true)).toEqual(["staff1", "staff3", "staff4"]);
  } finally {
    reserved.delete("staff2");
  }
});
