import { expect, it } from "bun:test";
import { streamsOf } from "../../../src/features/creators/adapters.ts";
import { gate, ROUTES, SINCE, type Address, type Gate } from "../../../src/features/creators/gates.ts";
import { TestClock } from "../../support/test-clock.ts";

const baseURL = "https://ruken.test";
const production = { auth: { production: true, baseURL } }, preview = { auth: { production: false, baseURL } };
const gates = Object.keys(SINCE) as Gate[], addresses = Object.keys(ROUTES) as Address[];
const day = "2027-06-01", shut = Object.fromEntries(gates.map(one => [one, null])) as Record<Gate, null>;
const last = new TestClock("2027-05-31T23:59:59Z"), first = new TestClock("2027-06-01T00:00:00Z");

it("is shut in production, each gate and each address, and open in a preview", () => {
  expect(gates).toHaveLength(6);
  for (const door of [...gates, ...addresses]) {
    expect(gate(production, door, undefined, shut, first), door).toBe(false);
    expect(gate(preview, door, undefined, shut, first), door).toBe(true);
  }
  // As they are today. The change that opens one moves its line here.
  expect(gates.filter(one => SINCE[one] !== null)).toEqual([]);
});

it("opens at the start of its day, and only what is behind it", () => {
  for (const one of gates) {
    const since = { ...shut, [one]: day };
    for (const door of [...gates, ...addresses]) {
      expect(gate(production, door, undefined, since, last), door).toBe(false);
      const behind: readonly Gate[] = door in ROUTES ? ROUTES[door as Address] : [door as Gate];
      expect(gate(production, door, undefined, since, first), `${door} with ${one} open`).toBe(behind.includes(one));
    }
  }
});

it("opens an address for both kinds with either gate, and for a post only with the gate of its kind", () => {
  const open = (door: Address, one: Gate, kind?: "clip" | "stream") => gate(production, door, kind, { ...shut, [one]: day }, first);
  for (const door of ["/c/[post=id]", "/api/creators/posts/[post=id]/report", "/staff/reports/clip/[post=id]"] as const) {
    expect([open(door, "uploads"), open(door, "uploads", "clip"), open(door, "uploads", "stream")], door).toEqual([true, true, false]);
    expect([open(door, "streams"), open(door, "streams", "clip"), open(door, "streams", "stream")], door).toEqual([true, false, true]);
  }
  expect(open("/studio/creator/clip/[post=id]", "streams", "stream")).toBe(false);
});

it("never has the fake's pages in production, whatever is open", () => {
  const all = Object.fromEntries(gates.map(one => [one, day])) as Record<Gate, string>;
  expect(addresses.filter(door => !gate(production, door, undefined, all, first))).toEqual(["/studio/creator/streams/fake/[page]"]);
  for (const place of ["twitch", "kick"] as const) {
    expect(streamsOf(production, place).name).toBe("off");
    expect(streamsOf(preview, place).name).toBe("fake");
    const off = streamsOf(production, place);
    for (const ask of [() => off.signIn("state", "challenge"), () => off.who("code", "verifier"), () => off.live(["1"]), () => off.pages("rosa", "ruken.test")])
      expect(ask).toThrow("Streams are off");
  }
});

it("opens nothing before what it needs", () => {
  for (const [needs, one] of [["uploads", "young"], ["streams", "playerHere"], ["brings", "pool"]] as const) if (SINCE[one] !== null) {
    expect(SINCE[needs], `${one} needs ${needs}`).not.toBeNull();
    expect(SINCE[needs]! <= SINCE[one]!, `${one} needs ${needs}`).toBe(true);
  }
  for (const since of Object.values(SINCE)) if (since !== null) expect(new Date(since).toISOString().slice(0, 10)).toBe(since);
});
