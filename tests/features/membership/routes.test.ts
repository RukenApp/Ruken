import { expect, it } from "bun:test";
import { createHmac } from "node:crypto";
import { POST as checkout } from "../../../src/routes/api/membership/checkout/+server.ts";
import { POST as cancel } from "../../../src/routes/api/membership/cancel/+server.ts";
import { POST as keep } from "../../../src/routes/api/membership/keep/+server.ts";
import { POST as refund } from "../../../src/routes/api/membership/refund/+server.ts";
import { POST as webhook } from "../../../src/routes/webhooks/coinflow/+server.ts";
import { load } from "../../../src/routes/join/+layout.server.ts";

const origin = "https://test.ruken.invalid";
const url = new URL("/api/membership/checkout", origin);
const root = { auth: { production: true }, payments: { webhookSecret: "synthetic" } };

it("checks origin and session before parsing a beta join", async () => {
  for (const [from, signedIn, body, status] of [
    [null, false, "{}", 403],
    ["https://other.invalid", true, "{}", 403],
    [origin, false, "{}", 401],
    [origin, true, "{", 400],
    [origin, true, "[]", 400],
    [origin, true, '{"next":42}', 400],
  ] as const) {
    const request = new Request(url, { method: "POST", headers: from ? { origin: from } : {}, body });
    const locals = { root, viewer: signedIn ? { userId: "test" } : null };
    const response = await checkout({ request, url, locals } as Parameters<typeof checkout>[0]);
    expect(response.status).toBe(status);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
  }
});

it.each([
  ["cancel", cancel],
  ["keep", keep],
  ["refund", refund],
] as const)("%s checks origin, session and shape before anything is read", async (name, POST) => {
  const url = new URL("/api/membership/" + name, origin),
    json = "application/json",
    key = crypto.randomUUID();
  for (const [from, signedIn, type, body, id, status] of [
    [null, true, json, "{}", key, 403],
    ["https://other.invalid", true, json, "{}", key, 403],
    [origin, false, json, "{}", key, 401],
    [origin, true, "text/plain", "{}", key, 415],
    [origin, true, json, "[]", key, 400],
    [origin, true, json, '{"userId":"other"}', key, 400],
    [origin, true, json, "{}", "", 400],
  ] as const) {
    const headers = { "content-type": type, "Idempotency-Key": id, ...(from && { origin: from }) };
    const request = new Request(url, { method: "POST", headers, body });
    const response = await POST({
      request,
      url,
      locals: { root, viewer: signedIn ? { userId: "test" } : null },
    } as never);
    expect(response.status).toBe(status);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
  }
});

it("even a signed Coinflow delivery has no beta endpoint", async () => {
  const body = JSON.stringify({ deliveryId: "event" });
  const digest = createHmac("sha256", root.payments.webhookSecret)
    .update("12." + body)
    .digest("hex");
  const request = new Request(origin + "/webhooks/coinflow", {
    method: "POST",
    body,
    headers: { "Coinflow-Signature": "t=12,v1=" + digest },
  });
  const response = await webhook({ request, locals: { root } } as Parameters<typeof webhook>[0]);
  expect(response.status).toBe(404);
  expect(response.headers.get("cache-control")).toBe("private, no-store");
});

it("redirects every visitor away from Pay with a safe destination", async () => {
  for (const viewer of [null, { isMember: false }, { isMember: true }]) {
    for (const [next, safe] of [
      ["/play/test-orbit-hop", "/play/test-orbit-hop"],
      ["https://other.invalid", "/feed"],
    ] as const) {
      const url = new URL("/join/pay?next=" + encodeURIComponent(next), origin);
      const event = { url, route: { id: "/join/pay" }, locals: { viewer }, setHeaders() {} };
      await expect(load(event as unknown as Parameters<typeof load>[0])).rejects.toMatchObject({
        status: 303,
        location: "/join?next=" + encodeURIComponent(safe),
      });
    }
  }
});

it("sends a member who was buying an extra straight back to it, before and after joining", async () => {
  const next = "/g/test-frog/store?buy=red-hat";
  for (const path of ["/join", "/join/done"]) {
    const event = {
      url: new URL(path + "?next=" + encodeURIComponent(next), origin),
      route: { id: path },
      locals: { viewer: { isMember: true } },
      setHeaders() {},
    };
    await expect(load(event as unknown as Parameters<typeof load>[0])).rejects.toMatchObject({
      status: 303,
      location: next,
    });
  }
});
