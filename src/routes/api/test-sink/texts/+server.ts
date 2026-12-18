import type { RequestHandler } from "@sveltejs/kit";

export const GET: RequestHandler = ({ locals, url }) => {
  if (locals.root.auth.production) return new Response(null, { status: 404 });
  const number = url.searchParams.get("number") ?? url.searchParams.get("to") ?? "";
  return Response.json(locals.root.lastText(number), { headers: { "cache-control": "no-store" } });
};
