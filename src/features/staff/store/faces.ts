import { prisma } from "../../../lib/server/db.ts";
import { facesOf } from "../../accounts/accounts.ts";

/**
 * Photos as a staff list shows them. One of someone whose page is reported can be the reason, so it waits for staff to open the report,
 * where it is covered until a tap. `own` is who is looking, and they always see theirs.
 */
export async function facesInList(userIds: readonly (string | null)[], own: string) {
  const ids = userIds.filter(id => id !== null);
  const reported = await prisma().pageReport.findMany({
    where: { pageUserId: { in: ids, not: own } },
    distinct: ["pageUserId"],
    select: { pageUserId: true },
  });
  const wait = new Set(reported.map(({ pageUserId }) => pageUserId));
  return facesOf(ids.filter(id => !wait.has(id)));
}
