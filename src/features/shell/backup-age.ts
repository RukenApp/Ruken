// Whether the second copies are late (cloudflare/backup/, .github/workflows/backup.yml). A copy nobody misses is no backup, so
// the hourly report asks how old the newest ones are.
import { alarm } from "../../lib/server/alarm.ts";
import { WAIT_BUDGET_MS } from "../../lib/machines/budget.ts";
import { systemClock } from "../../lib/clock.ts";
import type { Backups } from "../../lib/server/root.ts";

const HOUR = 3_600_000;
/** A day and some, since GitHub starts a timed run up to a few hours late. */
const LATE = { database: 30 * HOUR, files: 30 * HOUR } as const;
const WHAT = { database: "database", files: "games' files" } as const;

/** `backups` is null on a copy of the app that has none, such as a preview. */
export async function missLateCopies(
  backups: Backups | null,
  clock: Pick<typeof systemClock, "epochMs"> = systemClock,
) {
  if (!backups) return;
  let limit: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<null>(done => {
    limit = setTimeout(() => {
      done(null);
    }, WAIT_BUDGET_MS);
  });
  const newest = await Promise.race([backups.newestCopies().catch(() => null), late]);
  clearTimeout(limit);
  if (!newest) {
    alarm("Nobody can say how old the backups are");
    return;
  }
  for (const what of ["database", "files"] as const) {
    const at = newest[what];
    if (at === null) alarm(`There is no backup of the ${WHAT[what]} yet`);
    else if (clock.epochMs() - at > LATE[what]) alarm(`The backup of the ${WHAT[what]} is late`);
  }
}
