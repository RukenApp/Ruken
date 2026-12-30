import { createHmac, timingSafeEqual } from "node:crypto";
import { systemClock, type Clock } from "../../lib/clock.ts";
import type { AppRoot as Root } from "../../lib/server/root.ts";
import type { AgeVerifier, AgeResult } from "./age-check.ts";

function canonical(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonical);
  if (!value || typeof value !== "object") return value;
  const fields = value as Record<string, unknown>;
  return Object.fromEntries(
    Object.keys(fields)
      .sort()
      .map(key => [key, canonical(fields[key])]),
  );
}

// https://docs.didit.me/sessions-api/create-session and /integration/webhooks (2026-12-18).
// The configured workflow enforces the age threshold, blocklist and ID fallback.
export class DiditAgeVerifier implements AgeVerifier {
  private settings: Root["ageCheck"];
  private clock: Clock;
  private call: (url: string, init: RequestInit) => Promise<Response>;

  constructor(
    settings: Root["ageCheck"],
    clock = systemClock,
    call: (url: string, init: RequestInit) => Promise<Response> = fetch,
  ) {
    this.settings = settings;
    this.clock = clock;
    this.call = call;
  }

  async startSession({ userId, returnUrl }: { userId: string; returnUrl: string }) {
    const { apiKey, workflowId, webhookSecret } = this.settings;
    if (!apiKey || !workflowId || !webhookSecret) throw new Error("Age check unavailable");
    const call = this.call;
    const response = await call("https://verification.didit.me/v3/session/", {
      method: "POST",
      headers: { "x-api-key": apiKey, "content-type": "application/json" },
      body: JSON.stringify({ workflow_id: workflowId, vendor_data: userId, callback: returnUrl }),
    });
    if (!response.ok) throw new Error("Age check unavailable");
    const { session_id: sessionId, url } = await response.json();
    if (typeof sessionId !== "string" || !sessionId || typeof url !== "string" || !url.startsWith("https://"))
      throw new Error("Invalid age check response");
    return { sessionId, url };
  }

  async parseWebhook(request: Request): Promise<({ ok: true } & AgeResult) | { ok: false }> {
    const { webhookSecret, workflowId } = this.settings;
    if (!webhookSecret || !workflowId || !this.settings.apiKey) return { ok: false };
    const raw = Buffer.from(await request.arrayBuffer());
    function matches(header: string, data: string | Buffer) {
      const signature = request.headers.get(header) ?? "";
      if (!/^[a-f\d]{64}$/i.test(signature)) return false;
      const digest = createHmac("sha256", webhookSecret).update(data).digest();
      return timingSafeEqual(digest, Buffer.from(signature, "hex"));
    }
    try {
      const body = JSON.parse(raw.toString());
      if (!matches("x-signature-v2", JSON.stringify(canonical(body))) && !matches("x-signature", raw))
        return { ok: false };
      const { session_id: sessionId, status, decision, timestamp } = body;
      if (
        body.environment !== "live" ||
        body.session_kind === "business" ||
        (request.headers.has("x-timestamp") && Number(request.headers.get("x-timestamp")) !== timestamp) ||
        body.webhook_type !== "status.updated" ||
        body.workflow_id !== workflowId ||
        typeof sessionId !== "string" ||
        !sessionId ||
        !Number.isSafeInteger(timestamp) ||
        Math.abs(timestamp * 1000 - this.clock.epochMs()) > 300_000
      )
        return { ok: false };
      const ids = decision?.id_verifications ?? [];
      const live = decision?.liveness_checks ?? [];
      const tier = ids.length ? "id" : "face";
      const banned = [decision, ...ids, ...live, ...(decision?.face_matches ?? [])].some(item =>
        item?.warnings?.some(
          (warning: { log_type?: string }) =>
            warning.log_type === "FACE_IN_BLOCKLIST" || warning.log_type === "POSSIBLE_FACE_IN_BLOCKLIST",
        ),
      );
      if (banned) return { ok: true, sessionId, tier, outcome: "banned_face" };
      if (status === "In Review") return { ok: true, sessionId, tier, outcome: "borderline" };
      if (["Declined", "Abandoned", "Expired", "Kyc Expired"].includes(status))
        return { ok: true, sessionId, tier, outcome: "failed" };
      if (status !== "Approved" || decision?.status !== "Approved") return { ok: false };
      const face = live.at(-1);
      const passed =
        face?.status === "Approved" &&
        (tier === "id"
          ? ids.at(-1)?.status === "Approved" && Number.isInteger(ids.at(-1)?.age) && ids.at(-1).age >= 18
          : typeof face.age_estimation === "number" && face.age_estimation >= 18);
      return { ok: true, sessionId, tier, outcome: passed ? "passed" : "failed" };
    } catch {
      return { ok: false };
    }
  }
}
