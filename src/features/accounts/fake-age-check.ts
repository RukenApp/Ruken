import type { AgeVerifier } from "./age-check.ts";

export class FakeAgeVerifier implements AgeVerifier {
  startSession() {
    const sessionId = crypto.randomUUID();
    return Promise.resolve({ sessionId, url: `/api/accounts/age-check/fake?session=${sessionId}` });
  }
  // Only the signed-in fake page may complete these attempts.
  parseWebhook() { return Promise.resolve({ ok: false as const }); }
}
