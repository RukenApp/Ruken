import { createHmac } from "node:crypto";
import { expect, it } from "bun:test";
import { CoinflowAdapter } from "../../../src/features/membership/coinflow.ts";

const config = { apiKey: "", merchantId: "", environment: "sandbox", webhookSecret: "synthetic-key" };
const adapter = new CoinflowAdapter(config);
const raw = '{ "eventType": "Settled", "data": { "id": "purchase" } }';
const digest = createHmac("sha256", config.webhookSecret)
  .update("123." + raw)
  .digest("hex");
const request = (body = raw, signature = "t=123,v1=" + digest) =>
  new Request("https://example.invalid", { method: "POST", body, headers: { "Coinflow-Signature": signature } });

it("verifies the signed raw payload, including whitespace and timestamp", async () => {
  expect(await adapter.verifyWebhook(request())).toEqual({
    ok: true,
    deliveryId: "Settled:purchase",
    payload: JSON.parse(raw),
  });
  for (const bad of [request(raw.trim() + " "), request(raw, ""), request(raw, "t=124,v1=" + digest)])
    expect(await adapter.verifyWebhook(bad)).toEqual({ ok: false });
  expect((await new CoinflowAdapter({ ...config, webhookSecret: "" }).verifyWebhook(request())).ok).toBe(false);
});

it("cannot take payments before sandbox approval, even with settings", async () => {
  for (const live of [adapter, new CoinflowAdapter({ ...config, apiKey: "test", merchantId: "test" })]) {
    await expect(live.createCheckout()).rejects.toThrow();
    expect(await live.confirmZeroDollarCheckout()).toEqual({ ok: false, reason: "unavailable" });
  }
});
