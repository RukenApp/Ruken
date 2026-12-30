import { expect, it } from "bun:test";
import { fakeRefunds } from "../../../src/features/membership/fake-refunds.ts";
import { refundsOf } from "../../../src/features/membership/membership.ts";

const auth = { baseURL: "https://example.test", secret: "test" };
/** One payment that went back with the key `one`, one that did not, and nothing else. */
const rows = {
  payment: async (id: string) =>
    id === "back" ? { membershipRefunds: [{ id: "one" }] } : id === "kept" ? { membershipRefunds: [] } : null,
};

it("sends a payment back once, however often it is asked with one key, and never for another", async () => {
  const fake = fakeRefunds(rows as never);
  expect(await fake.refund("kept", "two")).toBe("refunded");
  expect(await fake.refund("back", "one")).toBe("refunded");
  expect(await fake.refund("back", "two")).toBe("already");
  expect(await fake.refund("nobody's", "one")).toBe("refused");
});

it("is off in production, whatever else is set", async () => {
  const off = refundsOf({ auth: { ...auth, production: true } }, rows as never);
  expect([off.name, await off.payments("cy"), await off.refund("kept", "one")]).toEqual(["off", [], "refused"]);
  expect(refundsOf({ auth: { ...auth, production: false } }, rows as never).name).toBe("fake");
});
