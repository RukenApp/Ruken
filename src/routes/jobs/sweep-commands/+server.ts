import type { RequestHandler } from "@sveltejs/kit";
import { forgetOldSignInTries } from "../../../features/accounts/accounts.ts";
import { empty, noStore, sweepCommands } from "../../../features/actions/actions.ts";
import { clearCases, mendReturns, settleCases } from "../../../features/childsafety/childsafety.ts";
import { dropOldUploads } from "../../../features/gamefiles/gamefiles.ts";
import { HISTORY_DAYS, keepOff, sweepHistory } from "../../../features/games/games.ts";
import { finishRefunds, refundsOf } from "../../../features/membership/membership.ts";
import { forgetAsks } from "../../../features/money/money.ts";
import { sweepActs } from "../../../features/studios/studios.ts";
import { systemClock } from "../../../lib/clock.ts";
import { alarm } from "../../../lib/server/alarm.ts";
import { hasJobSecret } from "../../../lib/server/job-secret.ts";

export const POST: RequestHandler = async ({ request, locals }) => {
  if (!hasJobSecret(request, locals.root.jobs.secret)) return empty(404);
  // Moves of locked files that stopped halfway, pictures that went back and are gone, and then wrong calls whose 7 days are over.
  // It deletes no case, and no file of one that stands without a whole copy.
  await settleCases(locals.root.files);
  await mendReturns(locals.root.files);
  await clearCases(locals.root.files);
  // The parts of a .zip that nobody finished sending. The next hour tries again.
  await dropOldUploads(locals.root.files).catch(error =>
    alarm(`uploads:drop ${error instanceof Error ? error.name : typeof error}`),
  );
  // Each game that staff took down has its mark, and no other game does. The next hour tries again.
  await keepOff(locals.root.files).catch(error =>
    console.error("game:off", error instanceof Error ? error.name : typeof error),
  );
  const removed = await sweepCommands();
  await forgetOldSignInTries();
  // What changed in a game more than a year ago. The next hour tries again.
  await sweepHistory(new Date(systemClock.epochMs()), HISTORY_DAYS).catch(error =>
    alarm(`history:sweep ${error instanceof Error ? error.name : typeof error}`),
  );
  // What was done as a studio more than a year ago. The next hour tries again.
  await sweepActs(new Date(systemClock.epochMs()), HISTORY_DAYS).catch(error =>
    alarm(`acts:sweep ${error instanceof Error ? error.name : typeof error}`),
  );
  // Who was asked for shares, and said no, in an ask that was taken back, once that counts for nothing any more. The next hour tries again.
  await forgetAsks().catch(error => alarm(`shares:forget ${error instanceof Error ? error.name : typeof error}`));
  // Refunds whose answer was lost. Last, so one that still has none stops nothing else.
  await finishRefunds(refundsOf(locals.root));
  return Response.json({ removed }, { headers: noStore });
};
