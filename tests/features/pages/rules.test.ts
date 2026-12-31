import { expect, it } from "bun:test";
import { rulesParts } from "../../../src/features/pages/rules.ts";
import { publicMenu } from "../../../src/features/pages/frame/menu.ts";
import { DAYS_OFF, fadesAfter } from "../../../src/features/accounts/standing.ts";
import { RESERVED_HANDLES } from "../../../src/features/accounts/handle.ts";
import { consentRoute } from "../../../src/features/shell/consent-routes.ts";
import { words } from "../../../src/lib/words/rules/en.ts";
import { words as contact } from "../../../src/lib/words/contact/en.ts";
import { pickPublicWords } from "../../../src/lib/words/public/index.ts";

it("ends with what happens after breaking a rule, how to ask again and how to report", () => {
  const parts = rulesParts(words, contact);
  expect(parts.slice(-3).map(part => part.id)).toEqual(["after", "again", "seen"]);
  expect(parts.at(-1)?.links).toEqual([
    { href: "/help/report-something", label: words.how },
    { href: "/contact", label: "Contact Ruken" },
  ]);
  const linked = (id: string) => parts.find(part => part.id === id)?.links?.map(link => link.href);
  expect(linked("secret")).toEqual(["/contact/private-picture"]);
  expect(linked("yours")).toEqual(["/contact/copying"]);
  expect(parts.filter(part => part.inContents !== false).map(part => part.id)).toEqual([
    "kind",
    "after",
    "again",
    "seen",
  ]);
});

it("says the days and the year an account is really stopped for", () => {
  const said = words.parts.after.text;
  for (const days of Object.values(DAYS_OFF)) if (days) expect(said).toContain(String(days));
  expect(fadesAfter(new Date("2026-01-01T00:00:00Z"))).toEqual(new Date("2027-01-01T00:00:00Z"));
  expect(said).toContain("after a year");
});

it("is in the menu of every public page, and nobody can take its address", () => {
  const small = publicMenu(pickPublicWords()).more.at(-1)!;
  expect(small.links[0]).toEqual({ label: "House rules", href: "/rules" });
  expect(RESERVED_HANDLES.has("rules")).toBe(true);
  expect(consentRoute("/(public)/rules")).toBe("show");
});
