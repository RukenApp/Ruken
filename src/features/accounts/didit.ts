import { createHmac, timingSafeEqual } from "node:crypto";
import { systemClock, type Clock } from "../../lib/clock.ts";
import { waitBudget } from "../../lib/machines/budget.ts";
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
      signal: waitBudget(),
      headers: { "x-api-key": apiKey, "content-type": "application/json" },
      body: JSON.stringify({ workflow_id: workflowId, vendor_data: userId, callback: returnUrl }),
    });
    if (!response.ok) throw new Error("Age check unavailable");
    const { session_id: sessionId, url } = await response.json();
    if (typeof sessionId !== "string" || !sessionId || typeof url !== "string" || !url.startsWith("https://"))
      throw new Error("Invalid age check response");
    return { sessionId, url };
  }

  /** `heard` is news of theirs that says nothing yet, such as that someone began. They needn't send it again. */
  async parseWebhook(request: Request): Promise<({ ok: true } & AgeResult) | { ok: false; heard?: true }> {
    const { webhookSecret, workflowId } = this.settings;
    if (!webhookSecret || !workflowId || !this.settings.apiKey) return { ok: false };
    const raw = Buffer.from(await request.arrayBuffer());
    try {
      const body = JSON.parse(raw.toString());
      if (!this.isSigned(request, raw, body) || !this.isOurs(request, body)) return { ok: false };
      const checked = resultOf(body);
      return checked ? { ok: true, sessionId: body.session_id, ...checked } : { ok: false, heard: true };
    } catch {
      return { ok: false };
    }
  }

  private isSigned(request: Request, raw: Buffer, body: unknown) {
    const matches = (header: string, data: string | Buffer) => {
      const signature = request.headers.get(header) ?? "";
      if (!/^[a-f\d]{64}$/i.test(signature)) return false;
      const digest = createHmac("sha256", this.settings.webhookSecret).update(data).digest();
      return timingSafeEqual(digest, Buffer.from(signature, "hex"));
    };
    return matches("x-signature-v2", JSON.stringify(canonical(body))) || matches("x-signature", raw);
  }

  /** Whether it is about a person's age check on ruken.io, and from the last five minutes. */
  private isOurs({ headers }: Request, { session_id: sessionId, timestamp, ...body }: Webhook) {
    return (
      body.environment === "live" &&
      body.session_kind !== "business" &&
      (!headers.has("x-timestamp") || Number(headers.get("x-timestamp")) === timestamp) &&
      body.webhook_type === "status.updated" &&
      body.workflow_id === this.settings.workflowId &&
      typeof sessionId === "string" &&
      !!sessionId &&
      Number.isSafeInteger(timestamp) &&
      Math.abs(timestamp * 1000 - this.clock.epochMs()) <= 300_000
    );
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- what they send, read field by field.
type Webhook = any;

const isBlocked = ({ log_type }: { log_type?: string }) =>
  log_type === "FACE_IN_BLOCKLIST" || log_type === "POSSIBLE_FACE_IN_BLOCKLIST";

/** What an age check came to, or null for news that says nothing yet. */
function resultOf({ status, decision }: Webhook): Omit<AgeResult, "sessionId"> | null {
  const ids = decision?.id_verifications ?? [],
    live = decision?.liveness_checks ?? [],
    tier = ids.length ? "id" : "face";
  if ([decision, ...ids, ...live, ...(decision?.face_matches ?? [])].some(item => item?.warnings?.some(isBlocked)))
    return { tier, outcome: "banned_face" };
  if (status === "In Review") return { tier, outcome: "borderline" };
  if (["Declined", "Abandoned", "Expired", "Kyc Expired"].includes(status)) return { tier, outcome: "failed" };
  if (status !== "Approved" || decision?.status !== "Approved") return null;
  const face = live.at(-1),
    isAdult = ids.length ? isAdultById(ids.at(-1)) : isAdultByFace(face);
  return { tier, outcome: face?.status === "Approved" && isAdult ? "passed" : "failed" };
}
const isAdultById = (id: Webhook) => id?.status === "Approved" && Number.isInteger(id.age) && id.age >= 18;
const isAdultByFace = (face: Webhook) => typeof face?.age_estimation === "number" && face.age_estimation >= 18;
