import type { RequestHandler } from "@sveltejs/kit";
import { accountsOf, safeNext } from "../../../../../features/accounts/accounts.ts";
import { fromHere } from "../../../../../lib/server/from-here.ts";

export const POST: RequestHandler = fromHere(async ({ locals, request, url }) => {
  const { viewer, root } = locals;
  if (!viewer || viewer.ageBand !== "adult") return new Response(null, { status: 404 });
  if (viewer.ageVerified) return Response.json({ passed: true });
  const body = await request.json().catch(() => null);
  const next = safeNext(typeof body?.next === "string" ? body.next : null);
  try {
    const session = await accountsOf(root).startAgeCheck(viewer.userId, url.origin + next);
    return session ? Response.json(session) : new Response(null, { status: 429 });
  } catch {
    return new Response(null, { status: 503 });
  }
});
