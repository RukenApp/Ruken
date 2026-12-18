import type { RequestHandler } from "@sveltejs/kit";
import { accountsOf, safeNext } from "../../../../../features/accounts/accounts.ts";

export const POST: RequestHandler = async ({ locals, request, url }) => {
  const { viewer, root } = locals;
  if (!viewer || viewer.ageBand !== "adult") return new Response(null, { status: 404 });
  if (request.headers.get("origin") && request.headers.get("origin") !== url.origin) return new Response(null, { status: 403 });
  if (viewer.ageVerified) return Response.json({ passed: true });
  const body = await request.json().catch(() => null);
  const next = safeNext(typeof body?.next === "string" ? body.next : null);
  try {
    return Response.json(await accountsOf(root).startAgeCheck(viewer.userId, url.origin + next));
  } catch {
    return new Response(null, { status: 503 });
  }
};
