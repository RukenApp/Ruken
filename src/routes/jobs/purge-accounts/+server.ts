import type { RequestHandler } from "@sveltejs/kit";
import { tidyCopies } from "../../../features/gamefiles/gamefiles.ts";
import { hasJobSecret } from "../../../lib/server/job-secret.ts";
import { accountsOf } from "../../../features/accounts/accounts.ts";
import { lockReportedPost } from "../../../features/childsafety/childsafety.ts";
import { closeCreator, gate } from "../../../features/creators/creators.ts";
import { leavers, moneyOn } from "../../../features/money/money.ts";

// Cleanup always runs. Only the wait for uncounted players depends on the pool.
const moneyFor = (root: App.Locals["root"]) => leavers(moneyOn(root), undefined, undefined, gate(root, "pool"));

export const POST: RequestHandler = async ({ request, locals }) => {
  const headers = { "cache-control": "private, no-store" };
  if (!hasJobSecret(request, locals.root.jobs.secret)) return new Response(null, { status: 404, headers });
  if (!locals.root.auth.secret) return new Response(null, { status: 503, headers });
  const purged = await accountsOf(locals.root).purge(moneyFor(locals.root), (tx, userId, now) =>
    closeCreator(tx, userId, now, lockReportedPost),
  );
  // Copies of games' files that nobody can open. The next day tries again.
  await tidyCopies(locals.root.files).catch(error =>
    console.error("copies:tidy", error instanceof Error ? error.name : typeof error),
  );
  return Response.json({ purged }, { headers });
};
