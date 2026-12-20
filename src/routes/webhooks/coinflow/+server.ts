import type { RequestHandler } from "@sveltejs/kit";

// CoinflowAdapter and membershipOf(...).webhook() are reserved for paid launch.
export const POST: RequestHandler = () =>
  new Response(null, { status: 404, headers: { "cache-control": "private, no-store" } });
