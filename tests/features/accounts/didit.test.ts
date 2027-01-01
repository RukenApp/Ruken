import { createHmac } from "node:crypto";
import { expect, it } from "bun:test";
import { DiditAgeVerifier } from "../../../src/features/accounts/didit.ts";
import { TestClock } from "../../support/test-clock.ts";

// Recorded field shapes from Didit's V3 session and status.updated examples. Synthetic values only.
const clock = new TestClock("2026-12-18T09:00:00Z");
const settings = { apiKey: "test-key", workflowId: "workflow", webhookSecret: "signature-test" };
const verifier = new DiditAgeVerifier(settings, clock, () => {
  throw new Error("Unexpected call");
});
const sessionId = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";
const envelope = {
  session_id: sessionId,
  webhook_type: "status.updated",
  timestamp: clock.epochMs() / 1000,
  status: "Approved",
  workflow_id: settings.workflowId,
  environment: "live",
};
const decision = { status: "Approved", liveness_checks: [{ status: "Approved", age_estimation: 28.7 }] };
const payload = { ...envelope, decision };

function signed(body: object, signatureBody = body) {
  const signature = createHmac("sha256", settings.webhookSecret).update(JSON.stringify(signatureBody)).digest("hex");
  return new Request("https://example.test/webhooks/didit", {
    method: "POST",
    body: JSON.stringify(body),
    headers: { "x-signature": signature },
  });
}

it("starts only the configured workflow and returns the hosted URL", async () => {
  const url = "https://verify.didit.me/session";
  const input = { userId: "one", returnUrl: "https://example.test/play" };
  const service = new DiditAgeVerifier(settings, clock, async (address, init) => {
    expect(address).toBe("https://verification.didit.me/v3/session/");
    expect(init.method).toBe("POST");
    expect(new Headers(init.headers).get("x-api-key")).toBe(settings.apiKey);
    expect(JSON.parse(String(init.body))).toEqual({
      workflow_id: "workflow",
      callback: input.returnUrl,
      vendor_data: "one",
    });
    return Response.json({ session_id: sessionId, url, session_token: "unused" });
  });
  expect(await service.startSession(input)).toEqual({ sessionId, url });
  for (const key of Object.keys(settings)) {
    const disabled = new DiditAgeVerifier({ ...settings, [key]: "" }, clock, () => {
      throw new Error("Unexpected call");
    });
    await expect(disabled.startSession(input)).rejects.toThrow("Age check unavailable");
    expect(await disabled.parseWebhook(signed(payload))).toEqual({ ok: false });
  }
});

it("rejects tampering, stale signatures, sandbox and a different workflow", async () => {
  for (const request of [
    signed(payload, { ...payload, decision: {} }),
    signed({ ...payload, timestamp: envelope.timestamp - 301 }),
    signed({ ...payload, environment: "sandbox" }),
    signed({ ...payload, workflow_id: "another" }),
    new Request("https://example.test"),
  ])
    expect(await verifier.parseWebhook(request)).toEqual({ ok: false });
});

it("authenticates V2 canonical JSON independently of key order", async () => {
  const sorted = {
    environment: "live",
    session_id: sessionId,
    status: "Declined",
    timestamp: envelope.timestamp,
    webhook_type: "status.updated",
    workflow_id: settings.workflowId,
  };
  const request = signed({ ...envelope, status: "Declined" }, sorted);
  request.headers.set("x-signature-v2", request.headers.get("x-signature")!);
  request.headers.delete("x-signature");
  expect(await verifier.parseWebhook(request)).toEqual({ ok: true, sessionId, outcome: "failed", tier: "face" });
});

it("keeps only the session, tier and result, and requires an adult and liveness", async () => {
  const parse = (patch: object) => verifier.parseWebhook(signed({ ...payload, ...patch }));
  expect(await parse({})).toEqual({ ok: true, sessionId, tier: "face", outcome: "passed" });
  expect(await parse({ status: "In Review" })).toMatchObject({ outcome: "borderline" });
  expect(await parse({ status: "Declined" })).toMatchObject({ outcome: "failed" });
  // News that says nothing yet is theirs all the same, so they needn't send it again.
  expect(await parse({ status: "In Progress" })).toEqual({ ok: false, heard: true });
  const id = { status: "Approved", age: 19, portrait_image: "discarded" };
  expect(await parse({ decision: { ...decision, id_verifications: [id] } })).toEqual({
    ok: true,
    sessionId,
    tier: "id",
    outcome: "passed",
  });
  expect(await parse({ decision: { ...decision, id_verifications: [{ ...id, age: 17 }] } })).toMatchObject({
    outcome: "failed",
  });
  expect(await parse({ decision: { ...decision, liveness_checks: [], id_verifications: [id] } })).toMatchObject({
    outcome: "failed",
  });
  expect(await parse({ decision: { ...decision, warnings: [{ log_type: "FACE_IN_BLOCKLIST" }] } })).toMatchObject({
    outcome: "banned_face",
  });
});
