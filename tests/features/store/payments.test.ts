import { expect, it, spyOn } from "bun:test";
import { fakeCardToken } from "../../../src/features/membership/payment.ts";
import { storePaymentsOf } from "../../../src/features/store/payments.ts";

const paymentsOf = (production: boolean) =>
  storePaymentsOf({ auth: { production, secret: "synthetic", baseURL: "https://example.test" } });
const fake = paymentsOf(false),
  card = { method: "card", token: "fake-card" } as const;

it("sells nothing in production", async () => {
  const off = paymentsOf(true);
  expect(off.name).toBe("off");
  await expect(off.open({ id: "one", cents: 299 })).rejects.toThrow("Buying is off");
  await expect(off.pay("fake:one:299", card, "one:1")).rejects.toThrow("Buying is off");
});

it("gives a checkout the same session each time, and takes its amount from there", async () => {
  const { sessionId } = await fake.open({ id: "one", cents: 299 });
  expect(await fake.open({ id: "one", cents: 299 })).toEqual({ sessionId });
  expect((await fake.open({ id: "two", cents: 299 })).sessionId).not.toBe(sessionId);
  expect(await fake.pay(sessionId, card, "one:1")).toMatchObject({ paid: { sessionId, cents: 299 } });
  await expect(fake.pay("somebody else's", card, "one:1")).rejects.toThrow("never opened");
});

it("makes one payment for a key and another for a second key", async () => {
  const { sessionId } = await fake.open({ id: "one", cents: 299 });
  const pay = async (key: string) => {
    const answer = await fake.pay(sessionId, card, key);
    if (!("paid" in answer)) throw new Error("not paid");
    return answer.paid;
  };
  const first = await pay("one:1"),
    second = await pay("one:2");
  expect(await pay("one:1")).toEqual(first);
  expect(second.paymentId).not.toBe(first.paymentId);
  expect(second.deliveryId).not.toBe(first.deliveryId);
});

it("declines and refuses by the rules joining uses", async () => {
  const { sessionId } = await fake.open({ id: "one", cents: 299 });
  let tries = 0;
  const pay = (method: "card" | "apple_pay" | "google_pay" | "crypto", token?: string) =>
    fake.pay(sessionId, { method, token }, "rules:" + ++tries);
  expect(await pay("card", fakeCardToken("4242 4242 4242 4242")!)).toHaveProperty("paid");
  expect(await pay("card", fakeCardToken("4000000000000002")!)).toEqual({ refused: "declined" });
  expect(await pay("card")).toEqual({ refused: "declined" });
  expect(await pay("crypto", "approved")).toHaveProperty("paid");
  expect(await pay("crypto", "cancelled")).toEqual({ refused: "wallet_no" });
  for (const wallet of ["apple_pay", "google_pay"] as const) expect(await pay(wallet)).toHaveProperty("paid");
});

it.each([
  ["fake-card", "fake-declined"],
  ["fake-declined", "fake-card"],
])("keeps a key's first answer when it is asked with %s and then %s", async (first, second) => {
  const { sessionId } = await fake.open({ id: "kept", cents: 299 }),
    key = "kept:" + first;
  const answer = await fake.pay(sessionId, { method: "card", token: first }, key);
  expect(answer).toHaveProperty(first === "fake-card" ? "paid" : "refused");
  expect(await fake.pay(sessionId, { method: "card", token: second }, key)).toEqual(answer);
  expect(await fake.pay(sessionId, { method: "crypto", token: "cancelled" }, key)).toEqual(answer);
});

it("asks no address of anyone's, in production and on a preview", async () => {
  const sent = spyOn(globalThis, "fetch").mockImplementation((() => {
    throw new Error("no request may leave");
  }) as never);
  try {
    const off = paymentsOf(true);
    for (const ask of [() => off.open({ id: "quiet", cents: 299 }), () => off.pay("fake:quiet:299", card, "quiet:1")])
      await expect(ask()).rejects.toThrow("Buying is off");
    const { sessionId } = await fake.open({ id: "quiet", cents: 299 });
    expect(await fake.pay(sessionId, { method: "card", token: "no" }, "quiet:1")).toEqual({ refused: "declined" });
    expect(await fake.pay(sessionId, card, "quiet:2")).toMatchObject({ paid: { cents: 299 } });
    expect(await fake.pay(sessionId, { method: "crypto", token: "approved" }, "quiet:3")).toMatchObject({
      paid: { cents: 299 },
    });
    expect(sent).not.toHaveBeenCalled();
  } finally {
    sent.mockRestore();
  }
});
