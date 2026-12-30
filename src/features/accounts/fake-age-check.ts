import type { AgeVerifier } from "./age-check.ts";

export class FakeAgeVerifier implements AgeVerifier {
  startSession(input?: { userId: string; returnUrl: string }) {
    const back = input && new URL(input.returnUrl);
    const next =
      back && /^\/(?:g|play)\//.test(back.pathname) ? "&next=" + encodeURIComponent(back.pathname + back.search) : "";
    const sessionId = crypto.randomUUID();
    return Promise.resolve({ sessionId, url: `/api/accounts/age-check/fake?session=${sessionId}${next}` });
  }
  // Only the signed-in fake page may complete these attempts.
  parseWebhook() {
    return Promise.resolve({ ok: false as const });
  }
}
