import type { RequestHandler } from "@sveltejs/kit";
import { reportLoadFailure } from "../../../../features/play/play.ts";
import { signedIn } from "../../../../lib/server/from-here.ts";

export const POST: RequestHandler = signedIn(async ({ request }, viewer) => {
  if (request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() !== "application/json")
    return new Response(null, { status: 415 });
  const body: unknown = await request.json().catch(() => null);
  if (
    !body ||
    typeof body !== "object" ||
    !("gameId" in body) ||
    typeof body.gameId !== "string" ||
    !body.gameId ||
    body.gameId.includes("\0") ||
    body.gameId.length > 128
  )
    return new Response(null, { status: 400 });
  const reported = await reportLoadFailure(viewer, body.gameId);
  return new Response(null, { status: reported ? 204 : 404 });
});
