import { expect, it } from "bun:test";
import { FakeCoinflowAdapter } from "../../../src/features/membership/fake-coinflow.ts";
import { fakeCardToken } from "../../../src/features/membership/payment.ts";

const fake = new FakeCoinflowAdapter();
const sessionId = "test";

it("only sends simulated outcomes for complete card numbers", async () => {
  expect(fakeCardToken("4242")).toBeNull();
  const card = (number: string) =>
    fake.confirmZeroDollarCheckout({ sessionId, method: "card", paymentToken: fakeCardToken(number)! });
  expect((await card("4242 4242 4242 4242")).ok).toBe(true);
  expect(await card("4000000000000002")).toEqual({ ok: false, reason: "declined" });
});

it("confirms wallets and distinguishes cancellation", async () => {
  for (const method of ["apple_pay", "google_pay", "crypto"] as const)
    expect((await fake.confirmZeroDollarCheckout({ sessionId, method, paymentToken: "approved" })).ok).toBe(true);
  expect(await fake.confirmZeroDollarCheckout({ sessionId, method: "crypto", paymentToken: "cancelled" })).toEqual({
    ok: false,
    reason: "wallet_cancelled",
  });
});
