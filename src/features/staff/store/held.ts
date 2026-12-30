import { systemClock, type Clock } from "../../../lib/clock.ts";
import { prisma, type PrismaClient } from "../../../lib/server/db.ts";
import { createRateLimiter } from "../../../lib/server/rate-limit.ts";
import { whole } from "../../../lib/whole.ts";
import { WAITING } from "../../profiles/profiles.ts";
import { notOnCards } from "./reads.ts";

// What waits for a person: pictures, banners and links a check held. `profiles` owns these rows and makes each decision.

export type HeldKind = "photo" | "banner" | "link";
type Place = { at: Date; id: string };

/** Each card can load a whole picture, so a page of them is short. */
export const HELD_PAGE = 24;
/** One person's decisions in an hour. Many picked at once count one each. */
const DECISIONS = { max: 1000, windowMs: 3600_000 };

export function heldRows(clock: Clock = systemClock, db: PrismaClient = prisma()) {
  return {
    /**
     * The ones waiting longest, first. Each state is read on its own, so the index gives them in order and stops at a
     * page: asking for both at once would read and sort every one that waits. A link our AI has a card about is on that card.
     */
    async waiting(kinds: readonly HeldKind[], after: Place | null) {
      const listed = await notOnCards(),
        later = after && {
          at: { gte: after.at },
          OR: [{ at: { gt: after.at } }, { at: after.at, id: { gt: after.id } }],
        };
      const read = (
        await Promise.all(
          WAITING.map(state =>
            db.mediaCheck.findMany({
              where: { state, kind: { in: [...kinds] }, ...listed, ...later },
              orderBy: [{ at: "asc" }, { id: "asc" }],
              take: HELD_PAGE + 1,
              select: {
                id: true,
                kind: true,
                key: true,
                state: true,
                why: true,
                aiCallId: true,
                at: true,
                ownerId: true,
                owner: { select: { name: true, makerPage: { select: { handle: true } } } },
              },
            }),
          ),
        )
      ).flat();
      // A check that answers between the two reads is in both, and the page can't show one row twice. The later state stands.
      const found = [...new Map(read.map(row => [row.id, row])).values()].sort(
        (a, b) => a.at.getTime() - b.at.getTime() || (a.id < b.id ? -1 : 1),
      );
      const rows = found.slice(0, HELD_PAGE).filter(row => whole(row, "owner")),
        more = found.length > HELD_PAGE;
      // A link's row has the link's own id as its key.
      const links = await db.pageLink.findMany({
        where: { id: { in: rows.flatMap(({ kind, key }) => (kind === "link" ? key : [])) } },
        select: { id: true, title: true, url: true },
      });
      return {
        rows: rows.map(row => ({
          ...row,
          link: links.find(({ id }) => row.kind === "link" && id === row.key) ?? null,
        })),
        more,
      };
    },

    limit: (userId: string) => createRateLimiter(db, clock).hit("api:staff:held:" + userId, DECISIONS),
  };
}
