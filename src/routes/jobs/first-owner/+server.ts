import type { RequestHandler } from "@sveltejs/kit";
import { createChecks } from "../../../features/checks/checks.ts";
import { hasJobSecret } from "../../../lib/server/job-secret.ts";
import { pickMakerWords } from "../../../lib/words/maker/index.ts";

export const POST: RequestHandler = async ({ request, locals }) => {
  if (!hasJobSecret(request, locals.root.jobs.secret)) return new Response(null, { status: 404 });
  const words = pickMakerWords("en").checks;
  const body: unknown = await request.json().catch(() => null);
  if (!body || typeof body !== "object" || !("phone" in body) || typeof body.phone !== "string" || !body.phone.trim())
    return Response.json({ problem: words.phone }, { status: 400 });
  const result = await createChecks(locals.root).grantFirstOwner(body.phone);
  if (result === "granted") return Response.json({ granted: true });
  if (result === "already_one") return Response.json({ problem: words.already }, { status: 409 });
  return Response.json({ problem: words.noAccount }, { status: 400 });
};
