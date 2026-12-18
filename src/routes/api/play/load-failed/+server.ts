import type { RequestHandler } from "@sveltejs/kit";
import { reportLoadFailure } from "../../../../features/play/play.ts";

export const POST: RequestHandler = async ({ request, locals }) => {
  const viewer = (locals as { viewer?: { userId: string } | null }).viewer ?? null;
  if (!viewer) return new Response(null, { status: 401 });
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) return new Response(null, { status: 403 });
  if (request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() !== "application/json")
    return new Response(null, { status: 415 });
  const body: unknown = await request.json().catch(() => null);
  if (!body || typeof body !== "object" || !("gameId" in body) ||
      typeof body.gameId !== "string" || !body.gameId || body.gameId.includes("\0") || body.gameId.length > 128)
    return new Response(null, { status: 400 });
  const reported = await reportLoadFailure(viewer.userId, body.gameId);
  return new Response(null, { status: reported ? 204 : 404 });
};
