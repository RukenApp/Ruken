import type { RequestHandler } from "@sveltejs/kit";
import { hasJobSecret } from "../../../lib/server/job-secret.ts";
import { accountsOf } from "../../../features/accounts/accounts.ts";
import { lockReportedPost } from "../../../features/childsafety/childsafety.ts";
import { closeCreator } from "../../../features/creators/creators.ts";
import { leavers, moneyOn } from "../../../features/money/money.ts";

export const POST: RequestHandler = async ({ request, locals }) => {
  if (!hasJobSecret(request, locals.root.jobs.secret)) return new Response(null, { status: 404 });
  if (!locals.root.auth.secret) return new Response(null, { status: 503 });
  return Response.json({ purged: await accountsOf(locals.root).purge(leavers(moneyOn(locals.root)),
    (tx, userId, now) => closeCreator(tx, userId, now, lockReportedPost)) });
};
