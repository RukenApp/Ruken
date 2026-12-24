import type { RequestHandler } from "@sveltejs/kit";
import { takeBeat } from "../../../../features/play/play.ts";
import { gate, onAirAtBeat } from "../../../../features/creators/creators.ts";

// sendBeacon can deliver a string as text/plain. Only the session token authorizes a beat.
export const POST: RequestHandler = async event => {
  const { request, url } = event;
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
  let follow: ReturnType<typeof onAirAtBeat> | undefined;
  if (request.headers.get("origin") === url.origin) {
    const { locals } = event;
    if (locals.viewer && gate(locals.root, "streams")) follow = onAirAtBeat(locals.viewer.userId);
  }
  const result = await takeBeat({ sessionId: data.session, token: data.token, attentive: data.attentive }, follow);
  // Only after COMMIT. The play page's fetch follows a same-origin 307 with the same POST body, so neither the
  // token nor a channel id goes in the address. Everyone else's page, script and empty beat answer stay identical.
  if (result === "follow") return new Response(null, { status: 307, headers: { location: "/api/creators/on-air", "cache-control": "private, no-store" } });
  return new Response(null, { status: { recorded: 204, too_soon: 429, over: 410, unknown: 404 }[result] });
};
