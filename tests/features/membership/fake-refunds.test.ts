import { expect, it } from "bun:test";
import { fakeRefunds } from "../../../src/features/membership/fake-refunds.ts";
import { refundsOf } from "../../../src/features/membership/membership.ts";
import { TestClock } from "../../support/test-clock.ts";

const auth = { baseURL: "https://example.test", secret: "test" };

it("has two made-up payments, and gives each one back once", async () => {
  const fake = fakeRefunds(new TestClock("2026-12-23T12:00:00Z")), ids = async () => (await fake.payments("ada")).map(({ id }) => id);
  expect(await fake.payments("ada")).toEqual([
    { id: "pay-2-ada", paidAt: new Date("2026-12-15T12:00:00Z"), cents: 999 }, { id: "pay-1-ada", paidAt: new Date("2026-11-15T12:00:00Z"), cents: 999 },
  ]);
  expect(await fake.refund("pay-2-ada", "one")).toBe("refunded");
  expect(await fake.refund("pay-2-ada", "one")).toBe("refunded");
  expect(await fake.refund("pay-2-ada", "two")).toBe("already");
  expect(await ids()).toEqual(["pay-1-ada"]);
  expect(await fake.refund("nothing", "one")).toBe("refused");
  expect((await fake.payments("bo")).length).toBe(2);
});

it("is off in production, with no payments and nothing given back", async () => {
  const off = refundsOf({ auth: { ...auth, production: true } });
  expect([off.name, await off.payments("cy"), await off.refund("pay-2-cy", "one")]).toEqual(["off", [], "refused"]);
  const fake = refundsOf({ auth: { ...auth, production: false } });
  expect([fake.name, (await fake.payments("cy")).length]).toEqual(["fake", 2]);
});
