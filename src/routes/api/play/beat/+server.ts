import type { RequestHandler } from "@sveltejs/kit";
import { takeBeat } from "../../../../features/play/play.ts";

// sendBeacon can deliver a string as text/plain. Only the session token authorizes a beat.
export const POST: RequestHandler = async ({ request }) => {
  const body = await request.text();
  if (new TextEncoder().encode(body).length > 1000) return new Response(null, { status: 400 });
  let data: unknown;
  try {
    data = JSON.parse(body);
  } catch {
    return new Response(null, { status: 400 });
  }
  if (!data || typeof data !== "object" ||
      !("session" in data) || typeof data.session !== "string" || data.session.includes("\0") ||
      !("token" in data) || typeof data.token !== "string" ||
      !("attentive" in data) || typeof data.attentive !== "boolean") return new Response(null, { status: 400 });
  const result = await takeBeat({ sessionId: data.session, token: data.token, attentive: data.attentive });
  return new Response(null, { status: { recorded: 204, too_soon: 429, over: 410, unknown: 404 }[result] });
};
