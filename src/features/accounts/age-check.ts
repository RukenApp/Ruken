export const outcomes = ["passed", "borderline", "failed", "banned_face"] as const;
export type AgeOutcome = (typeof outcomes)[number];
export interface AgeResult {
  sessionId: string;
  outcome: AgeOutcome;
  tier: "face" | "id";
}
export interface AgeVerifier {
  startSession(input: { userId: string; returnUrl: string }): Promise<{ sessionId: string; url: string }>;
  parseWebhook(request: Request): Promise<({ ok: true } & AgeResult) | { ok: false; heard?: true }>;
}
